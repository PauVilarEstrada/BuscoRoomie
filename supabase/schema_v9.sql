-- ============================================================
-- BuscoRoomie · Migración v9 (Fichas ricas, Passport, Boost, Stats, Solicitudes)
-- Ejecutar DESPUÉS de schema.sql … schema_v8.sql.
--
-- Incluye:
--  · Fichas de piso ampliadas (m², planta, orientación, cert. energético,
--    gastos de comunidad, disponibilidad, vídeo/tour)
--  · Prompts de perfil y test de compatibilidad (jsonb)
--  · Insignias de actividad (calculadas)
--  · Estadísticas del anunciante (vistas + likes)
--  · Passport (buscar en otra ciudad): 1 gratis + 1/mes con plan de pago
--  · Boost del perfil y premium temporal (recompensa de referidos)
--  · Grupos: reglas de la casa + housewarming
--  · Solicitudes formales de habitación con documentación
-- ============================================================

-- ---------- FICHA DE PISO AMPLIADA ----------
alter table public.provider_profiles add column if not exists area_m2 int;
alter table public.provider_profiles add column if not exists floor text;               -- ej. "3º", "Bajo", "Ático"
alter table public.provider_profiles add column if not exists orientation text;         -- ej. "Sur", "Exterior"
alter table public.provider_profiles add column if not exists energy_cert text;          -- A..G
alter table public.provider_profiles add column if not exists community_fees int;         -- €/mes
alter table public.provider_profiles add column if not exists available_from date;
alter table public.provider_profiles add column if not exists video_url text;             -- tour/vídeo (YouTube, etc.)
alter table public.provider_profiles add column if not exists views int not null default 0;

-- ---------- PROMPTS Y TEST DE COMPATIBILIDAD ----------
alter table public.profiles add column if not exists prompts jsonb not null default '{}'; -- {"bedtime":"...", ...}
alter table public.profiles add column if not exists quiz jsonb not null default '{}';     -- respuestas del cuestionario

-- ---------- PREMIUM TEMPORAL + BOOST + PASSPORT ----------
alter table public.profiles add column if not exists premium_until timestamptz;           -- premium por recompensa/regalo
alter table public.profiles add column if not exists boost_until timestamptz;             -- destacado temporal
alter table public.profiles add column if not exists passports_left int not null default 1;
alter table public.profiles add column if not exists passport_city text;                   -- ciudad activa del passport
alter table public.profiles add column if not exists passport_refilled_at timestamptz;

-- Plan efectivo: el de pago, o premium temporal vigente cuenta como 'plus'.
create or replace function public.effective_plan(uid uuid)
returns public.plan_tier language sql stable as $$
  select case
    when p.plan <> 'free' then p.plan
    when p.premium_until is not null and p.premium_until > now() then 'plus'::public.plan_tier
    else 'free'::public.plan_tier
  end
  from public.profiles p where p.id = uid;
$$;

-- get_usage (v6) ahora usa el plan efectivo
create or replace function public.get_usage()
returns json language plpgsql security definer set search_path = public stable as $$
declare
  p public.plan_tier;
  lk int; ch int; su int; ads boolean;
  used_likes int; used_chats int; used_supers int;
  w timestamptz := public.daily_window_start();
begin
  p := public.effective_plan(auth.uid());
  select likes, chats, supers, no_ads into lk, ch, su, ads from public.plan_limits(p);
  select count(*) into used_likes from public.swipes where swiper_id = auth.uid() and liked and not is_super and created_at >= w;
  select count(*) into used_supers from public.swipes where swiper_id = auth.uid() and is_super and created_at >= w;
  select count(*) into used_chats from public.matches where started_by = auth.uid() and source = 'direct' and created_at >= w;
  return json_build_object(
    'plan', p, 'ads', not ads,
    'likes_limit', lk, 'likes_used', used_likes, 'likes_left', greatest(0, lk - used_likes),
    'chats_limit', ch, 'chats_used', used_chats, 'chats_left', greatest(0, ch - used_chats),
    'supers_limit', su, 'supers_used', used_supers, 'supers_left', greatest(0, su - used_supers),
    'reset_at', w + interval '1 day'
  );
end $$;

-- Los límites por plan/superlike también usan el plan efectivo
create or replace function public.enforce_swipe_limit()
returns trigger language plpgsql as $$
declare lim int;
begin
  if new.liked and not new.is_super then
    select likes into lim from public.plan_limits(public.effective_plan(new.swiper_id));
    if (select count(*) from public.swipes where swiper_id = new.swiper_id and liked and not is_super and created_at >= public.daily_window_start()) >= lim then
      raise exception 'limite diario de likes alcanzado';
    end if;
  end if;
  return new;
end $$;

create or replace function public.enforce_superlike_limit()
returns trigger language plpgsql as $$
declare lim int;
begin
  if new.is_super then
    select supers into lim from public.plan_limits(public.effective_plan(new.swiper_id));
    if (select count(*) from public.swipes where swiper_id = new.swiper_id and is_super and created_at >= public.daily_window_start()) >= lim then
      raise exception 'limite diario de superlikes alcanzado';
    end if;
  end if;
  return new;
end $$;

-- Estado del Passport: 1 gratis por cuenta; con plan de pago se recarga +1 cada mes.
create or replace function public.get_passport()
returns json language plpgsql security definer set search_path = public as $$
declare p record; paying boolean;
begin
  select * into p from public.profiles where id = auth.uid();
  paying := public.effective_plan(auth.uid()) <> 'free';
  -- Recarga mensual para usuarios de pago
  if paying and (p.passport_refilled_at is null or date_trunc('month', p.passport_refilled_at) < date_trunc('month', now())) then
    update public.profiles set passports_left = passports_left + 1, passport_refilled_at = now() where id = auth.uid();
    select * into p from public.profiles where id = auth.uid();
  end if;
  return json_build_object('left', p.passports_left, 'city', p.passport_city, 'paying', paying);
end $$;

-- Activar el Passport en una ciudad (consume 1)
create or replace function public.use_passport(p_city text)
returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select passports_left into n from public.profiles where id = auth.uid();
  if n <= 0 then return false; end if;
  update public.profiles set passports_left = passports_left - 1, passport_city = p_city where id = auth.uid();
  return true;
end $$;

create or replace function public.clear_passport()
returns void language sql security definer set search_path = public as $$
  update public.profiles set passport_city = null where id = auth.uid();
$$;

-- Boost: destaca tu perfil 30 min (paga o consumible). Ranquea primero en el cliente.
create or replace function public.activate_boost()
returns timestamptz language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set boost_until = now() + interval '30 minutes' where id = auth.uid();
  return now() + interval '30 minutes';
end $$;

-- ---------- ESTADÍSTICAS DEL ANUNCIANTE ----------
-- Cuenta una visita a un anuncio (con control anti-repetición desde el cliente).
create or replace function public.register_view(p_provider uuid)
returns void language sql security definer set search_path = public as $$
  update public.provider_profiles set views = views + 1
  where profile_id = p_provider and profile_id <> auth.uid();
$$;

create or replace function public.provider_stats()
returns json language plpgsql security definer set search_path = public stable as $$
declare v int; l int; m int;
begin
  select coalesce(views, 0) into v from public.provider_profiles where profile_id = auth.uid();
  select count(*) into l from public.swipes where swiped_id = auth.uid() and liked;
  select count(*) into m from public.matches where auth.uid() in (profile_a, profile_b);
  return json_build_object('views', coalesce(v, 0), 'likes', l, 'matches', m);
end $$;

-- ---------- INSIGNIAS DE ACTIVIDAD (calculadas) ----------
create or replace function public.profile_badges(uid uuid)
returns json language sql stable as $$
  select json_build_object(
    'verified', (select phone_verified from public.profiles where id = uid),
    'active', (select last_active_at > now() - interval '2 days' from public.profiles where id = uid),
    'well_rated', (select rating_count >= 3 and rating_avg >= 4 from public.profiles where id = uid),
    'popular', (select count(*) >= 10 from public.swipes where swiped_id = uid and liked)
  );
$$;

-- ---------- GRUPOS: REGLAS DE LA CASA + HOUSEWARMING ----------
alter table public.group_chats add column if not exists house_rules text;
alter table public.group_chats add column if not exists housewarming_at timestamptz;
alter table public.group_chats add column if not exists housewarming_note text;

create or replace function public.update_group_meta(p_group uuid, p_rules text, p_hw_at timestamptz, p_hw_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid() and role = 'owner') then
    raise exception 'Solo el creador puede editar el grupo';
  end if;
  update public.group_chats set house_rules = p_rules, housewarming_at = p_hw_at, housewarming_note = p_hw_note where id = p_group;
end $$;

-- ---------- SOLICITUDES FORMALES DE HABITACIÓN ----------
do $$ begin
  create type public.application_status as enum ('pending', 'accepted', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.applications (
  id           uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  provider_id  uuid not null references public.profiles (id) on delete cascade,
  message      text check (char_length(message) <= 500),
  doc_path     text,                       -- bucket privado 'documents' (nómina, aval...)
  move_in      date,
  status       public.application_status not null default 'pending',
  created_at   timestamptz not null default now(),
  unique (applicant_id, provider_id),
  check (applicant_id <> provider_id)
);
alter table public.applications enable row level security;
create policy "app_insert" on public.applications for insert to authenticated with check (applicant_id = auth.uid());
create policy "app_select" on public.applications for select to authenticated
  using (applicant_id = auth.uid() or provider_id = auth.uid());
create policy "app_update_provider" on public.applications for update to authenticated
  using (provider_id = auth.uid());

-- Bucket privado para documentación de las solicitudes
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
  on conflict (id) do nothing;
create policy "docs_owner_rw" on storage.objects for all to authenticated
  using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
-- El anunciante lee los documentos de las solicitudes que ha recibido
create policy "docs_provider_read" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and exists (
    select 1 from public.applications a
    where a.provider_id = auth.uid() and a.doc_path = name
  ));

create or replace function public.set_application_status(p_app uuid, p_status public.application_status)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.applications set status = p_status
  where id = p_app and provider_id = auth.uid();
end $$;

-- ---------- REFERIDOS CON RECOMPENSA REAL (días premium) ----------
-- Reemplaza apply_referral (v8): al referir, ambos ganan 7 días de premium.
create or replace function public.apply_referral(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare ref uuid;
begin
  if exists (select 1 from public.profiles where id = auth.uid() and referred_by is not null) then return; end if;
  select id into ref from public.profiles where referral_code = upper(p_code);
  if ref is null or ref = auth.uid() then return; end if;
  update public.profiles set referred_by = ref,
    premium_until = greatest(coalesce(premium_until, now()), now()) + interval '7 days'
    where id = auth.uid();
  update public.profiles set referrals_count = referrals_count + 1,
    premium_until = greatest(coalesce(premium_until, now()), now()) + interval '7 days'
    where id = ref;
end $$;
