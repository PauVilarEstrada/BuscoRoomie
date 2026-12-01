-- ============================================================
-- BuscoRoomie · Migración v12 (Insignias, antifraude, verificación DNI)
-- Ejecutar DESPUÉS de schema.sql … schema_v11.sql.
--
-- · Datos denormalizados para las insignias (found_roomie, likes_received)
-- · Hash perceptual de fotos (detección de duplicados/fraude en nuestra BD)
-- · Verificación de identidad (DNI): solicitud + aprobación de admin
-- · Gustos musicales (Spotify) opcionales
-- ============================================================

-- ---------- DENORMALIZADO PARA INSIGNIAS ----------
alter table public.profiles add column if not exists found_roomie boolean not null default false; -- ya hizo match
alter table public.profiles add column if not exists likes_received int not null default 0;         -- popularidad
alter table public.profiles add column if not exists spotify_artists text[] not null default '{}';   -- top artistas

-- "Ya encontró roomie" al crearse el primer match
create or replace function public.mark_found_roomie()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set found_roomie = true where id in (new.profile_a, new.profile_b);
  return new;
end $$;
drop trigger if exists matches_found_roomie on public.matches;
create trigger matches_found_roomie after insert on public.matches
  for each row execute function public.mark_found_roomie();

-- Contador de likes recibidos (popularidad)
create or replace function public.bump_likes_received()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.liked and (tg_op = 'INSERT' or not old.liked) then
    update public.profiles set likes_received = likes_received + 1 where id = new.swiped_id;
  end if;
  return new;
end $$;
drop trigger if exists swipes_likes_received on public.swipes;
create trigger swipes_likes_received after insert or update on public.swipes
  for each row execute function public.bump_likes_received();

-- ---------- HASH PERCEPTUAL DE FOTOS (antifraude) ----------
alter table public.photos add column if not exists ahash text;
create index if not exists photos_ahash_idx on public.photos (ahash);

-- ¿Esta foto (por su hash) ya existe en OTRO perfil? (posible foto robada/repost)
create or replace function public.photo_is_duplicate(p_hash text)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.photos
    where ahash = p_hash and profile_id <> auth.uid()
  );
$$;

-- Para moderación: fotos repetidas en varias cuentas
create or replace function public.admin_duplicate_photos()
returns json language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x)), '[]'::json) from (
      select ahash, count(distinct profile_id) as accounts, array_agg(distinct profile_id) as profiles
      from public.photos where ahash is not null
      group by ahash having count(distinct profile_id) > 1
      order by count(distinct profile_id) desc limit 100
    ) x
  );
end $$;

-- ---------- VERIFICACIÓN DE IDENTIDAD (DNI) ----------
do $$ begin
  create type public.id_status_t as enum ('none', 'pending', 'verified', 'rejected');
exception when duplicate_object then null; end $$;
alter table public.profiles add column if not exists id_status public.id_status_t not null default 'none';
alter table public.profiles add column if not exists id_doc_path text;

-- El usuario sube su documento (al bucket privado 'documents') y queda pendiente
create or replace function public.request_id_verification(p_doc text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set id_doc_path = p_doc, id_status = 'pending' where id = auth.uid();
end $$;

-- El admin aprueba/rechaza (aprobar marca id_verified = insignia nivel 3)
create or replace function public.admin_review_id(p_user uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.profiles
    set id_status = case when p_approve then 'verified' else 'rejected' end,
        id_verified = p_approve
    where id = p_user;
end $$;

create or replace function public.admin_pending_ids()
returns json language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(json_build_object('id', id, 'name', name, 'doc', id_doc_path)), '[]'::json)
    from public.profiles where id_status = 'pending'
  );
end $$;
-- Nota: para que el admin vea el documento, genera una signed URL con la
-- service role key desde el panel, o usa el dashboard de Storage.
