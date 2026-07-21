-- ============================================================
-- BuscoRoomie · Migración v10 (Pareja como unidad, Disponibilidad, Grupos abiertos)
-- Ejecutar DESPUÉS de schema.sql … schema_v9.sql.
--
-- Incluye:
--  · Pareja visible como unidad (partner denormalizado en el perfil)
--  · Calendario de disponibilidad de la habitación (periodos ocupados)
--  · Grupos "abiertos" descubribles y unión directa
-- ============================================================

-- ---------- PAREJA COMO UNIDAD (denormalizado para mostrar en tarjetas) ----------
alter table public.profiles add column if not exists partner_id uuid references public.profiles (id) on delete set null;
alter table public.profiles add column if not exists partner_name text;

-- accept_couple (v8) ahora rellena partner_id/partner_name en ambos perfiles
create or replace function public.accept_couple(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inviter uuid; exp timestamptz; cid uuid; a uuid; b uuid;
  inviter_name text; me_name text;
begin
  select created_by, expires_at into inviter, exp from public.couple_invites where token = p_token;
  if inviter is null then raise exception 'Invitación no válida'; end if;
  if exp < now() then raise exception 'La invitación ha caducado'; end if;
  if inviter = auth.uid() then raise exception 'No puedes emparejarte contigo'; end if;
  a := least(inviter, auth.uid());
  b := greatest(inviter, auth.uid());
  insert into public.couples (a_id, b_id) values (a, b) returning id into cid;
  delete from public.couple_invites where token = p_token;

  select name into inviter_name from public.profiles where id = inviter;
  select name into me_name from public.profiles where id = auth.uid();
  update public.profiles set partner_id = inviter, partner_name = inviter_name where id = auth.uid();
  update public.profiles set partner_id = auth.uid(), partner_name = me_name where id = inviter;
  return cid;
end $$;

-- break_couple (v8) ahora limpia el denormalizado en ambos
create or replace function public.break_couple()
returns void language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  select case when a_id = auth.uid() then b_id else a_id end into other
    from public.couples where auth.uid() in (a_id, b_id);
  delete from public.couples where auth.uid() in (a_id, b_id);
  update public.profiles set partner_id = null, partner_name = null where id = auth.uid();
  if other is not null then
    update public.profiles set partner_id = null, partner_name = null where id = other;
  end if;
end $$;

-- ---------- DISPONIBILIDAD DE LA HABITACIÓN ----------
-- Periodos OCUPADOS como array jsonb: [{"from":"2026-09-01","to":"2026-12-31"}, ...]
alter table public.provider_profiles add column if not exists unavailable jsonb not null default '[]';

-- ---------- GRUPOS ABIERTOS ----------
alter table public.group_chats add column if not exists looking boolean not null default true;
alter table public.group_chats add column if not exists zone text;         -- zona objetivo
alter table public.group_chats add column if not exists budget_pp int;      -- presupuesto por persona

-- Toggle "buscando gente" (solo owner)
create or replace function public.set_group_looking(p_group uuid, p_looking boolean, p_zone text, p_budget int)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid() and role = 'owner') then
    raise exception 'Solo el creador puede editar la búsqueda del grupo';
  end if;
  update public.group_chats set looking = p_looking, zone = p_zone, budget_pp = p_budget where id = p_group;
end $$;

-- Descubrir grupos abiertos (en los que no estoy)
create or replace function public.discover_groups()
returns json language sql security definer set search_path = public stable as $$
  select coalesce(json_agg(row_to_json(x) order by x.created_at desc), '[]'::json)
  from (
    select g.id, g.name, g.zone, g.budget_pp, g.created_at,
      (select count(*) from public.group_members m where m.group_id = g.id) as members,
      (select coalesce(json_agg(json_build_object('name', p.name,
         'photos', (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = p.id))), '[]'::json)
       from public.group_members m2 join public.profiles p on p.id = m2.user_id where m2.group_id = g.id) as member_previews
    from public.group_chats g
    where g.looking
      and not exists (select 1 from public.group_members me where me.group_id = g.id and me.user_id = auth.uid())
    limit 60
  ) x;
$$;

-- Unirse directamente a un grupo abierto
create or replace function public.join_open_group(p_group uuid)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.group_chats where id = p_group and looking) then
    return false;
  end if;
  insert into public.group_members (group_id, user_id) values (p_group, auth.uid())
    on conflict do nothing;
  -- Avisa al creador
  insert into public.notifications (user_id, actor_id, type, payload)
  select g.owner_id, auth.uid(), 'direct_request', jsonb_build_object('group_id', p_group)
  from public.group_chats g where g.id = p_group and g.owner_id <> auth.uid();
  return true;
end $$;
