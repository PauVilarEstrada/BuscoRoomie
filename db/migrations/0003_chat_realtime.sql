-- ============================================================================
-- 0003 · Chat mejorado y señales en tiempo real
--
-- Tiempo real sin servicios externos: la base de datos emite "señales" (solo
-- tipo + id, nunca contenido) a un tema secreto por usuario mediante Supabase
-- Realtime (realtime.send). El cliente, al recibirla, pide los datos a la API,
-- que es quien aplica los permisos. Si realtime.send no existe (Postgres local),
-- app.signal no hace nada y el cliente funciona por sondeo.
-- ============================================================================

-- Claves secretas de los temas de cada conversación (para "escribiendo…")
alter table public.matches     add column if not exists signal_key text not null default encode(extensions.gen_random_bytes(18), 'hex');
alter table public.group_chats add column if not exists signal_key text not null default encode(extensions.gen_random_bytes(18), 'hex');

-- Mensajes: respuestas, edición, borrado y hora de lectura
alter table public.messages
  add column if not exists reply_to   uuid references public.messages(id) on delete set null,
  add column if not exists edited_at  timestamptz,
  add column if not exists deleted_at timestamptz,
  add column if not exists read_at    timestamptz;
alter table public.group_messages
  add column if not exists reply_to   uuid references public.group_messages(id) on delete set null,
  add column if not exists edited_at  timestamptz,
  add column if not exists deleted_at timestamptz;

-- Un mensaje borrado (borrado lógico) se queda sin contenido.
alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check check (
  length(content) <= 2000 and (length(content) >= 1 or image_path is not null or audio_path is not null or deleted_at is not null));
alter table public.group_messages drop constraint if exists group_messages_check;
alter table public.group_messages add constraint group_messages_check check (
  length(content) <= 2000 and (length(content) >= 1 or image_path is not null or deleted_at is not null));

create index if not exists messages_match_created_idx on public.messages(match_id, created_at desc);
create index if not exists group_messages_group_created_idx on public.group_messages(group_id, created_at desc);
create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);

-- Reacciones
create table if not exists public.message_reactions (
  message_id  uuid not null references public.messages(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
create table if not exists public.group_message_reactions (
  message_id  uuid not null references public.group_messages(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);
alter table public.message_reactions enable row level security;
alter table public.group_message_reactions enable row level security;

create or replace function public.is_match_participant(p_match uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    where m.id = p_match and app.uid() in (m.profile_a, m.profile_b)
  )
$$;

create policy mr_select on public.message_reactions for select to app_user
  using (exists (select 1 from public.messages m where m.id = message_id and public.is_match_participant(m.match_id)));
create policy mr_insert on public.message_reactions for insert to app_user
  with check (user_id = app.uid() and exists (select 1 from public.messages m where m.id = message_id and public.is_match_participant(m.match_id)));
create policy mr_delete on public.message_reactions for delete to app_user
  using (user_id = app.uid());

create policy gmr_select on public.group_message_reactions for select to app_user
  using (exists (select 1 from public.group_messages m where m.id = message_id and public.is_group_member(m.group_id)));
create policy gmr_insert on public.group_message_reactions for insert to app_user
  with check (user_id = app.uid() and exists (select 1 from public.group_messages m where m.id = message_id and public.is_group_member(m.group_id)));
create policy gmr_delete on public.group_message_reactions for delete to app_user
  using (user_id = app.uid());

-- El autor puede editar/borrar (borrado lógico) sus propios mensajes
create policy messages_update_own on public.messages for update to app_user
  using (sender_id = app.uid()) with check (sender_id = app.uid());
create policy gmsg_update_own on public.group_messages for update to app_user
  using (sender_id = app.uid()) with check (sender_id = app.uid());

grant select, insert, update, delete on public.message_reactions, public.group_message_reactions to app_user;
grant execute on function public.is_match_participant(uuid) to app_user;

-- Marcar como leído también fija read_at (doble check con hora)
create or replace function public.mark_conversation_read(m_id uuid)
returns void language sql security definer set search_path = public as $$
  update public.messages
     set read = true, read_at = coalesce(read_at, now())
   where match_id = m_id
     and sender_id <> app.uid()
     and not read
     and public.is_match_participant(m_id);
$$;

-- ---------------------------------------------------------------------------
-- Señales
-- ---------------------------------------------------------------------------
create or replace function app.signal(p_user uuid, p_event text, p_payload jsonb)
returns void language plpgsql security definer set search_path = app, public as $$
declare k text;
begin
  if to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then
    return;
  end if;
  select signal_key into k from app.users where id = p_user;
  if k is null then return; end if;
  execute 'select realtime.send($1, $2, $3, false)' using p_payload, p_event, 'u:' || k;
exception when others then
  -- Una señal perdida nunca debe romper la escritura: el cliente también sondea.
  null;
end $$;
revoke all on function app.signal(uuid, text, jsonb) from public;

create or replace function app.signal_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid; b uuid;
begin
  select profile_a, profile_b into a, b from public.matches where id = coalesce(new.match_id, old.match_id);
  perform app.signal(a, 'msg', jsonb_build_object('conv', coalesce(new.match_id, old.match_id)));
  perform app.signal(b, 'msg', jsonb_build_object('conv', coalesce(new.match_id, old.match_id)));
  return null;
end $$;
create trigger messages_signal after insert or update on public.messages
  for each row execute function app.signal_message();

create or replace function app.signal_group_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select user_id from public.group_members where group_id = coalesce(new.group_id, old.group_id) loop
    perform app.signal(r.user_id, 'gmsg', jsonb_build_object('group', coalesce(new.group_id, old.group_id)));
  end loop;
  return null;
end $$;
create trigger group_messages_signal after insert or update on public.group_messages
  for each row execute function app.signal_group_message();

create or replace function app.signal_reaction() returns trigger
language plpgsql security definer set search_path = public as $$
declare mid uuid; a uuid; b uuid;
begin
  select match_id into mid from public.messages where id = coalesce(new.message_id, old.message_id);
  select profile_a, profile_b into a, b from public.matches where id = mid;
  perform app.signal(a, 'msg', jsonb_build_object('conv', mid));
  perform app.signal(b, 'msg', jsonb_build_object('conv', mid));
  return null;
end $$;
create trigger message_reactions_signal after insert or delete on public.message_reactions
  for each row execute function app.signal_reaction();

create or replace function app.signal_notification() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform app.signal(new.user_id, 'notif', jsonb_build_object('type', new.type));
  return null;
end $$;
create trigger notifications_signal after insert on public.notifications
  for each row execute function app.signal_notification();

create or replace function app.signal_match() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform app.signal(new.profile_a, 'match', jsonb_build_object('conv', new.id));
  perform app.signal(new.profile_b, 'match', jsonb_build_object('conv', new.id));
  return null;
end $$;
create trigger matches_signal after insert on public.matches
  for each row execute function app.signal_match();
