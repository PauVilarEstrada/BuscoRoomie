-- ============================================================
-- BuscoRoomie · Migración v2 (Fases 3-5)
-- Ejecutar DESPUÉS de schema.sql en el SQL Editor de Supabase.
-- Añade: notificaciones, bloqueos, conversaciones directas
-- y origen de los likes (RoomMatch vs Feed).
-- ============================================================

-- ---------- ORIGEN DEL SWIPE (para estadísticas) ----------
alter table public.swipes
  add column if not exists origin text not null default 'match'
  check (origin in ('match', 'feed'));

-- ---------- BLOQUEOS ----------
-- Guardamos SIEMPRE el motivo: es la base para futuros baneos
-- y para estadísticas de moderación de la app.
create type public.block_reason as enum (
  'spam', 'acoso', 'contenido_inapropiado', 'perfil_falso', 'estafa', 'otro'
);

create table public.blocks (
  id          uuid primary key default gen_random_uuid(),
  blocker_id  uuid not null references public.profiles (id) on delete cascade,
  blocked_id  uuid not null references public.profiles (id) on delete cascade,
  reason      public.block_reason not null,
  details     text,                          -- explicación libre del usuario
  created_at  timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;

create policy "blocks_insert" on public.blocks
  for insert to authenticated with check (blocker_id = auth.uid());
create policy "blocks_select_own" on public.blocks
  for select to authenticated using (blocker_id = auth.uid());
-- Nota: el bloqueado NO ve que le han bloqueado. Los administradores
-- consultan esta tabla con la service_role key para moderación/baneos:
--   select blocked_id, count(*), array_agg(distinct reason)
--   from blocks group by blocked_id order by count(*) desc;

-- IDs que el usuario actual no debe ver (bloqueados por él o que le bloquearon).
-- security definer para poder leer bloqueos ajenos sin exponer quién bloqueó.
create or replace function public.get_hidden_profile_ids()
returns setof uuid
language sql security definer set search_path = public as $$
  select blocked_id from public.blocks where blocker_id = auth.uid()
  union
  select blocker_id from public.blocks where blocked_id = auth.uid();
$$;

-- ---------- NOTIFICACIONES ----------
create type public.notification_type as enum (
  'like_received',   -- alguien te ha dado like (RoomMatch o Feed)
  'new_match',       -- like mutuo -> match
  'new_message',     -- te han escrito
  'direct_request'   -- alguien ha abierto un chat directo contigo
);

create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles (id) on delete cascade,
  actor_id   uuid references public.profiles (id) on delete cascade,
  type       public.notification_type not null,
  payload    jsonb not null default '{}',   -- ej. {"origin":"feed","match_id":"..."}
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

create policy "notifications_select" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "notifications_update" on public.notifications
  for update to authenticated using (user_id = auth.uid());
-- Inserción solo vía triggers (security definer), sin policy de insert.

alter publication supabase_realtime add table public.notifications;

-- ---------- TRIGGERS DE NOTIFICACIÓN ----------
create or replace function public.notify_on_like()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.liked then
    insert into public.notifications (user_id, actor_id, type, payload)
    values (new.swiped_id, new.swiper_id, 'like_received',
            jsonb_build_object('origin', new.origin));
  end if;
  return new;
end $$;

create trigger swipes_notify after insert on public.swipes
  for each row execute function public.notify_on_like();

create or replace function public.notify_on_match()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.source = 'swipe' then
    insert into public.notifications (user_id, actor_id, type, payload) values
      (new.profile_a, new.profile_b, 'new_match', jsonb_build_object('match_id', new.id)),
      (new.profile_b, new.profile_a, 'new_match', jsonb_build_object('match_id', new.id));
  else
    -- chat directo: solo se notifica al receptor (lo hace start_direct_conversation)
    null;
  end if;
  return new;
end $$;

create trigger matches_notify after insert on public.matches
  for each row execute function public.notify_on_match();

create or replace function public.notify_on_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  recipient uuid;
begin
  select case when m.profile_a = new.sender_id then m.profile_b else m.profile_a end
    into recipient from public.matches m where m.id = new.match_id;
  -- Evita spam: no acumular notificaciones de mensaje sin leer del mismo chat
  if not exists (
    select 1 from public.notifications
    where user_id = recipient and type = 'new_message'
      and payload->>'match_id' = new.match_id::text and not read
  ) then
    insert into public.notifications (user_id, actor_id, type, payload)
    values (recipient, new.sender_id, 'new_message',
            jsonb_build_object('match_id', new.match_id));
  end if;
  return new;
end $$;

create trigger messages_notify after insert on public.messages
  for each row execute function public.notify_on_message();

-- ---------- CHAT DIRECTO (desde el Feed) ----------
-- Crea (o devuelve) una conversación 'direct' entre el usuario y target.
create or replace function public.start_direct_conversation(target uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  a uuid := least(auth.uid(), target);
  b uuid := greatest(auth.uid(), target);
  conv_id uuid;
  existed boolean;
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

  select id, true into conv_id, existed from public.matches
    where profile_a = a and profile_b = b;

  if conv_id is null then
    insert into public.matches (profile_a, profile_b, source)
    values (a, b, 'direct') returning id into conv_id;
    insert into public.notifications (user_id, actor_id, type, payload)
    values (target, auth.uid(), 'direct_request', jsonb_build_object('match_id', conv_id));
  end if;

  return conv_id;
end $$;

-- ---------- BLOQUEO EFECTIVO EN EL CHAT ----------
-- Impide enviar mensajes si hay un bloqueo entre los miembros del match.
create or replace function public.members_not_blocked(m_id uuid)
returns boolean
language sql security definer set search_path = public as $$
  select not exists (
    select 1
    from public.matches m
    join public.blocks b
      on (b.blocker_id = m.profile_a and b.blocked_id = m.profile_b)
      or (b.blocker_id = m.profile_b and b.blocked_id = m.profile_a)
    where m.id = m_id
  );
$$;

drop policy if exists "messages_insert" on public.messages;
create policy "messages_insert" on public.messages
  for insert to authenticated with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.id = match_id and auth.uid() in (m.profile_a, m.profile_b)
    )
    and public.members_not_blocked(match_id)
  );
