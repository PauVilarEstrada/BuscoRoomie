-- =====================================================================
-- BuscoRoomie · schema_v16.sql
-- Varias habitaciones por piso + disponibilidad del anuncio
--
--   1. provider_profiles.available  → interruptor general del anuncio
--        (false = "ya encontré roomie" / anuncio oculto de las búsquedas)
--   2. rooms  → una fila por habitación del piso, con su precio, descripción
--        y estado (disponible / alquilada). Opcional: si el piso tiene una
--        sola habitación, no hace falta crear filas aquí.
--   3. RPCs para gestionarlas y para marcar "he encontrado roomie".
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Interruptor de disponibilidad del anuncio
-- ---------------------------------------------------------------------
alter table public.provider_profiles
  add column if not exists available boolean not null default true;

-- ---------------------------------------------------------------------
-- 2. Habitaciones del piso
-- ---------------------------------------------------------------------
do $$ begin
  create type public.room_status as enum ('disponible', 'alquilada');
exception when duplicate_object then null; end $$;

create table if not exists public.rooms (
  id           uuid primary key default gen_random_uuid(),
  provider_id  uuid not null references public.profiles(id) on delete cascade,
  name         text not null,                       -- "Habitación exterior", "Habitación grande"…
  price        int  not null check (price > 0),
  description  text not null default '',
  status       public.room_status not null default 'disponible',
  position     smallint not null default 0,
  created_at   timestamptz not null default now()
);

create index if not exists rooms_provider_idx on public.rooms (provider_id, position);

alter table public.rooms enable row level security;

-- Todos los usuarios autenticados ven las habitaciones (para los anuncios);
-- solo el dueño del piso las crea/edita/borra.
drop policy if exists rooms_select on public.rooms;
create policy rooms_select on public.rooms
  for select to authenticated using (true);

drop policy if exists rooms_write on public.rooms;
create policy rooms_write on public.rooms
  for all to authenticated
  using (provider_id = auth.uid())
  with check (provider_id = auth.uid());

-- ---------------------------------------------------------------------
-- 3. RPCs de gestión
-- ---------------------------------------------------------------------

-- Cambiar el estado de una habitación (disponible/alquilada).
create or replace function public.set_room_status(p_room uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.rooms
     set status = p_status::public.room_status
   where id = p_room and provider_id = auth.uid();
end;
$$;

-- Activar/ocultar el anuncio entero ("he encontrado roomie" = false).
create or replace function public.set_listing_available(p_available boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.provider_profiles
     set available = p_available
   where profile_id = auth.uid();
end;
$$;

/*
 * "He encontrado roomie": marca una habitación como alquilada. Si tras ello NO
 * queda ninguna habitación disponible (o el piso no tenía habitaciones sueltas
 * y por tanto era de una sola plaza), oculta el anuncio automáticamente.
 * Si aún quedan habitaciones libres, el anuncio sigue publicado.
 */
create or replace function public.found_roomie(p_room uuid default null)
returns boolean            -- devuelve true si el anuncio queda oculto
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_free  int;
  v_total int;
begin
  select count(*) into v_total from public.rooms where provider_id = v_uid;

  if p_room is not null then
    update public.rooms set status = 'alquilada'
     where id = p_room and provider_id = v_uid;
  end if;

  select count(*) into v_free
    from public.rooms
   where provider_id = v_uid and status = 'disponible';

  -- Sin habitaciones sueltas (piso de una plaza) o ya no queda ninguna libre
  if v_total = 0 or v_free = 0 then
    update public.provider_profiles set available = false where profile_id = v_uid;
    return true;
  end if;
  return false;
end;
$$;

grant execute on function public.set_room_status(uuid, text)      to authenticated;
grant execute on function public.set_listing_available(boolean)   to authenticated;
grant execute on function public.found_roomie(uuid)               to authenticated;

alter publication supabase_realtime add table public.rooms;

-- ---------------------------------------------------------------------
-- Nota: los anuncios con available = false dejan de mostrarse en búsquedas.
-- El filtro se aplica en el cliente (matchService) y en el mapa.
-- ---------------------------------------------------------------------
