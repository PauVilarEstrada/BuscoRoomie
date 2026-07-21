-- ============================================================
-- BuscoRoomie · Migración v4 (crecimiento)
-- Ejecutar DESPUÉS de schema.sql, schema_v2.sql y schema_v3.sql.
-- Añade: administradores, plan premium (swipes ilimitados) y
-- RPCs del panel de moderación.
-- ============================================================

alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists is_premium boolean not null default false;

-- Para nombrarte administrador (una vez, con la service role key o SQL Editor):
--   update public.profiles set is_admin = true where id = 'TU-UUID';

-- ---------- LÍMITE DE SWIPES: PREMIUM = ILIMITADO ----------
create or replace function public.enforce_swipe_limit()
returns trigger language plpgsql as $$
begin
  -- Los usuarios premium no tienen límite diario
  if exists (select 1 from public.profiles where id = new.swiper_id and is_premium) then
    return new;
  end if;
  if (
    select count(*) from public.swipes
    where swiper_id = new.swiper_id and created_at > now() - interval '1 day'
  ) >= 100 then
    raise exception 'limite diario de swipes alcanzado';
  end if;
  return new;
end $$;

-- Swipes restantes hoy (-1 = ilimitado/premium). Para el contador de la UI.
create or replace function public.get_swipes_remaining()
returns int language plpgsql security definer set search_path = public as $$
declare
  used int;
begin
  if exists (select 1 from public.profiles where id = auth.uid() and is_premium) then
    return -1;
  end if;
  select count(*) into used from public.swipes
    where swiper_id = auth.uid() and created_at > now() - interval '1 day';
  return greatest(0, 100 - used);
end $$;

-- ---------- PANEL DE ADMINISTRACIÓN ----------
create or replace function public.assert_admin()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'Solo administradores';
  end if;
end $$;

-- Métricas generales de la app
create or replace function public.admin_overview()
returns json language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  return json_build_object(
    'users_total',    (select count(*) from public.profiles),
    'seekers',        (select count(*) from public.profiles where role = 'room_seeker'),
    'providers',      (select count(*) from public.profiles where role = 'room_provider'),
    'groups',         (select count(*) from public.profiles where role = 'group_seeker'),
    'banned',         (select count(*) from public.profiles where is_banned),
    'premium',        (select count(*) from public.profiles where is_premium),
    'swipes_today',   (select count(*) from public.swipes where created_at > now() - interval '1 day'),
    'swipes_feed',    (select count(*) from public.swipes where origin = 'feed'),
    'swipes_match',   (select count(*) from public.swipes where origin = 'match'),
    'matches_total',  (select count(*) from public.matches),
    'messages_today', (select count(*) from public.messages where created_at > now() - interval '1 day'),
    'blocks_total',   (select count(*) from public.blocks)
  );
end $$;

-- Usuarios más denunciados (base para banear)
create or replace function public.admin_block_stats()
returns table (
  blocked_id uuid,
  name text,
  reports bigint,
  reasons text[],
  banned boolean,
  last_report timestamptz
)
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  return query
    select b.blocked_id, p.name, count(*)::bigint,
           array_agg(distinct b.reason::text), p.is_banned, max(b.created_at)
    from public.blocks b
    join public.profiles p on p.id = b.blocked_id
    group by b.blocked_id, p.name, p.is_banned
    order by count(*) desc, max(b.created_at) desc
    limit 100;
end $$;

-- Detalle de denuncias de un usuario concreto
create or replace function public.admin_block_details(target uuid)
returns table (reason text, details text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  return query
    select b.reason::text, b.details, b.created_at
    from public.blocks b where b.blocked_id = target
    order by b.created_at desc;
end $$;

-- Banear / desbanear
create or replace function public.admin_set_ban(target uuid, banned boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.profiles set is_banned = banned where id = target;
end $$;

-- Activar / desactivar premium manualmente (hasta integrar pagos)
create or replace function public.admin_set_premium(target uuid, premium boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.profiles set is_premium = premium where id = target;
end $$;
