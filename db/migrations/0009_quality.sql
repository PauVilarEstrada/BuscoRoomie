-- ---------------------------------------------------------------------------
-- 0009 · Calidad de anuncios, antifraude, trayectos, lista de espera y
-- embajadores.
-- Los valores nuevos de enumerados no se usan en esta misma transacción.
-- ---------------------------------------------------------------------------

alter type public.notification_type add value if not exists 'listing_check';
alter type public.notification_type add value if not exists 'listing_expired';
alter type public.notification_type add value if not exists 'waitlist_open';
alter type public.notification_type add value if not exists 'ambassador_update';

-- ---------------------------------------------------------------------------
-- Perfil en pausa (modo vacaciones). Mientras está en pausa no aparece en
-- RoomMatch, Explorar, el mapa ni las páginas públicas.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists paused_at timestamptz;
alter table public.profiles add column if not exists paused_until date;

create or replace function public.is_paused(p public.profiles) returns boolean
language sql immutable as $$
  select p.paused_at is not null and (p.paused_until is null or p.paused_until > (now() at time zone 'Europe/Madrid')::date)
$$;

-- ---------------------------------------------------------------------------
-- Caducidad de anuncios: cada 14 días se pide confirmar que sigue disponible;
-- si no hay respuesta en 3 días, el anuncio se oculta (hidden_reason=expired).
-- Cualquier edición del anunciante cuenta como confirmación.
-- ---------------------------------------------------------------------------
alter table public.provider_profiles add column if not exists confirmed_at timestamptz not null default now();
alter table public.provider_profiles add column if not exists confirm_requested_at timestamptz;
alter table public.provider_profiles add column if not exists hidden_reason text;
do $$ begin
  alter table public.provider_profiles add constraint provider_profiles_hidden_reason_check
    check (hidden_reason is null or hidden_reason in ('found', 'expired', 'manual'));
exception when duplicate_object then null; end $$;

create or replace function public.touch_listing_confirmation() returns trigger
language plpgsql as $$
begin
  -- Solo cambios hechos por el propio usuario (no el cron ni el panel de admin)
  if app.uid() is not null and app.uid() = new.profile_id then
    new.confirmed_at := now();
    new.confirm_requested_at := null;
    if new.available and not old.available then
      new.hidden_reason := null;
    elsif not new.available and old.available and new.hidden_reason is null then
      new.hidden_reason := 'manual';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists provider_profiles_touch_confirmation on public.provider_profiles;
create trigger provider_profiles_touch_confirmation before update on public.provider_profiles
  for each row execute function public.touch_listing_confirmation();

-- «Sí, sigue disponible»: renueva la confirmación y reactiva si había caducado.
create or replace function public.confirm_listing() returns json
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  update public.provider_profiles
     set confirmed_at = now(), confirm_requested_at = null,
         available = case when hidden_reason = 'expired' then true else available end,
         hidden_reason = case when hidden_reason = 'expired' then null else hidden_reason end
   where profile_id = app.uid()
  returning available, confirmed_at into r;
  if not found then raise exception 'No tienes ningún anuncio publicado'; end if;
  return json_build_object('available', r.available, 'confirmed_at', r.confirmed_at);
end $$;
grant execute on function public.confirm_listing() to app_user;

create or replace function public.listing_status() returns json
language sql stable security definer set search_path = public as $$
  select json_build_object(
    'available', v.available, 'hidden_reason', v.hidden_reason,
    'confirmed_at', v.confirmed_at, 'confirm_requested_at', v.confirm_requested_at,
    'expires_at', case when v.confirm_requested_at is not null then v.confirm_requested_at + interval '3 days' end,
    'next_check_at', v.confirmed_at + interval '14 days')
  from public.provider_profiles v where v.profile_id = app.uid()
$$;
grant execute on function public.listing_status() to app_user;

-- ---------------------------------------------------------------------------
-- Respuestas rápidas (plantillas) por usuario.
-- ---------------------------------------------------------------------------
create table if not exists public.quick_replies (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists quick_replies_user_idx on public.quick_replies(user_id, created_at);
alter table public.quick_replies enable row level security;
drop policy if exists quick_replies_own on public.quick_replies;
create policy quick_replies_own on public.quick_replies for all to app_user
  using (user_id = app.uid()) with check (user_id = app.uid());
grant select, insert, update, delete on public.quick_replies to app_user;

create or replace function public.limit_quick_replies() returns trigger
language plpgsql as $$
begin
  if (select count(*) from public.quick_replies where user_id = new.user_id) >= 10 then
    raise exception 'Máximo 10 respuestas rápidas';
  end if;
  return new;
end $$;
drop trigger if exists quick_replies_limit on public.quick_replies;
create trigger quick_replies_limit before insert on public.quick_replies
  for each row execute function public.limit_quick_replies();

-- ---------------------------------------------------------------------------
-- Media de precio por zona: solo anuncios disponibles y con mínimo de muestra
-- para que la alerta de precio anómalo sea fiable.
-- ---------------------------------------------------------------------------
create or replace function public.zone_price_stats(p_zone text)
returns table(avg_price integer, samples integer)
language sql stable security definer set search_path = public as $$
  select round(avg(price))::int, count(*)::int from public.provider_profiles
   where p_zone <> '' and available
     and extensions.unaccent(lower(flat_location)) like '%' || extensions.unaccent(lower(p_zone)) || '%'
$$;
grant execute on function public.zone_price_stats(text) to app_user;

-- ---------------------------------------------------------------------------
-- Huella perceptual de fotos (dHash de 64 bits calculado en el servidor).
-- Fotos casi idénticas en cuentas distintas quedan marcadas para revisión.
-- ---------------------------------------------------------------------------
alter table public.photos add column if not exists phash bit(64);
create table if not exists app.photo_flags (
  photo_id      uuid not null references public.photos(id) on delete cascade,
  match_id      uuid not null references public.photos(id) on delete cascade,
  distance      smallint not null,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz,
  primary key (photo_id, match_id)
);
create index if not exists photo_flags_open_idx on app.photo_flags(created_at desc) where reviewed_at is null;

-- ---------------------------------------------------------------------------
-- Destino habitual (trabajo o universidad) para estimar el trayecto.
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists commute_label text;
alter table public.profiles add column if not exists commute_lat double precision;
alter table public.profiles add column if not exists commute_lng double precision;
do $$ begin
  alter table public.profiles add constraint profiles_commute_check check (
    (commute_lat is null and commute_lng is null)
    or (commute_lat between -90 and 90 and commute_lng between -180 and 180));
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------------
-- Lista de espera por ciudad (quien se registra fuera de las ciudades abiertas).
-- ---------------------------------------------------------------------------
create table if not exists app.waitlist (
  user_id     uuid primary key references app.users(id) on delete cascade,
  city        text not null,
  city_key    text not null,
  created_at  timestamptz not null default now(),
  notified_at timestamptz
);
create index if not exists waitlist_city_idx on app.waitlist(city_key) where notified_at is null;

-- ---------------------------------------------------------------------------
-- Programa de embajadores universitarios.
-- ---------------------------------------------------------------------------
create table if not exists public.ambassadors (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  university  text not null check (char_length(university) between 2 and 120),
  motivation  text not null default '' check (char_length(motivation) <= 1000),
  instagram   text check (instagram is null or char_length(instagram) <= 60),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);
alter table public.ambassadors enable row level security;
drop policy if exists ambassadors_own on public.ambassadors;
create policy ambassadors_own on public.ambassadors for select to app_user using (user_id = app.uid());
grant select on public.ambassadors to app_user;

-- La insignia es pública aunque la solicitud no lo sea (RLS solo deja ver la propia).
create or replace function public.is_ambassador(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.ambassadors a where a.user_id = p_id and a.status = 'approved')
$$;
grant execute on function public.is_ambassador(uuid) to app_user;

-- ---------------------------------------------------------------------------
-- Tarjeta de perfil: oculta a terceros el destino habitual (privacidad), la
-- pausa y la huella de las fotos.
-- ---------------------------------------------------------------------------
create or replace function public.profile_card(p_id uuid)
returns jsonb language sql stable set search_path = public, extensions as $$
  select
    (to_jsonb(p) - case when p.id = app.uid() then array[]::text[] else array[
        'phone', 'id_doc_path', 'referred_by', 'referral_code', 'plan_period', 'plan_renews_at',
        'dnd', 'dnd_until', 'weekly_email', 'notify_likes', 'notify_messages', 'notify_alerts',
        'passports_left', 'passport_refilled_at', 'passport_city', 'name_changed_at',
        'partner_id', 'is_root_admin', 'boost_used_at', 'is_admin', 'is_banned',
        'paused_at', 'paused_until', 'commute_label', 'commute_lat', 'commute_lng', 'bonus_boosts'
      ] end)
    || jsonb_build_object(
      'seeker_profiles',   (select to_jsonb(s) from public.seeker_profiles s where s.profile_id = p.id),
      'provider_profiles', (select to_jsonb(v) - case when v.profile_id = app.uid() then array[]::text[]
                                  else array['confirm_requested_at', 'hidden_reason'] end
                              from public.provider_profiles v where v.profile_id = p.id),
      'group_profiles',    (select to_jsonb(g) from public.group_profiles g where g.profile_id = p.id),
      'squad', public.profile_squad(p.id),
      'ambassador', public.is_ambassador(p.id),
      'photos', coalesce((
        select jsonb_agg(to_jsonb(ph) - 'ahash' - 'phash' order by ph.kind, ph.position, ph.created_at)
          from public.photos ph where ph.profile_id = p.id
      ), '[]'::jsonb)
    )
  from public.profiles p
  where p.id = p_id
$$;

-- Informes de violación de CSP en el mismo registro de errores.
alter table app.error_events drop constraint if exists error_events_source_check;
alter table app.error_events add constraint error_events_source_check check (source in ('client', 'server', 'csp'));
