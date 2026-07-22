-- =====================================================================
-- BuscoRoomie · schema_v23.sql
-- Panel de administración:
--   1) Buscador de usuarios que funciona bien de verdad:
--      · insensible a mayúsculas Y a acentos (José = jose)
--      · por palabras: "juan perez" encuentra nombre "Juan" + apellido "Pérez"
--      · busca en nombre, apellidos, correo, teléfono y ubicación
--   2) Los administradores son SOLO admins: no tienen perfil de roomie.
--      Al conceder el acceso de admin se retira su rol y sus datos de rol,
--      de modo que dejan de aparecer en RoomMatch, el feed y el mapa
--      (esas listas filtran por rol, y un admin queda con role = null).
--
-- Requiere haber ejecutado schema_v14.sql y schema_v22.sql.
-- =====================================================================

-- unaccent para búsquedas sin importar los acentos. En Supabase las
-- extensiones viven en el esquema "extensions".
create extension if not exists unaccent with schema extensions;

-- ---------- 1) Buscador de usuarios mejorado ----------
create or replace function public.admin_search_users(q text default null)
returns table (
  id uuid, name text, last_name text, email text, phone text,
  plan text, role text, location text, created_at timestamptz,
  last_active_at timestamptz, is_banned boolean, is_admin boolean,
  rating_avg numeric, rating_count int, likes_received int
)
language plpgsql security definer set search_path = public, extensions
as $$
declare
  needle text := extensions.unaccent(lower(trim(coalesce(q, ''))));
begin
  perform public.assert_admin();
  return query
    select p.id, p.name, p.last_name, u.email, p.phone,
           coalesce(p.plan::text, 'free'), p.role::text, p.location, p.created_at,
           p.last_active_at, p.is_banned, p.is_admin,
           p.rating_avg, p.rating_count, p.likes_received
      from public.profiles p
      join auth.users u on u.id = p.id
     where needle = ''
        -- Cada palabra de la búsqueda debe aparecer en algún dato del usuario.
        or not exists (
             select 1
               from unnest(string_to_array(needle, ' ')) as tok
              where tok <> ''
                and extensions.unaccent(lower(
                      coalesce(p.name, '')      || ' ' || coalesce(p.last_name, '') || ' ' ||
                      coalesce(u.email, '')     || ' ' || coalesce(p.phone, '')     || ' ' ||
                      coalesce(p.location, '')
                    )) not like '%' || tok || '%'
           )
     -- Admins primero, luego los más recientes.
     order by p.is_admin desc, p.created_at desc
     limit 200;
end;
$$;

-- ---------- 2) Admin = solo admin (sin perfil de roomie) ----------
-- Retira el rol y borra los datos de rol de un usuario, de forma que
-- desaparece de todas las listas de la app (deck, feed, mapa) y queda
-- únicamente como cuenta de administración.
create or replace function public.admin_strip_roomie_profile(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.assert_admin();
  update public.profiles
     set role       = null,
         is_premium = false
   where id = p_user;
  delete from public.seeker_profiles   where profile_id = p_user;
  delete from public.provider_profiles where profile_id = p_user;
  delete from public.group_profiles    where profile_id = p_user;
end;
$$;

-- Al conceder admin, el usuario pasa a ser solo admin (se retira su perfil de
-- roomie). Al retirar el admin, no se toca nada más (podrá rehacer onboarding).
create or replace function public.admin_set_admin(p_email text, p_grant boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  perform public.assert_root_admin();
  select id into uid from auth.users where lower(email) = lower(p_email);
  if uid is null then return false; end if;
  if (select is_root_admin from public.profiles where id = uid) and not p_grant then
    raise exception 'No puedes quitar el acceso al administrador principal';
  end if;
  update public.profiles set is_admin = p_grant where id = uid;
  if p_grant then
    perform public.admin_strip_roomie_profile(uid);
  end if;
  return true;
end;
$$;

grant execute on function public.admin_search_users(text)         to authenticated;
grant execute on function public.admin_strip_roomie_profile(uuid) to authenticated;
grant execute on function public.admin_set_admin(text, boolean)   to authenticated;
