-- ============================================================
-- BuscoRoomie · Migración v6 (Planes, límites, confianza y features)
-- Ejecutar DESPUÉS de schema.sql … schema_v5.sql.
--
-- Incluye:
--  · Planes free / plus / pro con límites diarios (reset 11:00)
--  · Likes, chats iniciados y super likes limitados por plan
--  · Favoritos, búsquedas guardadas, "quién te ha dado like"
--  · Códigos de verificación (5 números + 1 letra, 15 min)
--  · Verificación de teléfono e insignia de perfil verificado
--  · Reportes de perfil, suscripciones push, imágenes en el chat
-- ============================================================

-- ---------- PLANES ----------
do $$ begin
  create type public.plan_tier as enum ('free', 'plus', 'pro');
exception when duplicate_object then null; end $$;

alter table public.profiles add column if not exists plan public.plan_tier not null default 'free';
alter table public.profiles add column if not exists plan_period text check (plan_period in ('monthly', 'annual'));
alter table public.profiles add column if not exists plan_renews_at timestamptz;
alter table public.profiles add column if not exists phone_verified boolean not null default false;
-- 'is_premium' (v4) se mantiene por compatibilidad; premium = plan <> 'free'.

-- Límites por plan: {likes/día, chats/día, superlikes/día, sin_anuncios}
create or replace function public.plan_limits(p public.plan_tier)
returns table (likes int, chats int, supers int, no_ads boolean)
language sql immutable as $$
  -- OJO: hay que nombrar las columnas una a una. Un "select *" devolvería
  -- también la columna del plan y no cuadraría con el "returns table".
  select v.likes, v.chats, v.supers, v.no_ads from (values
    ('free'::public.plan_tier, 10, 3, 1, false),
    ('plus'::public.plan_tier, 20, 10, 3, true),
    ('pro'::public.plan_tier,  50, 20, 6, true)
  ) v(plan, likes, chats, supers, no_ads)
  where v.plan = p;
$$;

-- Ventana diaria genérica (11:00 Europe/Madrid), reutiliza la de v5
create or replace function public.daily_window_start()
returns timestamptz language sql stable as $$
  select public.superlike_window_start();
$$;

-- ---------- LÍMITE DE LIKES (RoomMatch + Feed) ----------
-- Cuenta los "me gusta" (liked, no super). Los "nope" no cuentan.
create or replace function public.enforce_swipe_limit()
returns trigger language plpgsql as $$
declare lim int;
begin
  if new.liked and not new.is_super then
    select likes into lim from public.plan_limits(
      (select plan from public.profiles where id = new.swiper_id)
    );
    if (
      select count(*) from public.swipes
      where swiper_id = new.swiper_id and liked and not is_super
        and created_at >= public.daily_window_start()
    ) >= lim then
      raise exception 'limite diario de likes alcanzado';
    end if;
  end if;
  return new;
end $$;

-- ---------- LÍMITE DE SUPER LIKES (por plan) ----------
create or replace function public.enforce_superlike_limit()
returns trigger language plpgsql as $$
declare lim int;
begin
  if new.is_super then
    select supers into lim from public.plan_limits(
      (select plan from public.profiles where id = new.swiper_id)
    );
    if (
      select count(*) from public.swipes
      where swiper_id = new.swiper_id and is_super
        and created_at >= public.daily_window_start()
    ) >= lim then
      raise exception 'limite diario de superlikes alcanzado';
    end if;
  end if;
  return new;
end $$;

-- ---------- LÍMITE DE CHATS INICIADOS ----------
alter table public.matches add column if not exists started_by uuid references public.profiles (id) on delete set null;

-- Reemplaza start_direct_conversation (v2) para: contar límite + guardar started_by
create or replace function public.start_direct_conversation(target uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  a uuid := least(auth.uid(), target);
  b uuid := greatest(auth.uid(), target);
  conv_id uuid;
  lim int;
begin
  if auth.uid() = target then
    raise exception 'No puedes abrir un chat contigo mismo';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = auth.uid() and blocked_id = target)
       or (blocker_id = target and blocked_id = auth.uid())
  ) then
    raise exception 'Conversacion no disponible';
  end if;

  select id into conv_id from public.matches where profile_a = a and profile_b = b;
  if conv_id is not null then
    return conv_id; -- ya existía: no consume límite
  end if;

  -- Límite diario de chats iniciados
  select chats into lim from public.plan_limits(
    (select plan from public.profiles where id = auth.uid())
  );
  if (
    select count(*) from public.matches
    where started_by = auth.uid() and source = 'direct'
      and created_at >= public.daily_window_start()
  ) >= lim then
    raise exception 'limite diario de chats alcanzado';
  end if;

  insert into public.matches (profile_a, profile_b, source, started_by)
  values (a, b, 'direct', auth.uid()) returning id into conv_id;
  insert into public.notifications (user_id, actor_id, type, payload)
  values (target, auth.uid(), 'direct_request', jsonb_build_object('match_id', conv_id));
  return conv_id;
end $$;

-- ---------- USO ACTUAL (una sola llamada para la UI) ----------
create or replace function public.get_usage()
returns json
language plpgsql security definer set search_path = public stable as $$
declare
  p public.plan_tier;
  lk int; ch int; su int; ads boolean;
  used_likes int; used_chats int; used_supers int;
  w timestamptz := public.daily_window_start();
begin
  select plan into p from public.profiles where id = auth.uid();
  select likes, chats, supers, no_ads into lk, ch, su, ads from public.plan_limits(p);

  select count(*) into used_likes from public.swipes
    where swiper_id = auth.uid() and liked and not is_super and created_at >= w;
  select count(*) into used_supers from public.swipes
    where swiper_id = auth.uid() and is_super and created_at >= w;
  select count(*) into used_chats from public.matches
    where started_by = auth.uid() and source = 'direct' and created_at >= w;

  return json_build_object(
    'plan', p,
    'ads', not ads,
    'likes_limit', lk, 'likes_used', used_likes, 'likes_left', greatest(0, lk - used_likes),
    'chats_limit', ch, 'chats_used', used_chats, 'chats_left', greatest(0, ch - used_chats),
    'supers_limit', su, 'supers_used', used_supers, 'supers_left', greatest(0, su - used_supers),
    'reset_at', w + interval '1 day'
  );
end $$;

-- ---------- QUIÉN TE HA DADO LIKE ----------
-- Free: solo el número. Plus/Pro: identidad completa de quienes te dieron like
-- y aún no has correspondido.
create or replace function public.who_liked_me()
returns json
language plpgsql security definer set search_path = public stable as $$
declare
  p public.plan_tier;
  cnt int;
  profs json;
begin
  select plan into p from public.profiles where id = auth.uid();

  select count(*) into cnt
  from public.swipes s
  where s.swiped_id = auth.uid() and s.liked
    and not exists (select 1 from public.swipes m where m.swiper_id = auth.uid() and m.swiped_id = s.swiper_id)
    and s.swiper_id not in (select id from public.get_hidden_profile_ids());

  if p = 'free' then
    return json_build_object('plan', p, 'count', cnt, 'profiles', '[]'::json);
  end if;

  select coalesce(json_agg(row_to_json(x)), '[]'::json) into profs from (
    select pr.*, s.is_super, s.created_at as liked_at,
           (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = pr.id) as photos
    from public.swipes s
    join public.profiles pr on pr.id = s.swiper_id
    where s.swiped_id = auth.uid() and s.liked
      and not exists (select 1 from public.swipes m where m.swiper_id = auth.uid() and m.swiped_id = s.swiper_id)
      and s.swiper_id not in (select id from public.get_hidden_profile_ids())
    order by s.is_super desc, s.created_at desc
    limit 100
  ) x;

  return json_build_object('plan', p, 'count', cnt, 'profiles', profs);
end $$;

-- ---------- FAVORITOS ----------
create table if not exists public.favorites (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  target_id  uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, target_id)
);
alter table public.favorites enable row level security;
drop policy if exists "favorites_all" on public.favorites;
create policy "favorites_all" on public.favorites
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- BÚSQUEDAS GUARDADAS ----------
create table if not exists public.saved_searches (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  name       text not null,
  mode       text not null default 'feed' check (mode in ('feed', 'map')),
  filters    jsonb not null default '{}',
  alerts     boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.saved_searches enable row level security;
drop policy if exists "saved_all" on public.saved_searches;
create policy "saved_all" on public.saved_searches
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- REPORTES DE PERFIL ----------
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason      public.block_reason not null,
  details     text,
  created_at  timestamptz not null default now(),
  check (reporter_id <> reported_id)
);
create index if not exists reports_reported_idx on public.reports (reported_id);
alter table public.reports enable row level security;
drop policy if exists "reports_insert" on public.reports;
create policy "reports_insert" on public.reports
  for insert to authenticated with check (reporter_id = auth.uid());
drop policy if exists "reports_select_own" on public.reports;
create policy "reports_select_own" on public.reports
  for select to authenticated using (reporter_id = auth.uid());

-- ---------- SUSCRIPCIONES PUSH ----------
create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "push_all" on public.push_subscriptions;
create policy "push_all" on public.push_subscriptions
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------- IMÁGENES EN EL CHAT ----------
alter table public.messages add column if not exists image_path text;
-- Permitir mensajes solo-imagen (contenido vacío) manteniendo el tope de 2000
alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check
  check (length(content) <= 2000 and (length(content) >= 1 or image_path is not null));

-- ---------- CÓDIGOS DE VERIFICACIÓN ----------
-- 6 caracteres = 5 números (1-9, sin 0) + 1 letra (A-Z sin O), orden aleatorio.
create or replace function public.gen_code()
returns text language plpgsql as $$
declare
  digits text := '123456789';
  letters text := 'ABCDEFGHIJKLMNPQRSTUVWXYZ'; -- sin O (Ñ y Ç no están en A-Z)
  arr text[] := '{}';
  i int;
  res text;
begin
  for i in 1..5 loop
    arr := array_append(arr, substr(digits, 1 + floor(random() * length(digits))::int, 1));
  end loop;
  arr := array_append(arr, substr(letters, 1 + floor(random() * length(letters))::int, 1));
  select string_agg(c, '') into res from (select unnest(arr) c order by random()) s;
  return res;
end $$;

create table if not exists public.verification_codes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  purpose    text not null check (purpose in ('phone', 'email')),
  code       text not null,
  expires_at timestamptz not null,
  consumed   boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.verification_codes enable row level security;
-- Sin políticas de select/insert directas: se gestiona con RPCs security definer.

-- Solicitar un código (caduca a los 15 min). Devuelve el código para que la
-- Edge Function lo envíe por SMS/email; NO se expone al cliente normal.
create or replace function public.request_verification_code(p_purpose text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  delete from public.verification_codes
    where user_id = auth.uid() and purpose = p_purpose and not consumed;
  insert into public.verification_codes (user_id, purpose, code, expires_at)
  values (auth.uid(), p_purpose, public.gen_code(), now() + interval '15 minutes');
end $$;

-- Verificar el código introducido por el usuario.
create or replace function public.verify_code(p_purpose text, p_code text)
returns boolean
language plpgsql security definer set search_path = public as $$
declare ok boolean;
begin
  update public.verification_codes
    set consumed = true
    where user_id = auth.uid() and purpose = p_purpose
      and upper(code) = upper(p_code) and not consumed and expires_at > now();
  get diagnostics ok = row_count;
  if ok and p_purpose = 'phone' then
    update public.profiles set phone_verified = true where id = auth.uid();
  end if;
  return ok;
end $$;

-- ---------- INSIGNIA DE VERIFICADO ----------
-- Perfil verificado = teléfono verificado (email lo gestiona Supabase Auth).
-- La UI muestra la insignia cuando profiles.phone_verified = true.
