-- ============================================================================
-- 0007 · Producto: solicitudes formales, verificación del inmueble,
-- estadísticas del anunciante, estancias por semestre y reseñas verificadas
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Solicitudes de habitación con estado y respuesta
-- ---------------------------------------------------------------------------
alter table public.applications
  add column if not exists room_id       uuid references public.rooms(id) on delete set null,
  add column if not exists response_note text check (char_length(response_note) <= 500),
  add column if not exists responded_at  timestamptz,
  add column if not exists withdrawn_at  timestamptz;

-- El solicitante puede retirar su solicitud
create policy app_delete_applicant on public.applications for delete to app_user
  using (applicant_id = app.uid());

create or replace function public.respond_application(p_app uuid, p_status public.application_status, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('accepted', 'rejected') then
    raise exception 'Estado no válido';
  end if;
  update public.applications
     set status = p_status, response_note = nullif(trim(p_note), ''), responded_at = now()
   where id = p_app and provider_id = app.uid();
  if not found then
    raise exception 'Solicitud no encontrada';
  end if;
end $$;
grant execute on function public.respond_application(uuid, public.application_status, text) to app_user;

-- Aviso al anunciante cuando recibe una solicitud
create or replace function public.notify_application_received() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, actor_id, type, payload)
  values (new.provider_id, new.applicant_id, 'application_update', jsonb_build_object('received', true, 'application_id', new.id));
  return new;
end $$;
drop trigger if exists applications_notify_received on public.applications;
create trigger applications_notify_received after insert on public.applications
  for each row execute function public.notify_application_received();

-- ---------------------------------------------------------------------------
-- Verificación del inmueble (fotos tomadas en el piso con ubicación o videollamada)
-- ---------------------------------------------------------------------------
alter table public.provider_profiles add column if not exists verified_at timestamptz;

create table if not exists public.listing_verifications (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.profiles(id) on delete cascade,
  method       text not null check (method in ('photos', 'video')),
  status       text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  path         text,
  lat          double precision,
  lng          double precision,
  distance_m   integer,
  note         text check (char_length(note) <= 500),
  admin_note   text,
  reviewed_by  uuid references public.profiles(id) on delete set null,
  reviewed_at  timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists listing_verifications_provider_idx on public.listing_verifications(provider_id, created_at desc);
alter table public.listing_verifications enable row level security;
create policy lv_select_own on public.listing_verifications for select to app_user using (provider_id = app.uid());
create policy lv_insert_own on public.listing_verifications for insert to app_user
  with check (provider_id = app.uid() and status = 'pending' and reviewed_by is null);
grant select, insert on public.listing_verifications to app_user;

-- Distancia en metros entre dos coordenadas (haversine)
create or replace function public.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns integer language sql immutable as $$
  select round(6371000 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )))::int
$$;
grant execute on function public.distance_m(double precision, double precision, double precision, double precision) to app_user;

-- ---------------------------------------------------------------------------
-- Estadísticas del anunciante
-- ---------------------------------------------------------------------------
create or replace function public.provider_insights()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  me uuid := app.uid();
  pp public.provider_profiles;
  city text;
  result jsonb;
begin
  select * into pp from public.provider_profiles where profile_id = me;
  if pp.profile_id is null then
    return null;
  end if;
  city := lower(trim(split_part(pp.flat_location, ',', -1)));

  with scores as (
    select v.profile_id,
           (select count(*) from public.swipes s where s.swiped_id = v.profile_id and s.liked and s.created_at > now() - interval '30 days') * 3
         + (select count(*) from public.profile_views pv where pv.viewed_id = v.profile_id and pv.viewed_at > now() - interval '30 days') as score
      from public.provider_profiles v
      join public.profiles p on p.id = v.profile_id
     where v.available is not false and not p.is_banned
       and lower(trim(split_part(v.flat_location, ',', -1))) = city
  ), ranked as (
    select profile_id, rank() over (order by score desc) as pos, count(*) over () as total from scores
  )
  select jsonb_build_object(
    'views_total', coalesce(pp.views, 0),
    'views_7d', (select count(*) from public.profile_views where viewed_id = me and viewed_at > now() - interval '7 days'),
    'views_30d', (select count(*) from public.profile_views where viewed_id = me and viewed_at > now() - interval '30 days'),
    'likes_total', (select count(*) from public.swipes where swiped_id = me and liked),
    'likes_7d', (select count(*) from public.swipes where swiped_id = me and liked and created_at > now() - interval '7 days'),
    'superlikes', (select count(*) from public.swipes where swiped_id = me and liked and is_super),
    'matches', (select count(*) from public.matches where me in (profile_a, profile_b)),
    'conversations', (select count(distinct m.match_id) from public.messages m join public.matches x on x.id = m.match_id where me in (x.profile_a, x.profile_b)),
    'applications', jsonb_build_object(
      'pending', (select count(*) from public.applications where provider_id = me and status = 'pending'),
      'accepted', (select count(*) from public.applications where provider_id = me and status = 'accepted'),
      'rejected', (select count(*) from public.applications where provider_id = me and status = 'rejected')),
    'rank', (select pos from ranked where profile_id = me),
    'rank_total', (select max(total) from ranked),
    'city', initcap(city),
    'price', pp.price,
    'zone_avg_price', public.zone_avg_price(city),
    'verified', pp.verified_at is not null,
    'daily_views', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'views', (
        select count(*) from public.profile_views pv where pv.viewed_id = me and pv.viewed_at::date = d::date)) order by d), '[]'::jsonb)
        from generate_series(current_date - 13, current_date, interval '1 day') d)
  ) into result;
  return result;
end $$;
grant execute on function public.provider_insights() to app_user;

-- ---------------------------------------------------------------------------
-- Reseñas verificadas: solo tras una conversación real (ambos han escrito
-- al menos 3 mensajes en un chat que existe desde hace 24 h o más).
-- ---------------------------------------------------------------------------
create or replace function public.can_review(target uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
     where ((m.profile_a = app.uid() and m.profile_b = target) or (m.profile_b = app.uid() and m.profile_a = target))
       and m.created_at < now() - interval '24 hours'
       and (select count(*) from public.messages x where x.match_id = m.id and x.sender_id = app.uid() and x.deleted_at is null) >= 3
       and (select count(*) from public.messages x where x.match_id = m.id and x.sender_id = target and x.deleted_at is null) >= 3
  )
$$;
