-- ============================================================
-- BuscoRoomie · Migración v14 (Panel de administración completo)
-- Ejecutar DESPUÉS de schema.sql … schema_v13.sql.
--
-- · Admin raíz (único que puede dar/quitar acceso al panel)
-- · Baneos permanentes por identidad (email, teléfono, DNI, nombre)
-- · Ticketing de denuncias con estados y notas
-- · Analítica: conexiones (mapa) y eventos/clicks
-- · Métricas de ingresos estimados por suscripción
-- ============================================================

-- ---------- ADMIN RAÍZ ----------
alter table public.profiles add column if not exists is_root_admin boolean not null default false;

-- ⚠️ SEGURIDAD: la contraseña NO se guarda aquí. Crea primero la cuenta en
-- Supabase → Authentication → Add user (email + contraseña), y luego ejecuta
-- este UPDATE con ese email para convertirla en admin raíz.
-- Cambia el email si usas otro:
update public.profiles p
   set is_admin = true, is_root_admin = true
  from auth.users u
 where u.id = p.id and u.email = 'pvilardev@gmail.com';

-- Solo el admin raíz puede gestionar administradores
create or replace function public.assert_root_admin()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_root_admin) then
    raise exception 'Solo el administrador principal puede hacer esto';
  end if;
end $$;

create or replace function public.admin_list_admins()
returns json language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(json_build_object(
      'id', p.id, 'name', p.name, 'email', u.email,
      'is_root', p.is_root_admin, 'since', p.created_at)), '[]'::json)
    from public.profiles p join auth.users u on u.id = p.id
    where p.is_admin
  );
end $$;

-- Dar/quitar acceso al panel a otro usuario (por email)
create or replace function public.admin_set_admin(p_email text, p_grant boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  perform public.assert_root_admin();
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then return false; end if;
  if (select is_root_admin from public.profiles where id = uid) and not p_grant then
    raise exception 'No puedes quitar el acceso al administrador principal';
  end if;
  update public.profiles set is_admin = p_grant where id = uid;
  return true;
end $$;

-- ---------- BANEOS PERMANENTES POR IDENTIDAD ----------
create table if not exists public.banned_identities (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references public.profiles (id) on delete set null,
  email       text,
  phone       text,
  doc_hash    text,          -- referencia al documento subido (ruta)
  full_name   text,
  reason      text,
  active      boolean not null default true,
  banned_by   uuid references public.profiles (id) on delete set null,
  banned_at   timestamptz not null default now(),
  unbanned_at timestamptz
);
create index if not exists banned_email_idx on public.banned_identities (lower(email)) where active;
create index if not exists banned_phone_idx on public.banned_identities (phone) where active;

alter table public.banned_identities enable row level security;
create policy "banned_admin_read" on public.banned_identities for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

-- Banear a un usuario y TODA su identidad (email, teléfono, DNI, nombre)
create or replace function public.admin_ban_identity(p_user uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare em text; pr record;
begin
  perform public.assert_admin();
  select * into pr from public.profiles where id = p_user;
  select email into em from auth.users where id = p_user;
  insert into public.banned_identities (user_id, email, phone, doc_hash, full_name, reason, banned_by)
  values (p_user, em, pr.phone, pr.id_doc_path,
          trim(coalesce(pr.name, '') || ' ' || coalesce(pr.last_name, '')), p_reason, auth.uid());
  update public.profiles set is_banned = true where id = p_user;
end $$;

-- Levantar el veto (solo el admin puede)
create or replace function public.admin_unban_identity(p_ban uuid)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  perform public.assert_admin();
  update public.banned_identities
     set active = false, unbanned_at = now()
   where id = p_ban returning user_id into uid;
  if uid is not null then
    update public.profiles set is_banned = false where id = uid;
  end if;
end $$;

-- Bloquea el registro/uso si el email o el teléfono están vetados
create or replace function public.block_banned_identity()
returns trigger language plpgsql security definer set search_path = public as $$
declare em text;
begin
  select email into em from auth.users where id = new.id;
  if exists (
    select 1 from public.banned_identities b
    where b.active and (
      (em is not null and lower(b.email) = lower(em))
      or (new.phone is not null and b.phone = new.phone)
    )
  ) then
    raise exception 'Esta identidad está bloqueada permanentemente en BuscoRoomie';
  end if;
  return new;
end $$;

drop trigger if exists profiles_block_banned on public.profiles;
create trigger profiles_block_banned before insert or update of phone on public.profiles
  for each row execute function public.block_banned_identity();

-- ---------- TICKETING DE DENUNCIAS ----------
do $$ begin
  create type public.ticket_status as enum ('open', 'in_review', 'resolved', 'dismissed');
exception when duplicate_object then null; end $$;

alter table public.reports add column if not exists status public.ticket_status not null default 'open';
alter table public.reports add column if not exists admin_notes text;
alter table public.reports add column if not exists resolved_by uuid references public.profiles (id) on delete set null;
alter table public.reports add column if not exists resolved_at timestamptz;

create policy "reports_admin_all" on public.reports for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

-- Lista de tickets con datos del denunciado (para el panel)
create or replace function public.admin_tickets(p_status text default null)
returns json language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x) order by x.created_at desc), '[]'::json) from (
      select r.id, r.reason::text, r.details, r.status::text, r.admin_notes, r.created_at,
             r.reported_id, rp.name as reported_name, rp.last_name as reported_last_name,
             rp.phone as reported_phone, rp.is_banned, rp.id_doc_path,
             (select email from auth.users u where u.id = r.reported_id) as reported_email,
             (select count(*) from public.reports r2 where r2.reported_id = r.reported_id) as total_reports,
             rr.name as reporter_name
      from public.reports r
      join public.profiles rp on rp.id = r.reported_id
      left join public.profiles rr on rr.id = r.reporter_id
      where p_status is null or r.status::text = p_status
      limit 200
    ) x
  );
end $$;

create or replace function public.admin_set_ticket(p_report uuid, p_status public.ticket_status, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.reports
     set status = p_status, admin_notes = p_notes,
         resolved_by = case when p_status in ('resolved','dismissed') then auth.uid() else resolved_by end,
         resolved_at = case when p_status in ('resolved','dismissed') then now() else resolved_at end
   where id = p_report;
end $$;

-- ---------- ANALÍTICA: CONEXIONES Y EVENTOS ----------
create table if not exists public.login_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (id) on delete cascade,
  city       text,
  country    text,
  lat        double precision,
  lng        double precision,
  created_at timestamptz not null default now()
);
create index if not exists login_events_time_idx on public.login_events (created_at desc);
alter table public.login_events enable row level security;
create policy "login_insert_own" on public.login_events for insert to authenticated
  with check (user_id = auth.uid());
create policy "login_admin_read" on public.login_events for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create table if not exists public.app_events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles (id) on delete cascade,
  type       text not null,          -- 'click', 'view', 'ad_click', 'upgrade_view'…
  target     text,                   -- qué elemento
  created_at timestamptz not null default now()
);
create index if not exists app_events_time_idx on public.app_events (created_at desc);
alter table public.app_events enable row level security;
create policy "events_insert_own" on public.app_events for insert to authenticated
  with check (user_id = auth.uid());
create policy "events_admin_read" on public.app_events for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

-- Conexiones por ciudad (mapa del panel)
create or replace function public.admin_geo(p_days int default 30)
returns json language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x) order by x.sessions desc), '[]'::json) from (
      select coalesce(city, 'Desconocida') as city, coalesce(country, '') as country,
             avg(lat) as lat, avg(lng) as lng, count(*) as sessions,
             count(distinct user_id) as users
      from public.login_events
      where created_at > now() - (p_days || ' days')::interval
      group by 1, 2 limit 100
    ) x
  );
end $$;

-- Clicks/eventos más frecuentes
create or replace function public.admin_events(p_days int default 30)
returns json language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x) order by x.total desc), '[]'::json) from (
      select type, coalesce(target, '-') as target, count(*) as total
      from public.app_events
      where created_at > now() - (p_days || ' days')::interval
      group by 1, 2 limit 50
    ) x
  );
end $$;

-- ---------- INGRESOS ESTIMADOS POR SUSCRIPCIÓN ----------
-- Precios: Plus 2,99/mes · 29,99/año · Pro 4,99/mes · 49,99/año
create or replace function public.admin_revenue()
returns json language plpgsql security definer set search_path = public stable as $$
declare plus_m int; plus_a int; pro_m int; pro_a int;
begin
  perform public.assert_admin();
  select count(*) into plus_m from public.profiles where plan = 'plus' and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into plus_a from public.profiles where plan = 'plus' and plan_period = 'annual';
  select count(*) into pro_m  from public.profiles where plan = 'pro'  and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into pro_a  from public.profiles where plan = 'pro'  and plan_period = 'annual';
  return json_build_object(
    'plus_monthly', plus_m, 'plus_annual', plus_a,
    'pro_monthly', pro_m,  'pro_annual', pro_a,
    'mrr', round((plus_m * 2.99 + pro_m * 4.99 + plus_a * (29.99/12) + pro_a * (49.99/12))::numeric, 2),
    'arr', round((plus_m * 2.99 * 12 + pro_m * 4.99 * 12 + plus_a * 29.99 + pro_a * 49.99)::numeric, 2),
    'paying_users', plus_m + plus_a + pro_m + pro_a
  );
end $$;

-- ---------- RESUMEN AMPLIADO ----------
create or replace function public.admin_overview()
returns json language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return json_build_object(
    'users_total',     (select count(*) from public.profiles),
    'seekers',         (select count(*) from public.profiles where role = 'room_seeker'),
    'providers',       (select count(*) from public.profiles where role = 'room_provider'),
    'groups',          (select count(*) from public.profiles where role = 'group_seeker'),
    'banned',          (select count(*) from public.profiles where is_banned),
    'premium',         (select count(*) from public.profiles where plan <> 'free'),
    'verified_phone',  (select count(*) from public.profiles where phone_verified),
    'verified_id',     (select count(*) from public.profiles where id_verified),
    'pending_ids',     (select count(*) from public.profiles where id_status = 'pending'),
    'active_24h',      (select count(*) from public.profiles where last_active_at > now() - interval '1 day'),
    'active_7d',       (select count(*) from public.profiles where last_active_at > now() - interval '7 days'),
    'swipes_today',    (select count(*) from public.swipes where created_at > now() - interval '1 day'),
    'swipes_feed',     (select count(*) from public.swipes where origin = 'feed'),
    'swipes_match',    (select count(*) from public.swipes where origin = 'match'),
    'matches_total',   (select count(*) from public.matches),
    'messages_today',  (select count(*) from public.messages where created_at > now() - interval '1 day'),
    'blocks_total',    (select count(*) from public.blocks),
    'open_tickets',    (select count(*) from public.reports where status = 'open'),
    'listings',        (select count(*) from public.provider_profiles),
    'listing_views',   (select coalesce(sum(views), 0) from public.provider_profiles),
    'groups_total',    (select count(*) from public.group_chats),
    'reviews_total',   (select count(*) from public.reviews),
    'sessions_7d',     (select count(*) from public.login_events where created_at > now() - interval '7 days')
  );
end $$;
