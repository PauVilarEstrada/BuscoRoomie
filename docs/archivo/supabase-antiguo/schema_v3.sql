-- ============================================================
-- BuscoRoomie · Migración v3 (pulido y lógica avanzada)
-- Ejecutar DESPUÉS de schema.sql y schema_v2.sql.
-- Añade: foto de perfil (avatar), actividad real de usuarios,
-- mensajes leídos/no leídos, límites anti-spam, baneos y
-- borrado completo de cuenta.
-- ============================================================

-- ---------- FOTO DE PERFIL (AVATAR) ----------
alter table public.photos add column if not exists is_avatar boolean not null default false;

-- Solo puede haber UN avatar por perfil (índice único parcial)
create unique index if not exists photos_one_avatar_idx
  on public.photos (profile_id) where is_avatar;

-- Límite de fotos aplicado en BD (no solo en cliente): 5 personales / 10 del piso
create or replace function public.enforce_photo_limits()
returns trigger language plpgsql as $$
declare
  n int;
  max_n int := case when new.kind = 'person' then 5 else 10 end;
begin
  select count(*) into n from public.photos
    where profile_id = new.profile_id and kind = new.kind;
  if n >= max_n then
    raise exception 'Limite de fotos alcanzado (% de tipo %)', max_n, new.kind;
  end if;
  return new;
end $$;

drop trigger if exists photos_limit on public.photos;
create trigger photos_limit before insert on public.photos
  for each row execute function public.enforce_photo_limits();

-- Si se sube la primera foto personal, se convierte en avatar automáticamente
create or replace function public.auto_first_avatar()
returns trigger language plpgsql as $$
begin
  if new.kind = 'person' and not exists (
    select 1 from public.photos
    where profile_id = new.profile_id and kind = 'person' and is_avatar
  ) then
    new.is_avatar = true;
  end if;
  return new;
end $$;

drop trigger if exists photos_auto_avatar on public.photos;
create trigger photos_auto_avatar before insert on public.photos
  for each row execute function public.auto_first_avatar();

-- ---------- ACTIVIDAD Y BANEOS ----------
alter table public.profiles add column if not exists last_active_at timestamptz not null default now();
alter table public.profiles add column if not exists is_banned boolean not null default false;

-- La actividad se refresca sola cuando el usuario swipea o escribe:
-- alimenta el factor "frescura" del algoritmo de RoomMatch.
create or replace function public.touch_last_active()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set last_active_at = now() where id = auth.uid();
  return new;
end $$;

drop trigger if exists swipes_touch_active on public.swipes;
create trigger swipes_touch_active after insert on public.swipes
  for each row execute function public.touch_last_active();

drop trigger if exists messages_touch_active on public.messages;
create trigger messages_touch_active after insert on public.messages
  for each row execute function public.touch_last_active();

-- Los usuarios baneados desaparecen de la app para el resto.
-- Para banear (con la service role key, usando las estadísticas de `blocks`):
--   update profiles set is_banned = true where id = '...';
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select to authenticated using (id = auth.uid() or not is_banned);

-- ---------- MENSAJES LEÍDOS / NO LEÍDOS ----------
alter table public.messages add column if not exists read boolean not null default false;

-- Marcar conversación como leída (security definer: los usuarios no tienen
-- policy de UPDATE sobre messages, así nadie puede editar contenido ajeno)
create or replace function public.mark_conversation_read(m_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from public.matches m
    where m.id = m_id and auth.uid() in (m.profile_a, m.profile_b)
  ) then
    raise exception 'No autorizado';
  end if;
  update public.messages
    set read = true
    where match_id = m_id and sender_id <> auth.uid() and not read;
end $$;

-- Nº de mensajes sin leer por conversación (para badges en la bandeja)
create or replace function public.get_unread_counts()
returns table (match_id uuid, unread bigint)
language sql security definer set search_path = public as $$
  select msg.match_id, count(*)::bigint
  from public.messages msg
  join public.matches m on m.id = msg.match_id
  where auth.uid() in (m.profile_a, m.profile_b)
    and msg.sender_id <> auth.uid()
    and not msg.read
  group by msg.match_id;
$$;

-- ---------- LÍMITES ANTI-SPAM ----------
-- Máximo 100 swipes por día (como el límite de likes de Tinder gratis).
-- Frena bots y da pie a un futuro plan premium "swipes ilimitados".
create or replace function public.enforce_swipe_limit()
returns trigger language plpgsql as $$
begin
  if (
    select count(*) from public.swipes
    where swiper_id = new.swiper_id and created_at > now() - interval '1 day'
  ) >= 100 then
    raise exception 'Has alcanzado el limite diario de swipes';
  end if;
  return new;
end $$;

drop trigger if exists swipes_daily_limit on public.swipes;
create trigger swipes_daily_limit before insert on public.swipes
  for each row execute function public.enforce_swipe_limit();

-- ---------- REALTIME PARA MATCHES ----------
-- Permite notificar el "¡Es un match!" al otro usuario al instante.
alter publication supabase_realtime add table public.matches;

-- ---------- BORRADO COMPLETO DE CUENTA (RGPD) ----------
-- Elimina el usuario de auth; todo lo demás cae en cascada por las FK.
-- Las fotos del Storage deben borrarse desde el cliente antes de llamar aquí.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
begin
  delete from auth.users where id = auth.uid();
end $$;
