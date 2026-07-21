-- =====================================================================
-- BuscoRoomie · schema_v22.sql
-- Gestión de usuarios desde el panel de administración:
--   · buscar perfiles por nombre, apellidos, correo o teléfono
--   · cambiar el plan de un usuario (free / lite / plus / pro)
--   · estadísticas por usuario para las gráficas
-- =====================================================================

-- ---------- Buscador de usuarios ----------
create or replace function public.admin_search_users(q text default null)
returns table (
  id uuid, name text, last_name text, email text, phone text,
  plan text, role text, location text, created_at timestamptz,
  last_active_at timestamptz, is_banned boolean, is_admin boolean,
  rating_avg numeric, rating_count int, likes_received int
)
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  return query
    select p.id, p.name, p.last_name, u.email, p.phone,
           coalesce(p.plan::text,'free'), p.role::text, p.location, p.created_at,
           p.last_active_at, p.is_banned, p.is_admin,
           p.rating_avg, p.rating_count, p.likes_received
      from public.profiles p
      join auth.users u on u.id = p.id
     where q is null or q = ''
        or p.name                    ilike '%' || q || '%'
        or coalesce(p.last_name,'')  ilike '%' || q || '%'
        or coalesce(u.email,'')      ilike '%' || q || '%'
        or coalesce(p.phone,'')      ilike '%' || q || '%'
     order by p.created_at desc
     limit 100;
end;
$$;

-- ---------- Cambiar el plan de un usuario ----------
create or replace function public.admin_set_plan(p_user uuid, p_plan text)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  perform public.assert_admin();
  if p_plan not in ('free','lite','plus','pro') then
    raise exception 'plan no válido: %', p_plan;
  end if;
  update public.profiles
     set plan        = p_plan::public.plan_tier,
         is_premium   = (p_plan <> 'free'),
         plan_period  = case when p_plan = 'free' then null
                             else coalesce(plan_period, 'monthly') end
   where id = p_user;
end;
$$;

-- ---------- Estadísticas de un usuario (para sus gráficas) ----------
create or replace function public.admin_user_stats(p_user uuid)
returns json
language plpgsql security definer set search_path = public stable
as $$
declare
  v_likes_given int; v_supers int; v_matches int; v_msgs int;
  v_visits int; v_photos int; v_reviews int;
begin
  perform public.assert_admin();
  select count(*) into v_likes_given from public.swipes where swiper_id = p_user and liked;
  select count(*) into v_supers      from public.swipes where swiper_id = p_user and is_super;
  select count(*) into v_matches     from public.matches where p_user in (profile_a, profile_b);
  select count(*) into v_msgs        from public.messages where sender_id = p_user;
  select count(distinct viewer_id) into v_visits from public.profile_views where viewed_id = p_user;
  select count(*) into v_photos      from public.photos where profile_id = p_user;
  select count(*) into v_reviews     from public.reviews where reviewed_id = p_user;
  return json_build_object(
    'likes_given', v_likes_given,
    'super_likes', v_supers,
    'matches', v_matches,
    'messages', v_msgs,
    'profile_visits', v_visits,
    'photos', v_photos,
    'reviews', v_reviews
  );
end;
$$;

grant execute on function public.admin_search_users(text)   to authenticated;
grant execute on function public.admin_set_plan(uuid, text) to authenticated;
grant execute on function public.admin_user_stats(uuid)     to authenticated;
