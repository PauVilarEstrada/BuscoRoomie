-- ============================================================================
-- 0008 · Social y chat: tarjetas compartidas, avisos de estafa, modo pareja y
-- amigos (squads), recompensas por invitación
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Mensajes: compartir un perfil/anuncio como tarjeta y marca de riesgo
-- ---------------------------------------------------------------------------
alter table public.messages
  add column if not exists card_profile_id uuid references public.profiles(id) on delete set null,
  add column if not exists risk text check (risk in ('payment', 'external_link', 'off_platform'));

alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check check (
  length(content) <= 2000 and (length(content) >= 1 or image_path is not null or audio_path is not null
                               or card_profile_id is not null or deleted_at is not null));

-- ---------------------------------------------------------------------------
-- Squads: buscar piso como unidad (pareja = 2, amigos = hasta 3)
-- ---------------------------------------------------------------------------
create table if not exists public.squads (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('couple', 'friends')),
  owner_id    uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);

create table if not exists public.squad_members (
  squad_id   uuid not null references public.squads(id) on delete cascade,
  user_id    uuid not null unique references public.profiles(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (squad_id, user_id)
);

create table if not exists public.squad_invites (
  token       text primary key,
  squad_id    uuid not null references public.squads(id) on delete cascade,
  created_by  uuid not null references public.profiles(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '7 days'
);

alter table public.squads enable row level security;
alter table public.squad_members enable row level security;
alter table public.squad_invites enable row level security;
-- Los miembros son visibles (se muestran en las tarjetas); escrituras solo vía funciones.
create policy squads_select on public.squads for select to app_user using (true);
create policy squad_members_select on public.squad_members for select to app_user using (true);
grant select on public.squads, public.squad_members to app_user;

create or replace function public.squad_capacity(p_kind text) returns integer
language sql immutable as $$ select case when p_kind = 'couple' then 2 else 3 end $$;

create or replace function public.my_squad() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'owner_id', s.owner_id, 'capacity', public.squad_capacity(s.kind),
    'members', (select jsonb_agg(public.profile_mini(m.user_id) order by m.joined_at) from public.squad_members m where m.squad_id = s.id))
  from public.squads s join public.squad_members me on me.squad_id = s.id and me.user_id = app.uid()
$$;

create or replace function public.create_squad_invite(p_kind text) returns text
language plpgsql security definer set search_path = public as $$
declare sid uuid; skind text; members int; tok text;
begin
  if p_kind not in ('couple', 'friends') then raise exception 'Tipo no válido'; end if;
  select s.id, s.kind into sid, skind from public.squads s join public.squad_members m on m.squad_id = s.id where m.user_id = app.uid();
  if sid is null then
    insert into public.squads (kind, owner_id) values (p_kind, app.uid()) returning id, kind into sid, skind;
    insert into public.squad_members (squad_id, user_id) values (sid, app.uid());
  end if;
  select count(*) into members from public.squad_members where squad_id = sid;
  if members >= public.squad_capacity(skind) then raise exception 'El grupo ya está completo'; end if;
  tok := replace(replace(replace(encode(extensions.gen_random_bytes(9), 'base64'), '/', '_'), '+', '-'), '=', '');
  insert into public.squad_invites (token, squad_id, created_by) values (tok, sid, app.uid());
  return tok;
end $$;

create or replace function public.squad_invite_info(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kind', s.kind, 'from', public.profile_mini(i.created_by),
         'members', (select count(*) from public.squad_members m where m.squad_id = s.id), 'capacity', public.squad_capacity(s.kind))
    from public.squad_invites i join public.squads s on s.id = i.squad_id
   where i.token = p_token and i.expires_at > now()
$$;

create or replace function public.accept_squad(p_token text) returns uuid
language plpgsql security definer set search_path = public as $$
declare sid uuid; skind text; inviter uuid; members int;
begin
  select i.squad_id, s.kind, i.created_by into sid, skind, inviter
    from public.squad_invites i join public.squads s on s.id = i.squad_id
   where i.token = p_token and i.expires_at > now();
  if sid is null then raise exception 'La invitación no es válida o ha caducado'; end if;
  if exists (select 1 from public.squad_members where user_id = app.uid()) then
    raise exception 'Ya buscas con otras personas. Sal de ese grupo primero.';
  end if;
  select count(*) into members from public.squad_members where squad_id = sid;
  if members >= public.squad_capacity(skind) then raise exception 'El grupo ya está completo'; end if;
  insert into public.squad_members (squad_id, user_id) values (sid, app.uid());
  delete from public.squad_invites where token = p_token;
  insert into public.notifications (user_id, actor_id, type, payload)
  values (inviter, app.uid(), 'squad_invite', jsonb_build_object('accepted', true, 'squad_id', sid));
  return sid;
end $$;

create or replace function public.leave_squad() returns void
language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  delete from public.squad_members where user_id = app.uid() returning squad_id into sid;
  -- Un squad con una sola persona deja de tener sentido
  if sid is not null and (select count(*) from public.squad_members where squad_id = sid) < 2 then
    delete from public.squads where id = sid;
  end if;
end $$;

grant execute on function public.my_squad(), public.create_squad_invite(text), public.squad_invite_info(text),
  public.accept_squad(text), public.leave_squad(), public.squad_capacity(text) to app_user;

-- Las parejas existentes pasan a ser squads de tipo pareja
insert into public.squads (id, kind, owner_id, created_at)
select c.id, 'couple', c.a_id, c.created_at from public.couples c
 where not exists (select 1 from public.squads s where s.id = c.id)
   and not exists (select 1 from public.squad_members m where m.user_id in (c.a_id, c.b_id));
insert into public.squad_members (squad_id, user_id)
select c.id, u from public.couples c cross join lateral (values (c.a_id), (c.b_id)) v(u)
 where exists (select 1 from public.squads s where s.id = c.id)
on conflict do nothing;

-- La tarjeta de perfil incluye con quién busca (pareja o amigos)
create or replace function public.profile_squad(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('kind', s.kind,
         'members', (select jsonb_agg(jsonb_build_object('id', o.user_id, 'name', p.name) order by o.joined_at)
                       from public.squad_members o join public.profiles p on p.id = o.user_id
                      where o.squad_id = s.id and o.user_id <> p_id))
    from public.squad_members m join public.squads s on s.id = m.squad_id
   where m.user_id = p_id
$$;
grant execute on function public.profile_squad(uuid) to app_user;

-- ---------------------------------------------------------------------------
-- Invitaciones: recompensa visible (un Boost extra de 24 h por amigo invitado)
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists bonus_boosts integer not null default 0;

create or replace function public.apply_referral(p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare ref uuid;
begin
  if exists (select 1 from public.profiles where id = app.uid() and referred_by is not null) then return; end if;
  select id into ref from public.profiles where referral_code = upper(p_code);
  if ref is null or ref = app.uid() then return; end if;
  update public.profiles set referred_by = ref, bonus_boosts = bonus_boosts + 1 where id = app.uid();
  update public.profiles set referrals_count = referrals_count + 1, bonus_boosts = bonus_boosts + 1 where id = ref;
end $$;

create or replace function public.activate_boost() returns timestamptz
language plpgsql security definer set search_path = public as $$
declare last_use timestamptz; bonus int; until timestamptz;
begin
  select boost_used_at, bonus_boosts into last_use, bonus from public.profiles where id = app.uid();
  if last_use is null or last_use < public.daily_window_start() then
    until := now() + interval '30 minutes';
    update public.profiles set boost_until = until, boost_used_at = now() where id = app.uid();
  elsif bonus > 0 then
    until := now() + interval '24 hours';
    update public.profiles set boost_until = until, bonus_boosts = bonus_boosts - 1 where id = app.uid();
  else
    raise exception 'Ya has usado el boost de hoy. Invita a un amigo para conseguir boosts extra.';
  end if;
  return until;
end $$;

create or replace function public.get_boost_state() returns json
language plpgsql stable security definer set search_path = public as $$
declare p record;
begin
  select boost_until, boost_used_at, bonus_boosts, referrals_count into p from public.profiles where id = app.uid();
  return json_build_object(
    'paying', true,
    'active_until', p.boost_until,
    'used_today', (p.boost_used_at is not null and p.boost_used_at >= public.daily_window_start()),
    'bonus_boosts', p.bonus_boosts,
    'referrals', p.referrals_count
  );
end $$;

-- El trigger de protección no debe dejar que el usuario se regale boosts
create or replace function public.protect_profile_bonus() returns trigger
language plpgsql as $$
begin
  if current_user = 'app_user' then
    new.bonus_boosts := case when tg_op = 'INSERT' then 0 else old.bonus_boosts end;
  end if;
  return new;
end $$;
drop trigger if exists profiles_protect_bonus on public.profiles;
create trigger profiles_protect_bonus before insert or update on public.profiles
  for each row execute function public.protect_profile_bonus();

-- ---------------------------------------------------------------------------
-- La tarjeta de perfil muestra con quién busca (pareja o amigos)
-- ---------------------------------------------------------------------------
create or replace function public.profile_card(p_id uuid)
returns jsonb language sql stable set search_path = public, extensions as $$
  select
    (to_jsonb(p) - case when p.id = app.uid() then array[]::text[] else array[
        'phone', 'id_doc_path', 'referred_by', 'referral_code', 'plan_period', 'plan_renews_at',
        'dnd', 'dnd_until', 'weekly_email', 'notify_likes', 'notify_messages', 'notify_alerts',
        'passports_left', 'passport_refilled_at', 'passport_city', 'name_changed_at',
        'partner_id', 'is_root_admin', 'boost_used_at', 'is_admin', 'is_banned'
      ] end)
    || jsonb_build_object(
      'seeker_profiles',   (select to_jsonb(s) from public.seeker_profiles s where s.profile_id = p.id),
      'provider_profiles', (select to_jsonb(v) from public.provider_profiles v where v.profile_id = p.id),
      'group_profiles',    (select to_jsonb(g) from public.group_profiles g where g.profile_id = p.id),
      'squad', public.profile_squad(p.id),
      'photos', coalesce((
        select jsonb_agg(to_jsonb(ph) - 'ahash' order by ph.kind, ph.position, ph.created_at)
          from public.photos ph where ph.profile_id = p.id
      ), '[]'::jsonb)
    )
  from public.profiles p
  where p.id = p_id
$$;
