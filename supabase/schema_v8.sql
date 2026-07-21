-- ============================================================
-- BuscoRoomie · Migración v8 (Retención, confianza, grupos, crecimiento)
-- Ejecutar DESPUÉS de schema.sql … schema_v7.sql.
--
-- Incluye:
--  · No molestar que se apaga solo a las 8:00 (hora de España)
--  · Una cuenta por teléfono (email ya es único en Auth)
--  · Reseñas entre roomies (1-5 estrellas, máx. 150 caracteres)
--  · Alertas de búsquedas guardadas (nuevo anuncio en tu zona/precio)
--  · Preferencias de notificaciones y resumen semanal por email (opt-in)
--  · Grupos con roles (renombrar/expulsar) y no leídos por grupo
--  · Programa de referidos
--  · Modo pareja (dos perfiles vinculados)
--  · Perfil público compartible por enlace
-- ============================================================

-- ---------- NO MOLESTAR: se apaga solo a las 8:00 ----------
-- Próximo 08:00 en Europe/Madrid (para fijar dnd_until al activar).
create or replace function public.next_8am()
returns timestamptz language sql stable as $$
  select case
    when (now() at time zone 'Europe/Madrid')
         < (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '8 hours')
      then (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '8 hours') at time zone 'Europe/Madrid'
    else (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '1 day 8 hours') at time zone 'Europe/Madrid'
  end;
$$;
-- El cliente activa DND con dnd_until = next_8am(); is_dnd() ya lo respeta.

-- ---------- UNA CUENTA POR TELÉFONO ----------
create unique index if not exists profiles_phone_unique
  on public.profiles (phone) where phone is not null;

-- ---------- PREFERENCIAS DE NOTIFICACIÓN / EMAIL ----------
alter table public.profiles add column if not exists weekly_email boolean not null default false;
alter table public.profiles add column if not exists notify_likes boolean not null default true;
alter table public.profiles add column if not exists notify_messages boolean not null default true;
alter table public.profiles add column if not exists notify_alerts boolean not null default true;

-- ---------- RESEÑAS ENTRE ROOMIES ----------
create table if not exists public.reviews (
  id          uuid primary key default gen_random_uuid(),
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewed_id uuid not null references public.profiles (id) on delete cascade,
  rating      smallint not null check (rating between 1 and 5),
  comment     text check (char_length(comment) <= 150),
  created_at  timestamptz not null default now(),
  unique (reviewer_id, reviewed_id),
  check (reviewer_id <> reviewed_id)
);
create index if not exists reviews_reviewed_idx on public.reviews (reviewed_id);

alter table public.reviews enable row level security;
create policy "reviews_select" on public.reviews for select to authenticated using (true);
create policy "reviews_insert" on public.reviews
  for insert to authenticated with check (reviewer_id = auth.uid());
create policy "reviews_update" on public.reviews
  for update to authenticated using (reviewer_id = auth.uid());
create policy "reviews_delete" on public.reviews
  for delete to authenticated using (reviewer_id = auth.uid());

-- Media y nº de reseñas denormalizados en el perfil (para la tarjeta)
alter table public.profiles add column if not exists rating_avg numeric(3,2) not null default 0;
alter table public.profiles add column if not exists rating_count int not null default 0;

create or replace function public.refresh_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare tgt uuid := coalesce(new.reviewed_id, old.reviewed_id);
begin
  update public.profiles p set
    rating_count = (select count(*) from public.reviews r where r.reviewed_id = tgt),
    rating_avg = coalesce((select round(avg(rating), 2) from public.reviews r where r.reviewed_id = tgt), 0)
  where p.id = tgt;
  return null;
end $$;

drop trigger if exists reviews_refresh on public.reviews;
create trigger reviews_refresh after insert or update or delete on public.reviews
  for each row execute function public.refresh_rating();

create or replace function public.get_reviews(p_user uuid)
returns json language sql security definer set search_path = public stable as $$
  select coalesce(json_agg(json_build_object(
    'id', r.id, 'rating', r.rating, 'comment', r.comment, 'created_at', r.created_at,
    'reviewer_name', p.name,
    'reviewer_photos', (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = p.id)
  ) order by r.created_at desc), '[]'::json)
  from public.reviews r join public.profiles p on p.id = r.reviewer_id
  where r.reviewed_id = p_user;
$$;

-- ---------- ALERTAS DE BÚSQUEDAS GUARDADAS ----------
-- Amplía el enum de notificaciones (search_alert y review_received)
-- Sentencias sueltas a propósito: Postgres NO permite añadir valores a un enum
-- dentro de un bloque con "exception", y ahí el fallo pasaría desapercibido.
-- El "if not exists" ya las hace repetibles sin error.
alter type public.notification_type add value if not exists 'search_alert';
alter type public.notification_type add value if not exists 'review_received';

-- Al publicarse una habitación nueva, avisa a quien tenga una búsqueda
-- guardada (con alertas) que encaje por precio y zona.
create or replace function public.notify_saved_searches()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner_name text; loc text := lower(coalesce(new.flat_location, ''));
begin
  insert into public.notifications (user_id, actor_id, type, payload)
  select s.user_id, new.profile_id, 'search_alert',
         jsonb_build_object('provider_id', new.profile_id, 'price', new.price, 'search', s.name)
  from public.saved_searches s
  where s.alerts
    and s.user_id <> new.profile_id
    and (coalesce((s.filters->>'maxPrice')::int, 2147483647) >= new.price)
    and (
      coalesce(s.filters->>'zone', '') = ''
      or loc like '%' || lower(s.filters->>'zone') || '%'
    );
  return new;
end $$;

drop trigger if exists provider_search_alert on public.provider_profiles;
create trigger provider_search_alert after insert on public.provider_profiles
  for each row execute function public.notify_saved_searches();

-- Aviso al recibir una reseña
create or replace function public.notify_review()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, actor_id, type, payload)
  values (new.reviewed_id, new.reviewer_id, 'review_received',
          jsonb_build_object('rating', new.rating));
  return new;
end $$;

drop trigger if exists reviews_notify on public.reviews;
create trigger reviews_notify after insert on public.reviews
  for each row execute function public.notify_review();

-- ============================================================
-- GRUPOS: roles y no leídos
-- ============================================================
alter table public.group_members add column if not exists role text not null default 'member'
  check (role in ('owner', 'member'));
alter table public.group_members add column if not exists last_read_at timestamptz not null default now();

-- El creador es owner (create_group de v7 ya lo inserta; lo marcamos aquí)
update public.group_members gm set role = 'owner'
  from public.group_chats g where g.id = gm.group_id and g.owner_id = gm.user_id and gm.role <> 'owner';

create or replace function public.rename_group(p_group uuid, p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid() and role = 'owner') then
    raise exception 'Solo el creador puede renombrar el grupo';
  end if;
  update public.group_chats set name = p_name where id = p_group;
end $$;

create or replace function public.remove_group_member(p_group uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid() and role = 'owner') then
    raise exception 'Solo el creador puede expulsar';
  end if;
  if p_user = auth.uid() then raise exception 'Usa salir del grupo'; end if;
  delete from public.group_members where group_id = p_group and user_id = p_user;
end $$;

create or replace function public.mark_group_read(p_group uuid)
returns void language sql security definer set search_path = public as $$
  update public.group_members set last_read_at = now()
  where group_id = p_group and user_id = auth.uid();
$$;

create or replace function public.group_unread_counts()
returns json language sql security definer set search_path = public stable as $$
  select coalesce(json_object_agg(gid, cnt), '{}'::json) from (
    select m.group_id as gid, count(msg.id) as cnt
    from public.group_members m
    left join public.group_messages msg
      on msg.group_id = m.group_id and msg.created_at > m.last_read_at and msg.sender_id <> m.user_id
    where m.user_id = auth.uid()
    group by m.group_id
  ) s;
$$;

-- ---------- REFERIDOS ----------
alter table public.profiles add column if not exists referral_code text unique;
alter table public.profiles add column if not exists referred_by uuid references public.profiles (id) on delete set null;
alter table public.profiles add column if not exists referrals_count int not null default 0;

create or replace function public.my_referral_code()
returns text language plpgsql security definer set search_path = public as $$
declare code text;
begin
  select referral_code into code from public.profiles where id = auth.uid();
  if code is null then
    code := upper(substr(replace(replace(encode(gen_random_bytes(6), 'base64'), '/', ''), '+', ''), 1, 6));
    update public.profiles set referral_code = code where id = auth.uid();
  end if;
  return code;
end $$;

-- Aplicar un código de referido (una sola vez, no a uno mismo)
create or replace function public.apply_referral(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare ref uuid;
begin
  if exists (select 1 from public.profiles where id = auth.uid() and referred_by is not null) then return; end if;
  select id into ref from public.profiles where referral_code = upper(p_code);
  if ref is null or ref = auth.uid() then return; end if;
  update public.profiles set referred_by = ref where id = auth.uid();
  update public.profiles set referrals_count = referrals_count + 1 where id = ref;
  -- Recompensa sugerida: días de premium (aplícalos aquí o desde una Edge Function).
end $$;

-- ============================================================
-- MODO PAREJA (dos perfiles vinculados)
-- ============================================================
create table if not exists public.couples (
  id         uuid primary key default gen_random_uuid(),
  a_id       uuid not null references public.profiles (id) on delete cascade,
  b_id       uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (a_id),
  unique (b_id),
  check (a_id < b_id)
);
create table if not exists public.couple_invites (
  token      text primary key,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days')
);
alter table public.couples enable row level security;
create policy "couples_select" on public.couples for select to authenticated
  using (auth.uid() in (a_id, b_id));
create policy "couples_delete" on public.couples for delete to authenticated
  using (auth.uid() in (a_id, b_id));

create or replace function public.create_couple_invite()
returns text language plpgsql security definer set search_path = public as $$
declare tok text;
begin
  if exists (select 1 from public.couples where auth.uid() in (a_id, b_id)) then
    raise exception 'Ya estás en modo pareja';
  end if;
  tok := replace(replace(replace(encode(gen_random_bytes(9), 'base64'), '/', '_'), '+', '-'), '=', '');
  insert into public.couple_invites (token, created_by) values (tok, auth.uid());
  return tok;
end $$;

create or replace function public.accept_couple(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare inviter uuid; exp timestamptz; cid uuid; a uuid; b uuid;
begin
  select created_by, expires_at into inviter, exp from public.couple_invites where token = p_token;
  if inviter is null then raise exception 'Invitación no válida'; end if;
  if exp < now() then raise exception 'La invitación ha caducado'; end if;
  if inviter = auth.uid() then raise exception 'No puedes emparejarte contigo'; end if;
  a := least(inviter, auth.uid());
  b := greatest(inviter, auth.uid());
  insert into public.couples (a_id, b_id) values (a, b) returning id into cid;
  delete from public.couple_invites where token = p_token;
  return cid;
end $$;

create or replace function public.my_partner()
returns json language sql security definer set search_path = public stable as $$
  select case when c.id is null then null else
    json_build_object('couple_id', c.id, 'partner_id',
      case when c.a_id = auth.uid() then c.b_id else c.a_id end,
      'partner_name', p.name)
  end
  from (select * from public.couples where auth.uid() in (a_id, b_id) limit 1) c
  left join public.profiles p on p.id = (case when c.a_id = auth.uid() then c.b_id else c.a_id end);
$$;

create or replace function public.break_couple()
returns void language sql security definer set search_path = public as $$
  delete from public.couples where auth.uid() in (a_id, b_id);
$$;

-- ============================================================
-- PERFIL PÚBLICO COMPARTIBLE (accesible sin iniciar sesión)
-- ============================================================
create or replace function public.public_profile(p_id uuid)
returns json language sql security definer set search_path = public stable as $$
  select case when p.id is null or p.is_banned then null else json_build_object(
    'id', p.id, 'name', p.name, 'birth_date', p.birth_date, 'location', p.location,
    'bio', p.bio, 'role', p.role, 'phone_verified', p.phone_verified,
    'rating_avg', p.rating_avg, 'rating_count', p.rating_count,
    'photos', (select coalesce(
                        json_agg(json_build_object('storage_path', ph.storage_path, 'kind', ph.kind, 'is_avatar', ph.is_avatar)),
                        '[]'::json)
                 from public.photos ph where ph.profile_id = p.id)
  ) end
  from (select * from public.profiles where id = p_id) p;
$$;
grant execute on function public.public_profile(uuid) to anon;
