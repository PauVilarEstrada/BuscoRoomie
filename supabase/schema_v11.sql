-- ============================================================
-- BuscoRoomie · Migración v11 (Confianza, Matching avanzado, Utilidad)
-- Ejecutar DESPUÉS de schema.sql … schema_v10.sql.
--
-- Recuerda el modelo: BuscoRoomie NO cobra alquileres. Solo ingresa por
-- anuncios/suscripción. Los planes de pago dan insignia visible, más
-- visibilidad y prioridad entre premiums.
-- ============================================================

-- ---------- VERIFICACIÓN POR NIVELES ----------
alter table public.profiles add column if not exists id_verified boolean not null default false; -- foto/DNI, revisión admin
alter table public.profiles add column if not exists intro_video_url text;                        -- vídeo corto de la persona
alter table public.profiles add column if not exists languages text[] not null default '{}';       -- idiomas que habla
alter table public.profiles add column if not exists roomie_type text;                             -- resultado del quiz

-- Nivel 0 nada · 1 email · 2 email+teléfono · 3 +DNI (color de insignia en la UI)
create or replace function public.verification_level(uid uuid)
returns int language sql security definer set search_path = public stable as $$
  select case
    when p.id_verified then 3
    when p.phone_verified then 2
    when (select email_confirmed_at is not null from auth.users u where u.id = uid) then 1
    else 0
  end
  from public.profiles p where p.id = uid;
$$;

-- ---------- TIEMPO DE RESPUESTA ("responde en ~X h") ----------
-- Media (en horas) entre recibir un mensaje y contestar. NULL si no hay datos.
create or replace function public.response_time_hours(uid uuid)
returns numeric language sql security definer set search_path = public stable as $$
  with mine as (
    select msg.match_id, msg.created_at, msg.sender_id
    from public.messages msg join public.matches m on m.id = msg.match_id
    where uid in (m.profile_a, m.profile_b)
  ),
  gaps as (
    select extract(epoch from (
      (select min(r.created_at) from mine r where r.match_id = i.match_id and r.sender_id = uid and r.created_at > i.created_at)
      - i.created_at)) / 3600.0 as h
    from mine i where i.sender_id <> uid
  )
  select round(avg(h)::numeric, 1) from gaps where h is not null and h <= 168; -- ignora > 1 semana
$$;

-- ---------- PRECIO MEDIO DE LA ZONA ----------
create or replace function public.zone_avg_price(p_zone text)
returns int language sql security definer set search_path = public stable as $$
  select round(avg(price))::int from public.provider_profiles
  where p_zone <> '' and lower(flat_location) like '%' || lower(p_zone) || '%';
$$;

-- ---------- FICHA DE PISO: MÁS FILTROS ----------
alter table public.provider_profiles add column if not exists lgbt_friendly boolean not null default false;
alter table public.provider_profiles add column if not exists home_language text;                 -- idioma principal en casa
alter table public.provider_profiles add column if not exists housemates_age_min smallint;
alter table public.provider_profiles add column if not exists housemates_age_max smallint;
alter table public.provider_profiles add column if not exists has_couple boolean not null default false; -- ya vive una pareja
alter table public.provider_profiles add column if not exists short_term boolean not null default false; -- temporada/corta estancia
-- Historial de precio para alertas de "bajada de precio"
alter table public.provider_profiles add column if not exists prev_price int;

create or replace function public.track_price_change()
returns trigger language plpgsql as $$
begin
  if new.price <> old.price then new.prev_price := old.price; end if;
  return new;
end $$;
drop trigger if exists provider_price_change on public.provider_profiles;
create trigger provider_price_change before update on public.provider_profiles
  for each row execute function public.track_price_change();

-- Aviso de bajada de precio a quien tenga la habitación en favoritos
create or replace function public.notify_price_drop()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.price < old.price then
    insert into public.notifications (user_id, actor_id, type, payload)
    select f.user_id, new.profile_id, 'search_alert',
           jsonb_build_object('provider_id', new.profile_id, 'price', new.price, 'drop', true)
    from public.favorites f where f.target_id = new.profile_id;
  end if;
  return new;
end $$;
drop trigger if exists provider_price_drop on public.provider_profiles;
create trigger provider_price_drop after update on public.provider_profiles
  for each row execute function public.notify_price_drop();

-- ---------- SEEKER / GRUPO: DEAL-BREAKERS Y NUEVOS CAMPOS ----------
alter table public.seeker_profiles add column if not exists db_no_smokers boolean not null default false; -- imprescindible sin fumadores
alter table public.seeker_profiles add column if not exists db_pet_friendly boolean not null default false; -- imprescindible pet-friendly
alter table public.seeker_profiles add column if not exists lgbt_pref boolean not null default false;
alter table public.seeker_profiles add column if not exists is_erasmus boolean not null default false;
alter table public.seeker_profiles add column if not exists short_term boolean not null default false;
alter table public.seeker_profiles add column if not exists semester_from date;
alter table public.seeker_profiles add column if not exists semester_to date;

alter table public.group_profiles add column if not exists db_no_smokers boolean not null default false;
alter table public.group_profiles add column if not exists db_pet_friendly boolean not null default false;
alter table public.group_profiles add column if not exists is_erasmus boolean not null default false;
alter table public.group_profiles add column if not exists short_term boolean not null default false;

-- ---------- AGENDAR VISITA DESDE EL CHAT ----------
do $$ begin
  create type public.visit_status as enum ('pending', 'accepted', 'declined');
exception when duplicate_object then null; end $$;

create table if not exists public.visits (
  id           uuid primary key default gen_random_uuid(),
  match_id     uuid not null references public.matches (id) on delete cascade,
  proposer_id  uuid not null references public.profiles (id) on delete cascade,
  scheduled_at timestamptz not null,
  note         text,
  status       public.visit_status not null default 'pending',
  created_at   timestamptz not null default now()
);
alter table public.visits enable row level security;
create policy "visits_select" on public.visits for select to authenticated
  using (exists (select 1 from public.matches m where m.id = match_id and auth.uid() in (m.profile_a, m.profile_b)));
create policy "visits_insert" on public.visits for insert to authenticated
  with check (proposer_id = auth.uid() and exists (select 1 from public.matches m where m.id = match_id and auth.uid() in (m.profile_a, m.profile_b)));
create policy "visits_update" on public.visits for update to authenticated
  using (exists (select 1 from public.matches m where m.id = match_id and auth.uid() in (m.profile_a, m.profile_b)));

create or replace function public.propose_visit(p_match uuid, p_when timestamptz, p_note text)
returns uuid language plpgsql security definer set search_path = public as $$
declare vid uuid; other uuid;
begin
  insert into public.visits (match_id, proposer_id, scheduled_at, note)
  values (p_match, auth.uid(), p_when, p_note) returning id into vid;
  select case when m.profile_a = auth.uid() then m.profile_b else m.profile_a end into other
    from public.matches m where m.id = p_match;
  insert into public.notifications (user_id, actor_id, type, payload)
  values (other, auth.uid(), 'new_message', jsonb_build_object('match_id', p_match, 'visit', true));
  return vid;
end $$;

create or replace function public.respond_visit(p_visit uuid, p_status public.visit_status)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.visits set status = p_status
  where id = p_visit and exists (
    select 1 from public.matches m where m.id = match_id and auth.uid() in (m.profile_a, m.profile_b)
  );
end $$;
