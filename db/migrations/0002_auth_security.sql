-- ============================================================================
-- 0002 · Autenticación propia, permisos y endurecimiento
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Tablas de autenticación (esquema app: nunca accesible para app_user)
-- ---------------------------------------------------------------------------
create table app.sessions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references app.users(id) on delete cascade,
  token_hash    bytea not null unique,
  ip            text,
  user_agent    text,
  created_at    timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  expires_at    timestamptz not null
);
create index sessions_user_idx on app.sessions(user_id);
create index sessions_expires_idx on app.sessions(expires_at);

-- Tokens de un solo uso: reset de contraseña, verificación de email, reto MFA
create table app.auth_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references app.users(id) on delete cascade,
  purpose     text not null check (purpose in ('reset_password', 'verify_email', 'mfa_challenge')),
  token_hash  bytea not null unique,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index auth_tokens_user_idx on app.auth_tokens(user_id, purpose);

create table app.mfa_recovery_codes (
  user_id    uuid not null references app.users(id) on delete cascade,
  code_hash  bytea not null,
  used_at    timestamptz,
  primary key (user_id, code_hash)
);

-- Limitador de peticiones por ventana fija (clave = acción + IP/email)
create table app.rate_limits (
  key           text primary key,
  window_start  timestamptz not null,
  hits          integer not null
);

-- Registro de auditoría de seguridad
create table app.audit_log (
  id          bigserial primary key,
  user_id     uuid references app.users(id) on delete set null,
  event       text not null,
  ip          text,
  user_agent  text,
  meta        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_log_user_idx on app.audit_log(user_id, created_at desc);
create index audit_log_event_idx on app.audit_log(event, created_at desc);

-- Incrementa y devuelve el contador de la ventana actual (atómico)
create or replace function app.hit_rate_limit(p_key text, p_window_secs integer)
returns integer language sql as $$
  insert into app.rate_limits as r (key, window_start, hits)
  values (p_key, now(), 1)
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_secs) then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_secs) then now() else r.window_start end
  returning hits
$$;

-- ---------------------------------------------------------------------------
-- Permisos: solo la API (rol app_user tras SET ROLE) accede a public.
-- En Supabase, anon/authenticated no deben ver nada: la API es la única puerta.
-- ---------------------------------------------------------------------------
revoke all on schema app from public;
grant usage on schema app to app_user;
grant execute on function app.uid() to app_user;

grant usage on schema public to app_user;
grant usage on schema extensions to app_user;
grant select, insert, update, delete on all tables in schema public to app_user;
grant usage, select on all sequences in schema public to app_user;
revoke execute on all functions in schema public from public;
grant execute on all functions in schema public to app_user;
alter default privileges in schema public grant select, insert, update, delete on tables to app_user;
alter default privileges in schema public grant usage, select on sequences to app_user;
alter default privileges in schema public revoke execute on functions from public;
alter default privileges in schema public grant execute on functions to app_user;

do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('revoke all on schema app from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Corrección de escalada de privilegios: un usuario podía actualizar su fila
-- de profiles con is_admin = true, plan = 'pro', etc. Ahora las columnas
-- sensibles solo cambian desde funciones security definer (admin, pagos…).
-- ---------------------------------------------------------------------------
create or replace function public.protect_profile_columns()
returns trigger language plpgsql as $$
begin
  if current_user <> 'app_user' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.is_admin := false;           new.is_root_admin := false;
    new.is_banned := false;          new.is_premium := false;
    new.plan := 'free';              new.plan_period := null;
    new.plan_renews_at := null;      new.premium_until := null;
    new.boost_until := null;         new.boost_used_at := null;
    new.phone_verified := false;     new.id_verified := false;
    new.id_status := 'none';         new.rating_avg := 0;
    new.rating_count := 0;           new.referred_by := null;
    new.referrals_count := 0;        new.likes_received := 0;
    new.partner_id := null;
    return new;
  end if;
  new.is_admin := old.is_admin;             new.is_root_admin := old.is_root_admin;
  new.is_banned := old.is_banned;           new.is_premium := old.is_premium;
  new.plan := old.plan;                     new.plan_period := old.plan_period;
  new.plan_renews_at := old.plan_renews_at; new.premium_until := old.premium_until;
  new.boost_until := old.boost_until;       new.boost_used_at := old.boost_used_at;
  new.phone_verified := old.phone_verified; new.id_verified := old.id_verified;
  new.id_status := old.id_status;           new.id_doc_path := old.id_doc_path;
  new.rating_avg := old.rating_avg;         new.rating_count := old.rating_count;
  new.referral_code := old.referral_code;   new.referred_by := old.referred_by;
  new.referrals_count := old.referrals_count;
  new.likes_received := old.likes_received;
  new.passports_left := old.passports_left; new.passport_refilled_at := old.passport_refilled_at;
  new.partner_id := old.partner_id;         new.partner_name := old.partner_name;
  return new;
end $$;

create trigger profiles_protect_columns
  before insert or update on public.profiles
  for each row execute function public.protect_profile_columns();
