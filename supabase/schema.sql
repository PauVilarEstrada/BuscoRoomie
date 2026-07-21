-- ============================================================
-- BuscoRoomie · Esquema de base de datos para Supabase
-- Ejecutar en: Supabase Dashboard > SQL Editor > New query
-- Idempotencia parcial: pensado para ejecutarse UNA vez en un
-- proyecto limpio.
-- ============================================================

-- ---------- ENUMS ----------
create type public.user_role as enum ('room_seeker', 'room_provider', 'group_seeker');

create type public.gender_t as enum (
  'hombre', 'mujer', 'transgenero', 'no_binario', 'genero_fluido',
  'agenero', 'prefiero_no_decirlo', 'otro'
);

create type public.occupation_t as enum (
  'estudiante', 'trabajo_presencial', 'teletrabajo', 'buscando_empleo'
);

create type public.stay_length_t as enum ('menos_3m', 'de_3_a_6m', 'de_6_a_12m', 'larga');

create type public.gender_pref_t as enum ('hombres', 'mujeres', 'indiferente');

create type public.group_status_t as enum ('pisos_fichados', 'desde_cero');

-- ---------- PERFIL BASE ----------
create table public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  name            text not null,
  last_name       text,
  birth_date      date not null check (birth_date <= (current_date - interval '16 years')::date),
  location        text not null,
  gender          public.gender_t not null,
  occupation      public.occupation_t not null,
  bio             text not null default '',
  role            public.user_role,           -- null hasta completar el onboarding
  instagram       text,
  phone           text,
  name_changed_at timestamptz,                -- regla: cambio de nombre 1 vez / 14 días
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ---------- PERFILES POR ROL ----------
-- Ruta 1: Busco habitación
create table public.seeker_profiles (
  profile_id        uuid primary key references public.profiles (id) on delete cascade,
  budget_max        int not null check (budget_max > 0),
  zones             text[] not null default '{}',
  move_in_date      date not null,
  stay_length       public.stay_length_t not null,
  accepts_pets      boolean not null default false,
  private_bathroom  boolean not null default false,
  furnished         boolean not null default false,
  gender_pref       public.gender_pref_t not null default 'indiferente',
  tidiness          smallint not null check (tidiness between 1 and 5),
  social_life       smallint not null check (social_life between 1 and 5),
  schedule          smallint not null check (schedule between 1 and 5),
  smoker            boolean not null default false,
  updated_at        timestamptz not null default now()
);

-- Ruta 2: Ofrezco habitación
create table public.provider_profiles (
  profile_id        uuid primary key references public.profiles (id) on delete cascade,
  flat_location     text not null,
  lat               double precision,
  lng               double precision,
  price             int not null check (price > 0),
  deposit_months    smallint not null default 1 check (deposit_months in (0, 1, 2)),
  bills_included    boolean not null default false,
  has_elevator      boolean not null default false,
  has_terrace       boolean not null default false,
  has_ac            boolean not null default false,
  has_heating       boolean not null default false,
  has_dishwasher    boolean not null default false,
  total_people      smallint not null check (total_people >= 1),
  room_furnished    boolean not null default true,
  bed_type          text,
  room_has_window   boolean not null default true,
  room_has_bathroom boolean not null default false,
  room_has_desk     boolean not null default false,
  -- Filtros sobre el candidato
  age_min           smallint not null default 16 check (age_min >= 16),
  age_max           smallint not null default 99,
  occupation_pref   public.occupation_t[],     -- null = cualquiera
  accepts_couples   boolean not null default false,
  accepts_pets      boolean not null default false,
  accepts_smokers   boolean not null default false,
  gender_pref       public.gender_pref_t not null default 'indiferente',
  tidiness          smallint not null check (tidiness between 1 and 5),
  social_life       smallint not null check (social_life between 1 and 5),
  schedule          smallint not null check (schedule between 1 and 5),
  flat_bio          text not null default '',
  updated_at        timestamptz not null default now(),
  check (age_max >= age_min)
);

-- Ruta 3: Busco gente para alquilar juntos
create table public.group_profiles (
  profile_id         uuid primary key references public.profiles (id) on delete cascade,
  budget_per_person  int not null check (budget_per_person > 0),
  zones              text[] not null default '{}',
  move_date          date not null,
  group_size         smallint not null check (group_size >= 2),
  status             public.group_status_t not null default 'desde_cero',
  has_pet            boolean not null default false,
  smoker             boolean not null default false,
  tidiness           smallint not null check (tidiness between 1 and 5),
  social_life        smallint not null check (social_life between 1 and 5),
  expense_split      text,                    -- ej. 'a partes iguales', 'por habitación'
  updated_at         timestamptz not null default now()
);

-- ---------- FOTOS ----------
create table public.photos (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('person', 'flat')),
  storage_path text not null,                 -- ruta dentro del bucket 'photos'
  position     smallint not null default 0,
  created_at   timestamptz not null default now()
);
create index photos_profile_idx on public.photos (profile_id);

-- ---------- SWIPES / LIKES ----------
create table public.swipes (
  id         uuid primary key default gen_random_uuid(),
  swiper_id  uuid not null references public.profiles (id) on delete cascade,
  swiped_id  uuid not null references public.profiles (id) on delete cascade,
  liked      boolean not null,
  created_at timestamptz not null default now(),
  unique (swiper_id, swiped_id),
  check (swiper_id <> swiped_id)
);
create index swipes_swiped_idx on public.swipes (swiped_id) where liked;

-- ---------- MATCHES ----------
create table public.matches (
  id         uuid primary key default gen_random_uuid(),
  profile_a  uuid not null references public.profiles (id) on delete cascade,
  profile_b  uuid not null references public.profiles (id) on delete cascade,
  source     text not null default 'swipe' check (source in ('swipe', 'direct')),
  created_at timestamptz not null default now(),
  unique (profile_a, profile_b),
  check (profile_a < profile_b)               -- orden canónico para evitar duplicados
);

-- ---------- MENSAJES (chat en tiempo real) ----------
create table public.messages (
  id         uuid primary key default gen_random_uuid(),
  match_id   uuid not null references public.matches (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  content    text not null check (length(content) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_match_idx on public.messages (match_id, created_at);

-- Habilitar Realtime para el chat
alter publication supabase_realtime add table public.messages;

-- ============================================================
-- TRIGGERS
-- ============================================================

-- updated_at automático
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger seeker_updated before update on public.seeker_profiles
  for each row execute function public.set_updated_at();
create trigger provider_updated before update on public.provider_profiles
  for each row execute function public.set_updated_at();
create trigger group_updated before update on public.group_profiles
  for each row execute function public.set_updated_at();

-- Regla: cambio de nombre/apellidos máx. 1 vez cada 14 días
create or replace function public.enforce_name_change_limit()
returns trigger language plpgsql as $$
begin
  if new.name is distinct from old.name or new.last_name is distinct from old.last_name then
    if old.name_changed_at is not null and old.name_changed_at > now() - interval '14 days' then
      raise exception 'Solo puedes cambiar tu nombre una vez cada 14 dias';
    end if;
    new.name_changed_at = now();
  end if;
  return new;
end $$;

create trigger profiles_name_limit before update on public.profiles
  for each row execute function public.enforce_name_change_limit();

-- Like mutuo -> crear match automáticamente (security definer para saltar RLS de matches)
create or replace function public.handle_mutual_like()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.liked and exists (
    select 1 from public.swipes
    where swiper_id = new.swiped_id and swiped_id = new.swiper_id and liked
  ) then
    insert into public.matches (profile_a, profile_b, source)
    values (least(new.swiper_id, new.swiped_id), greatest(new.swiper_id, new.swiped_id), 'swipe')
    on conflict do nothing;
  end if;
  return new;
end $$;

create trigger swipes_mutual_like after insert on public.swipes
  for each row execute function public.handle_mutual_like();

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================
alter table public.profiles          enable row level security;
alter table public.seeker_profiles   enable row level security;
alter table public.provider_profiles enable row level security;
alter table public.group_profiles    enable row level security;
alter table public.photos            enable row level security;
alter table public.swipes            enable row level security;
alter table public.matches           enable row level security;
alter table public.messages          enable row level security;

-- Perfiles: visibles para usuarios autenticados (necesario para el matching);
-- cada usuario solo puede crear/editar/borrar el suyo.
create policy "profiles_select" on public.profiles
  for select to authenticated using (true);
create policy "profiles_insert" on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy "profiles_update" on public.profiles
  for update to authenticated using (id = auth.uid());
create policy "profiles_delete" on public.profiles
  for delete to authenticated using (id = auth.uid());

-- Mismo patrón para los perfiles de rol
create policy "seeker_select" on public.seeker_profiles
  for select to authenticated using (true);
create policy "seeker_write" on public.seeker_profiles
  for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "provider_select" on public.provider_profiles
  for select to authenticated using (true);
create policy "provider_write" on public.provider_profiles
  for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

create policy "group_select" on public.group_profiles
  for select to authenticated using (true);
create policy "group_write" on public.group_profiles
  for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Fotos
create policy "photos_select" on public.photos
  for select to authenticated using (true);
create policy "photos_write" on public.photos
  for all to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

-- Swipes: solo puedes crear los tuyos y ver los que te involucran
create policy "swipes_insert" on public.swipes
  for insert to authenticated with check (swiper_id = auth.uid());
create policy "swipes_select" on public.swipes
  for select to authenticated using (swiper_id = auth.uid() or swiped_id = auth.uid());

-- Matches: solo los tuyos (se crean vía trigger, no hay policy de insert)
create policy "matches_select" on public.matches
  for select to authenticated using (auth.uid() in (profile_a, profile_b));
create policy "matches_delete" on public.matches
  for delete to authenticated using (auth.uid() in (profile_a, profile_b));

-- Mensajes: solo miembros del match
create policy "messages_select" on public.messages
  for select to authenticated using (
    exists (
      select 1 from public.matches m
      where m.id = match_id and auth.uid() in (m.profile_a, m.profile_b)
    )
  );
create policy "messages_insert" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid() and exists (
      select 1 from public.matches m
      where m.id = match_id and auth.uid() in (m.profile_a, m.profile_b)
    )
  );

-- ============================================================
-- STORAGE
-- ============================================================
-- Bucket público de fotos. Cada usuario sube a su propia carpeta: {uid}/archivo.jpg
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do nothing;

create policy "photos_public_read" on storage.objects
  for select using (bucket_id = 'photos');

create policy "photos_upload_own_folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "photos_update_own" on storage.objects
  for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "photos_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);
