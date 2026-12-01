-- ============================================================================
-- 0005 · Plataforma: errores, dispositivos, passkeys, push y MFA obligatorio
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Monitorización de errores propia (navegador y servidor), agrupados por huella
-- ---------------------------------------------------------------------------
create table if not exists app.error_events (
  id           bigserial primary key,
  fingerprint  text not null unique,
  source       text not null check (source in ('client', 'server')),
  message      text not null,
  stack        text,
  url          text,
  user_agent   text,
  last_user_id uuid,
  occurrences  integer not null default 1,
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz not null default now(),
  resolved_at  timestamptz
);
create index if not exists error_events_last_seen_idx on app.error_events(last_seen desc);

-- ---------------------------------------------------------------------------
-- Dispositivos conocidos por usuario (aviso de inicio de sesión nuevo y
-- detección de cuentas duplicadas). Solo se guarda un hash del identificador.
-- ---------------------------------------------------------------------------
create table if not exists app.user_devices (
  user_id      uuid not null references app.users(id) on delete cascade,
  device_hash  text not null,
  label        text,
  first_seen   timestamptz not null default now(),
  last_seen    timestamptz not null default now(),
  primary key (user_id, device_hash)
);
create index if not exists user_devices_hash_idx on app.user_devices(device_hash);

-- ---------------------------------------------------------------------------
-- Passkeys (WebAuthn)
-- ---------------------------------------------------------------------------
create table if not exists app.passkeys (
  id             text primary key,               -- credentialID (base64url)
  user_id        uuid not null references app.users(id) on delete cascade,
  public_key     bytea not null,
  counter        bigint not null default 0,
  transports     text[] not null default '{}',
  device_type    text,
  backed_up      boolean not null default false,
  name           text not null default 'Passkey',
  created_at     timestamptz not null default now(),
  last_used_at   timestamptz
);
create index if not exists passkeys_user_idx on app.passkeys(user_id);

-- Retos WebAuthn de un solo uso (registro e inicio de sesión)
create table if not exists app.webauthn_challenges (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references app.users(id) on delete cascade,
  challenge   text not null,
  purpose     text not null check (purpose in ('register', 'login')),
  expires_at  timestamptz not null
);

-- Los administradores deben tener la verificación en dos pasos activada.
alter table app.users add column if not exists mfa_required boolean not null default false;
