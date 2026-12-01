-- ============================================================================
-- 0001 · Esquema base consolidado
-- Generado a partir de los 24 scripts históricos (schema.sql … schema_v23.sql)
-- y adaptado a autenticación propia: auth.uid() → app.uid(),
-- auth.users → app.users, rol "authenticated" → app_user.
-- ============================================================================

create schema if not exists app;
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists citext with schema extensions;

do $$ begin
  if not exists (select from pg_roles where rolname = 'app_user') then
    create role app_user nologin;
  end if;
end $$;
-- El rol con el que conecta la API debe poder hacer SET ROLE app_user.
do $$ begin execute format('grant app_user to %I', current_user); exception when others then null; end $$;

-- Usuario actual de la petición: lo fija la API con set_config('app.user_id', …, true)
create or replace function app.uid() returns uuid
language sql stable as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create table app.users (
  id                  uuid primary key default gen_random_uuid(),
  email               extensions.citext not null unique,
  password_hash       text not null,
  email_confirmed_at  timestamptz,
  must_change_password boolean not null default false,
  mfa_secret          text,
  mfa_enabled_at      timestamptz,
  signal_key          text not null default encode(extensions.gen_random_bytes(18), 'hex'),
  failed_logins       integer not null default 0,
  locked_until        timestamptz,
  last_sign_in_at     timestamptz,
  password_changed_at timestamptz not null default now(),
  created_at          timestamptz not null default now()
);

--
-- PostgreSQL database dump
--


-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', 'public, extensions', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--


--
-- Name: application_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.application_status AS ENUM (
    'pending',
    'accepted',
    'rejected'
);


--
-- Name: block_reason; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.block_reason AS ENUM (
    'spam',
    'acoso',
    'contenido_inapropiado',
    'perfil_falso',
    'estafa',
    'otro'
);


--
-- Name: gender_pref_t; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.gender_pref_t AS ENUM (
    'hombres',
    'mujeres',
    'indiferente'
);


--
-- Name: gender_t; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.gender_t AS ENUM (
    'hombre',
    'mujer',
    'transgenero',
    'no_binario',
    'genero_fluido',
    'agenero',
    'prefiero_no_decirlo',
    'otro'
);


--
-- Name: group_status_t; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.group_status_t AS ENUM (
    'pisos_fichados',
    'desde_cero'
);


--
-- Name: id_status_t; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.id_status_t AS ENUM (
    'none',
    'pending',
    'verified',
    'rejected'
);


--
-- Name: notification_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.notification_type AS ENUM (
    'like_received',
    'new_match',
    'new_message',
    'direct_request',
    'search_alert',
    'review_received',
    'application_update',
    'plan_activated'
);


--
-- Name: occupation_t; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.occupation_t AS ENUM (
    'estudiante',
    'trabajo_presencial',
    'teletrabajo',
    'buscando_empleo'
);


--
-- Name: plan_tier; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.plan_tier AS ENUM (
    'free',
    'plus',
    'pro',
    'lite'
);


--
-- Name: room_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.room_status AS ENUM (
    'disponible',
    'alquilada'
);


--
-- Name: stay_length_t; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.stay_length_t AS ENUM (
    'menos_3m',
    'de_3_a_6m',
    'de_6_a_12m',
    'larga'
);


--
-- Name: support_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.support_status AS ENUM (
    'open',
    'in_review',
    'answered',
    'closed'
);


--
-- Name: ticket_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.ticket_status AS ENUM (
    'open',
    'in_review',
    'resolved',
    'dismissed'
);


--
-- Name: user_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.user_role AS ENUM (
    'room_seeker',
    'room_provider',
    'group_seeker'
);


--
-- Name: visit_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.visit_status AS ENUM (
    'pending',
    'accepted',
    'declined'
);


--
-- Name: accept_couple(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.accept_couple(p_token text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare inviter uuid; exp timestamptz; cid uuid; a uuid; b uuid;
  inviter_name text; me_name text;
begin
  select created_by, expires_at into inviter, exp from public.couple_invites where token = p_token;
  if inviter is null then raise exception 'Invitación no válida'; end if;
  if exp < now() then raise exception 'La invitación ha caducado'; end if;
  if inviter = app.uid() then raise exception 'No puedes emparejarte contigo'; end if;
  a := least(inviter, app.uid());
  b := greatest(inviter, app.uid());
  insert into public.couples (a_id, b_id) values (a, b) returning id into cid;
  delete from public.couple_invites where token = p_token;

  select name into inviter_name from public.profiles where id = inviter;
  select name into me_name from public.profiles where id = app.uid();
  update public.profiles set partner_id = inviter, partner_name = inviter_name where id = app.uid();
  update public.profiles set partner_id = app.uid(), partner_name = me_name where id = inviter;
  return cid;
end $$;


--
-- Name: activate_boost(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.activate_boost() RETURNS timestamp with time zone
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare last_use timestamptz;
begin
  if public.effective_plan(app.uid()) = 'free' then
    raise exception 'boost solo para planes de pago';
  end if;
  select boost_used_at into last_use from public.profiles where id = app.uid();
  if last_use is not null and last_use >= public.daily_window_start() then
    raise exception 'ya has usado el boost de hoy';
  end if;
  update public.profiles
    set boost_until = now() + interval '30 minutes', boost_used_at = now()
    where id = app.uid();
  return now() + interval '30 minutes';
end $$;


--
-- Name: admin_ban_identity(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_ban_identity(p_user uuid, p_reason text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare em text; pr record;
begin
  perform public.assert_admin();
  select * into pr from public.profiles where id = p_user;
  select email into em from app.users where id = p_user;
  insert into public.banned_identities (user_id, email, phone, doc_hash, full_name, reason, banned_by)
  values (p_user, em, pr.phone, pr.id_doc_path,
          trim(coalesce(pr.name, '') || ' ' || coalesce(pr.last_name, '')), p_reason, app.uid());
  update public.profiles set is_banned = true where id = p_user;
end $$;


--
-- Name: admin_block_details(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_block_details(target uuid) RETURNS TABLE(reason text, details text, created_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return query
    select b.reason::text, b.details, b.created_at
    from public.blocks b where b.blocked_id = target
    order by b.created_at desc;
end $$;


--
-- Name: admin_block_stats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_block_stats() RETURNS TABLE(blocked_id uuid, name text, reports bigint, reasons text[], banned boolean, last_report timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return query
    select b.blocked_id, p.name, count(*)::bigint,
           array_agg(distinct b.reason::text), p.is_banned, max(b.created_at)
    from public.blocks b
    join public.profiles p on p.id = b.blocked_id
    group by b.blocked_id, p.name, p.is_banned
    order by count(*) desc, max(b.created_at) desc
    limit 100;
end $$;


--
-- Name: admin_distribution(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_distribution() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return json_build_object(
    'plans', (select coalesce(json_agg(json_build_object('key', plan, 'value', c)), '[]'::json)
              from (select plan::text as plan, count(*) as c from public.profiles group by plan) a),
    'roles', (select coalesce(json_agg(json_build_object('key', coalesce(role::text, 'sin rol'), 'value', c)), '[]'::json)
              from (select role, count(*) as c from public.profiles group by role) b),
    'verification', (select coalesce(json_agg(json_build_object('key', k, 'value', c)), '[]'::json)
              from (select case when id_verified then 'DNI' when phone_verified then 'Teléfono' else 'Email' end as k,
                           count(*) as c from public.profiles group by 1) v)
  );
end $$;


--
-- Name: admin_duplicate_photos(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_duplicate_photos() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_events(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_events(p_days integer DEFAULT 30) RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x) order by x.total desc), '[]'::json) from (
      select type, coalesce(target, '-') as target, count(*) as total
      from public.app_events
      where created_at > now() - (p_days || ' days')::interval
      group by 1, 2 limit 50
    ) x
  );
end $$;


--
-- Name: admin_faq_gaps(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_faq_gaps() RETURNS TABLE(question text, lang text, times bigint, last_seen timestamp with time zone)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select lower(trim(question)) as question, lang, count(*) as times, max(created_at) as last_seen
    from faq_misses
   where exists (select 1 from profiles a where a.id = app.uid() and a.is_admin)
     and created_at > now() - interval '90 days'
   group by 1, 2
   order by times desc, last_seen desc
   limit 100;
$$;


--
-- Name: admin_geo(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_geo(p_days integer DEFAULT 30) RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x) order by x.sessions desc), '[]'::json) from (
      select coalesce(city, 'Desconocida') as city, coalesce(country, '') as country,
             avg(lat) as lat, avg(lng) as lng, count(*) as sessions,
             count(distinct user_id) as users
      from public.login_events
      where created_at > now() - (p_days || ' days')::interval
      group by 1, 2 limit 100
    ) x
  );
end $$;


--
-- Name: admin_id_doc_path(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_id_doc_path(p_user uuid) RETURNS text
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return (select id_doc_path from public.profiles where id = p_user);
end $$;


--
-- Name: admin_list_admins(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_list_admins() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(json_build_object(
      'id', p.id, 'name', p.name, 'email', u.email,
      'is_root', p.is_root_admin, 'since', p.created_at)), '[]'::json)
    from public.profiles p join app.users u on u.id = p.id
    where p.is_admin
  );
end $$;


--
-- Name: admin_overview(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_overview() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return json_build_object(
    'users_total',     (select count(*) from public.profiles),
    'seekers',         (select count(*) from public.profiles where role = 'room_seeker'),
    'providers',       (select count(*) from public.profiles where role = 'room_provider'),
    'groups',          (select count(*) from public.profiles where role = 'group_seeker'),
    'banned',          (select count(*) from public.profiles where is_banned),
    'premium',         (select count(*) from public.profiles where plan <> 'free'),
    'verified_phone',  (select count(*) from public.profiles where phone_verified),
    'verified_id',     (select count(*) from public.profiles where id_verified),
    'pending_ids',     (select count(*) from public.profiles where id_status = 'pending'),
    'active_24h',      (select count(*) from public.profiles where last_active_at > now() - interval '1 day'),
    'active_7d',       (select count(*) from public.profiles where last_active_at > now() - interval '7 days'),
    'swipes_today',    (select count(*) from public.swipes where created_at > now() - interval '1 day'),
    'swipes_feed',     (select count(*) from public.swipes where origin = 'feed'),
    'swipes_match',    (select count(*) from public.swipes where origin = 'match'),
    'matches_total',   (select count(*) from public.matches),
    'messages_today',  (select count(*) from public.messages where created_at > now() - interval '1 day'),
    'blocks_total',    (select count(*) from public.blocks),
    'open_tickets',    (select count(*) from public.reports where status = 'open'),
    'listings',        (select count(*) from public.provider_profiles),
    'listing_views',   (select coalesce(sum(views), 0) from public.provider_profiles),
    'groups_total',    (select count(*) from public.group_chats),
    'reviews_total',   (select count(*) from public.reviews),
    'sessions_7d',     (select count(*) from public.login_events where created_at > now() - interval '7 days')
  );
end $$;


--
-- Name: admin_pending_ids(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_pending_ids() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(json_build_object('id', id, 'name', name, 'doc', id_doc_path)), '[]'::json)
    from public.profiles where id_status = 'pending'
  );
end $$;


--
-- Name: admin_revenue(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_revenue() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  lite_m int; lite_a int; plus_m int; plus_a int; pro_m int; pro_a int;
begin
  perform public.assert_admin();
  select count(*) into lite_m from public.profiles where plan = 'lite' and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into lite_a from public.profiles where plan = 'lite' and plan_period = 'annual';
  select count(*) into plus_m from public.profiles where plan = 'plus' and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into plus_a from public.profiles where plan = 'plus' and plan_period = 'annual';
  select count(*) into pro_m  from public.profiles where plan = 'pro'  and coalesce(plan_period,'monthly') = 'monthly';
  select count(*) into pro_a  from public.profiles where plan = 'pro'  and plan_period = 'annual';
  return json_build_object(
    'lite_monthly', lite_m, 'lite_annual', lite_a,
    'plus_monthly', plus_m, 'plus_annual', plus_a,
    'pro_monthly', pro_m,  'pro_annual', pro_a,
    'mrr', round((lite_m * 0.99 + plus_m * 2.99 + pro_m * 4.99
               + lite_a * (9.99/12) + plus_a * (29.99/12) + pro_a * (49.99/12))::numeric, 2),
    'arr', round((lite_m * 0.99 * 12 + plus_m * 2.99 * 12 + pro_m * 4.99 * 12
               + lite_a * 9.99 + plus_a * 29.99 + pro_a * 49.99)::numeric, 2),
    'paying_users', lite_m + lite_a + plus_m + plus_a + pro_m + pro_a
  );
end $$;


--
-- Name: admin_review_id(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_review_id(p_user uuid, p_approve boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  update public.profiles
    set id_status = case when p_approve then 'verified' else 'rejected' end,
        id_verified = p_approve
    where id = p_user;
end $$;


--
-- Name: admin_search_users(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_search_users(q text DEFAULT NULL::text) RETURNS TABLE(id uuid, name text, last_name text, email text, phone text, plan text, role text, location text, created_at timestamp with time zone, last_active_at timestamp with time zone, is_banned boolean, is_admin boolean, rating_avg numeric, rating_count integer, likes_received integer)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'extensions'
    AS $$
declare
  needle text := extensions.unaccent(lower(trim(coalesce(q, ''))));
begin
  perform public.assert_admin();
  return query
    select p.id, p.name, p.last_name, u.email::text, p.phone,
           coalesce(p.plan::text, 'free'), p.role::text, p.location, p.created_at,
           p.last_active_at, p.is_banned, p.is_admin,
           p.rating_avg, p.rating_count, p.likes_received
      from public.profiles p
      join app.users u on u.id = p.id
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


--
-- Name: admin_set_admin(text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_admin(p_email text, p_grant boolean) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare uid uuid;
begin
  perform public.assert_root_admin();
  select id into uid from app.users where lower(email) = lower(p_email);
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


--
-- Name: admin_set_ban(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_ban(target uuid, banned boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  update public.profiles set is_banned = banned where id = target;
end $$;


--
-- Name: admin_set_plan(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_plan(p_user uuid, p_plan text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_set_premium(uuid, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_premium(target uuid, premium boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  update public.profiles set is_premium = premium where id = target;
end $$;


--
-- Name: admin_set_support_ticket(uuid, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_support_ticket(p_id uuid, p_status text, p_notes text DEFAULT NULL::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from profiles a where a.id = app.uid() and a.is_admin) then
    raise exception 'solo administradores';
  end if;

  update support_tickets
     set status      = p_status::support_status,
         admin_notes = coalesce(p_notes, admin_notes),
         resolved_by = case when p_status in ('answered','closed') then app.uid() else resolved_by end,
         resolved_at = case when p_status in ('answered','closed') then now() else resolved_at end
   where id = p_id;
end;
$$;


--
-- Name: admin_set_ticket(uuid, public.ticket_status, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_set_ticket(p_report uuid, p_status public.ticket_status, p_notes text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  update public.reports
     set status = p_status, admin_notes = p_notes,
         resolved_by = case when p_status in ('resolved','dismissed') then app.uid() else resolved_by end,
         resolved_at = case when p_status in ('resolved','dismissed') then now() else resolved_at end
   where id = p_report;
end $$;


--
-- Name: admin_strip_roomie_profile(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_strip_roomie_profile(p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: admin_support_tickets(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_support_tickets(p_status text DEFAULT NULL::text) RETURNS TABLE(id uuid, user_id uuid, name text, email text, lang text, subject text, message text, bot_context text, status text, admin_notes text, created_at timestamp with time zone)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select t.id, t.user_id, p.name, t.email, t.lang,
         t.subject, t.message, t.bot_context,
         t.status::text, t.admin_notes, t.created_at
    from support_tickets t
    left join profiles p on p.id = t.user_id
   where exists (select 1 from profiles a where a.id = app.uid() and a.is_admin)
     and (p_status is null or t.status::text = p_status)
   order by t.created_at desc
   limit 300;
$$;


--
-- Name: admin_tickets(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_tickets(p_status text DEFAULT NULL::text) RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x) order by x.created_at desc), '[]'::json) from (
      select r.id, r.reason::text, r.details, r.status::text, r.admin_notes, r.created_at,
             r.reported_id, rp.name as reported_name, rp.last_name as reported_last_name,
             rp.phone as reported_phone, rp.is_banned, rp.id_doc_path,
             (select email::text from app.users u where u.id = r.reported_id) as reported_email,
             (select count(*) from public.reports r2 where r2.reported_id = r.reported_id) as total_reports,
             rr.name as reporter_name
      from public.reports r
      join public.profiles rp on rp.id = r.reported_id
      left join public.profiles rr on rr.id = r.reporter_id
      where p_status is null or r.status::text = p_status
      limit 200
    ) x
  );
end $$;


--
-- Name: admin_timeseries(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_timeseries(p_days integer DEFAULT 30) RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  perform public.assert_admin();
  return (
    select coalesce(json_agg(row_to_json(x) order by x.day), '[]'::json) from (
      select d::date as day,
        (select count(*) from public.profiles p where p.created_at::date = d::date) as signups,
        (select count(*) from public.matches m where m.created_at::date = d::date) as matches,
        (select count(*) from public.messages msg where msg.created_at::date = d::date) as messages,
        (select count(*) from public.swipes s where s.created_at::date = d::date and s.liked) as likes
      from generate_series(now()::date - (p_days - 1), now()::date, interval '1 day') d
    ) x
  );
end $$;


--
-- Name: admin_unban_identity(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_unban_identity(p_ban uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare uid uuid;
begin
  perform public.assert_admin();
  update public.banned_identities
     set active = false, unbanned_at = now()
   where id = p_ban returning user_id into uid;
  if uid is not null then
    update public.profiles set is_banned = false where id = uid;
  end if;
end $$;


--
-- Name: admin_user_stats(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_user_stats(p_user uuid) RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: ai_credits_left(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ai_credits_left(p_feature text, p_limit integer) RETURNS integer
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select greatest(0, p_limit - coalesce((
    select used from ai_usage
     where user_id = app.uid()
       and feature = p_feature
       and day = (now() at time zone 'Europe/Madrid')::date
  ), 0));
$$;


--
-- Name: apply_referral(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.apply_referral(p_code text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare ref uuid;
begin
  if exists (select 1 from public.profiles where id = app.uid() and referred_by is not null) then return; end if;
  select id into ref from public.profiles where referral_code = upper(p_code);
  if ref is null or ref = app.uid() then return; end if;
  update public.profiles set referred_by = ref,
    premium_until = greatest(coalesce(premium_until, now()), now()) + interval '7 days'
    where id = app.uid();
  update public.profiles set referrals_count = referrals_count + 1,
    premium_until = greatest(coalesce(premium_until, now()), now()) + interval '7 days'
    where id = ref;
end $$;


--
-- Name: assert_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assert_admin() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from public.profiles where id = app.uid() and is_admin) then
    raise exception 'Solo administradores';
  end if;
end $$;


--
-- Name: assert_root_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.assert_root_admin() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from public.profiles where id = app.uid() and is_root_admin) then
    raise exception 'Solo el administrador principal puede hacer esto';
  end if;
end $$;


--
-- Name: auto_first_avatar(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.auto_first_avatar() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if new.kind = 'person' and not exists (
    select 1 from public.photos
    where profile_id = new.profile_id and kind = 'person' and is_avatar
  ) then
    new.is_avatar = true;
  end if;
  return new;
end $$;


--
-- Name: block_banned_identity(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.block_banned_identity() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare em text;
begin
  select email into em from app.users where id = new.id;
  if exists (
    select 1 from public.banned_identities b
    where b.active and (
      (em is not null and lower(b.email) = lower(em))
      or (new.phone is not null and b.phone = new.phone)
    )
  ) then
    raise exception 'Esta identidad está bloqueada permanentemente en BuscoRoomie';
  end if;
  return new;
end $$;


--
-- Name: break_couple(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.break_couple() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare other uuid;
begin
  select case when a_id = app.uid() then b_id else a_id end into other
    from public.couples where app.uid() in (a_id, b_id);
  delete from public.couples where app.uid() in (a_id, b_id);
  update public.profiles set partner_id = null, partner_name = null where id = app.uid();
  if other is not null then
    update public.profiles set partner_id = null, partner_name = null where id = other;
  end if;
end $$;


--
-- Name: bump_likes_received(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bump_likes_received() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.liked and (tg_op = 'INSERT' or not old.liked) then
    update public.profiles set likes_received = likes_received + 1 where id = new.swiped_id;
  end if;
  return new;
end $$;


--
-- Name: can_review(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.can_review(target uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.matches m
    where (m.profile_a = app.uid() and m.profile_b = target)
       or (m.profile_b = app.uid() and m.profile_a = target)
  );
$$;


--
-- Name: clear_passport(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.clear_passport() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  update public.profiles set passport_city = null where id = app.uid();
$$;


--
-- Name: consume_ai_credit(text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.consume_ai_credit(p_feature text, p_limit integer) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid uuid := app.uid();
  v_day date := (now() at time zone 'Europe/Madrid')::date;
  v_used int;
begin
  if v_uid is null then
    return false;
  end if;

  insert into ai_usage (user_id, feature, day, used)
  values (v_uid, p_feature, v_day, 1)
  on conflict (user_id, feature, day)
  do update set used = ai_usage.used + 1
  returning used into v_used;

  if v_used > p_limit then
    -- Deshacemos el incremento para no inflar el contador indefinidamente
    update ai_usage set used = p_limit
     where user_id = v_uid and feature = p_feature and day = v_day;
    return false;
  end if;

  return true;
end;
$$;


--
-- Name: create_couple_invite(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_couple_invite() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare tok text;
begin
  if exists (select 1 from public.couples where app.uid() in (a_id, b_id)) then
    raise exception 'Ya estás en modo pareja';
  end if;
  tok := replace(replace(replace(encode(extensions.gen_random_bytes(9), 'base64'), '/', '_'), '+', '-'), '=', '');
  insert into public.couple_invites (token, created_by) values (tok, app.uid());
  return tok;
end $$;


--
-- Name: create_group(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_group(p_name text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare gid uuid;
begin
  insert into public.group_chats (name, owner_id) values (p_name, app.uid()) returning id into gid;
  insert into public.group_members (group_id, user_id) values (gid, app.uid());
  return gid;
end $$;


--
-- Name: create_group_invite(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.create_group_invite(p_group uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare tok text;
begin
  if not public.is_group_member(p_group) then
    raise exception 'Solo los miembros pueden invitar';
  end if;
  tok := encode(extensions.gen_random_bytes(9), 'base64');
  tok := replace(replace(replace(tok, '/', '_'), '+', '-'), '=', '');
  insert into public.group_invites (group_id, token, created_by) values (p_group, tok, app.uid());
  return tok;
end $$;


--
-- Name: daily_window_start(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.daily_window_start() RETURNS timestamp with time zone
    LANGUAGE sql STABLE
    AS $$
  select public.superlike_window_start();
$$;


--
-- Name: delete_my_account(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_my_account() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  delete from app.users where id = app.uid();
end $$;


--
-- Name: discover_groups(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.discover_groups() RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(json_agg(row_to_json(x) order by x.created_at desc), '[]'::json)
  from (
    select g.id, g.name, g.zone, g.budget_pp, g.created_at,
      (select count(*) from public.group_members m where m.group_id = g.id) as members,
      (select coalesce(json_agg(json_build_object('name', p.name,
         'photos', (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = p.id))), '[]'::json)
       from public.group_members m2 join public.profiles p on p.id = m2.user_id where m2.group_id = g.id) as member_previews
    from public.group_chats g
    where g.looking
      and not exists (select 1 from public.group_members me where me.group_id = g.id and me.user_id = app.uid())
    limit 60
  ) x;
$$;


--
-- Name: effective_plan(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.effective_plan(uid uuid) RETURNS public.plan_tier
    LANGUAGE sql STABLE
    AS $$
  select case
    when p.plan <> 'free' then p.plan
    when p.premium_until is not null and p.premium_until > now() then 'plus'::public.plan_tier
    else 'free'::public.plan_tier
  end
  from public.profiles p where p.id = uid;
$$;


--
-- Name: enforce_name_change_limit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_name_change_limit() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if new.name is distinct from old.name or new.last_name is distinct from old.last_name then
    if old.name_changed_at is not null and old.name_changed_at > now() - interval '14 days' then
      raise exception 'Solo puedes cambiar tu nombre una vez cada 14 dias';
    end if;
    new.name_changed_at = now();
  end if;
  return new;
end $$;


--
-- Name: enforce_photo_limits(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_photo_limits() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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


--
-- Name: enforce_superlike_limit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_superlike_limit() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
declare lim int;
begin
  if new.is_super then
    select supers into lim from public.plan_limits(public.effective_plan(new.swiper_id));
    if (select count(*) from public.swipes where swiper_id = new.swiper_id and is_super and created_at >= public.daily_window_start()) >= lim then
      raise exception 'limite diario de superlikes alcanzado';
    end if;
  end if;
  return new;
end $$;


--
-- Name: enforce_swipe_limit(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enforce_swipe_limit() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
declare lim int;
begin
  if new.liked and not new.is_super then
    select likes into lim from public.plan_limits(public.effective_plan(new.swiper_id));
    if (select count(*) from public.swipes where swiper_id = new.swiper_id and liked and not is_super and created_at >= public.daily_window_start()) >= lim then
      raise exception 'limite diario de likes alcanzado';
    end if;
  end if;
  return new;
end $$;


--
-- Name: found_roomie(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.found_roomie(p_room uuid DEFAULT NULL::uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  v_uid   uuid := app.uid();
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


--
-- Name: gen_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.gen_code() RETURNS text
    LANGUAGE plpgsql
    AS $$
declare
  digits text := '123456789';
  letters text := 'ABCDEFGHIJKLMNPQRSTUVWXYZ'; -- sin O (Ñ y Ç no están en A-Z)
  arr text[] := '{}';
  i int;
  res text;
begin
  for i in 1..5 loop
    arr := array_append(arr, substr(digits, 1 + floor(random() * length(digits))::int, 1));
  end loop;
  arr := array_append(arr, substr(letters, 1 + floor(random() * length(letters))::int, 1));
  select string_agg(c, '') into res from (select unnest(arr) c order by random()) s;
  return res;
end $$;


--
-- Name: get_boost_state(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_boost_state() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare p record;
begin
  select boost_until, boost_used_at into p from public.profiles where id = app.uid();
  return json_build_object(
    'paying', public.effective_plan(app.uid()) <> 'free',
    'active_until', p.boost_until,
    'used_today', (p.boost_used_at is not null and p.boost_used_at >= public.daily_window_start())
  );
end $$;


--
-- Name: get_hidden_profile_ids(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_hidden_profile_ids() RETURNS SETOF uuid
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select blocked_id from public.blocks where blocker_id = app.uid()
  union
  select blocker_id from public.blocks where blocked_id = app.uid();
$$;


--
-- Name: get_invite(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_invite(p_token text) RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare r record;
begin
  select g.id, g.name, i.expires_at,
         (select count(*) from public.group_members m where m.group_id = g.id) as members
  into r
  from public.group_invites i join public.group_chats g on g.id = i.group_id
  where i.token = p_token;
  if not found then return null; end if;
  return json_build_object('group_id', r.id, 'name', r.name,
                           'members', r.members, 'expired', r.expires_at < now());
end $$;


--
-- Name: get_passport(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_passport() RETURNS json
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare p record; paying boolean;
begin
  select * into p from public.profiles where id = app.uid();
  paying := public.effective_plan(app.uid()) <> 'free';
  -- Recarga mensual para usuarios de pago
  if paying and (p.passport_refilled_at is null or date_trunc('month', p.passport_refilled_at) < date_trunc('month', now())) then
    update public.profiles set passports_left = passports_left + 1, passport_refilled_at = now() where id = app.uid();
    select * into p from public.profiles where id = app.uid();
  end if;
  return json_build_object('left', p.passports_left, 'city', p.passport_city, 'paying', paying);
end $$;


--
-- Name: get_reviews(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_reviews(p_user uuid) RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(json_agg(json_build_object(
    'id', r.id, 'rating', r.rating, 'comment', r.comment, 'created_at', r.created_at,
    'reviewer_name', p.name,
    'reviewer_photos', (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = p.id)
  ) order by r.created_at desc), '[]'::json)
  from public.reviews r join public.profiles p on p.id = r.reviewer_id
  where r.reviewed_id = p_user;
$$;


--
-- Name: get_superlikes_remaining(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_superlikes_remaining() RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select case when exists (
    select 1 from public.swipes
    where swiper_id = app.uid()
      and is_super
      and created_at >= public.superlike_window_start()
  ) then 0 else 1 end;
$$;


--
-- Name: get_swipes_remaining(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_swipes_remaining() RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  used int;
begin
  if exists (select 1 from public.profiles where id = app.uid() and is_premium) then
    return -1;
  end if;
  select count(*) into used from public.swipes
    where swiper_id = app.uid() and created_at > now() - interval '1 day';
  return greatest(0, 100 - used);
end $$;


--
-- Name: get_unread_counts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_unread_counts() RETURNS TABLE(match_id uuid, unread bigint)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select msg.match_id, count(*)::bigint
  from public.messages msg
  join public.matches m on m.id = msg.match_id
  where app.uid() in (m.profile_a, m.profile_b)
    and msg.sender_id <> app.uid()
    and not msg.read
  group by msg.match_id;
$$;


--
-- Name: get_usage(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_usage() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  p public.plan_tier;
  lk int; ch int; su int; ads boolean;
  used_likes int; used_chats int; used_supers int;
  w timestamptz := public.daily_window_start();          -- 11:00 para likes/supers
  chat_from timestamptz := now() - interval '24 hours';  -- 24 h rodantes para chats
  oldest_chat timestamptz;
begin
  select plan into p from public.profiles where id = app.uid();
  select likes, chats, supers, no_ads into lk, ch, su, ads from public.plan_limits(p);

  select count(*) into used_likes from public.swipes
    where swiper_id = app.uid() and liked and not is_super and created_at >= w;
  select count(*) into used_supers from public.swipes
    where swiper_id = app.uid() and is_super and created_at >= w;

  -- Inicios de chat en las últimas 24 h + cuándo se libera la plaza más antigua
  select count(*), min(created_at) into used_chats, oldest_chat
    from public.matches
   where started_by = app.uid() and source = 'direct'
     and created_at >= chat_from;

  return json_build_object(
    'plan', p,
    'ads', not ads,
    'likes_limit', lk, 'likes_used', used_likes, 'likes_left', greatest(0, lk - used_likes),
    'chats_limit', ch, 'chats_used', used_chats, 'chats_left', greatest(0, ch - used_chats),
    'supers_limit', su, 'supers_used', used_supers, 'supers_left', greatest(0, su - used_supers),
    'reset_at', w + interval '1 day',
    -- cuándo se libera el siguiente inicio de chat (24 h tras el más antiguo)
    'chats_reset_at', coalesce(oldest_chat, now()) + interval '24 hours'
  );
end $$;


--
-- Name: group_members_list(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.group_members_list(p_group uuid) RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(json_agg(json_build_object(
    'id', p.id, 'name', p.name, 'photos',
    (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = p.id)
  )), '[]'::json)
  from public.group_members m join public.profiles p on p.id = m.user_id
  where m.group_id = p_group and public.is_group_member(p_group);
$$;


--
-- Name: group_unread_counts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.group_unread_counts() RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(json_object_agg(gid, cnt), '{}'::json) from (
    select m.group_id as gid, count(msg.id) as cnt
    from public.group_members m
    left join public.group_messages msg
      on msg.group_id = m.group_id and msg.created_at > m.last_read_at and msg.sender_id <> m.user_id
    where m.user_id = app.uid()
    group by m.group_id
  ) s;
$$;


--
-- Name: handle_mutual_like(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_mutual_like() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.liked and exists (
    select 1 from public.swipes
    where swiper_id = new.swiped_id and swiped_id = new.swiper_id and liked
  ) then
    insert into public.matches (profile_a, profile_b, source)
    values (least(new.swiper_id, new.swiped_id), greatest(new.swiper_id, new.swiped_id), 'swipe')
    on conflict do nothing;
  end if;
  return new;
end $$;


--
-- Name: is_dnd(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_dnd(uid uuid) RETURNS boolean
    LANGUAGE sql STABLE
    AS $$
  select coalesce(dnd, false) or coalesce(dnd_until > now(), false)
  from public.profiles where id = uid;
$$;


--
-- Name: is_group_member(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_group_member(gid uuid, uid uuid DEFAULT app.uid()) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = uid);
$$;


--
-- Name: join_group(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.join_group(p_token text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare gid uuid; exp timestamptz;
begin
  select group_id, expires_at into gid, exp from public.group_invites where token = p_token;
  if gid is null then raise exception 'Invitación no válida'; end if;
  if exp < now() then raise exception 'La invitación ha caducado'; end if;
  insert into public.group_members (group_id, user_id) values (gid, app.uid())
    on conflict do nothing;
  return gid;
end $$;


--
-- Name: join_open_group(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.join_open_group(p_group uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from public.group_chats where id = p_group and looking) then
    return false;
  end if;
  insert into public.group_members (group_id, user_id) values (p_group, app.uid())
    on conflict do nothing;
  -- Avisa al creador
  insert into public.notifications (user_id, actor_id, type, payload)
  select g.owner_id, app.uid(), 'direct_request', jsonb_build_object('group_id', p_group)
  from public.group_chats g where g.id = p_group and g.owner_id <> app.uid();
  return true;
end $$;


--
-- Name: leave_group(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.leave_group(p_group uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  delete from public.group_members where group_id = p_group and user_id = app.uid();
$$;


--
-- Name: mark_conversation_read(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mark_conversation_read(m_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (
    select 1 from public.matches m
    where m.id = m_id and app.uid() in (m.profile_a, m.profile_b)
  ) then
    raise exception 'No autorizado';
  end if;
  update public.messages
    set read = true
    where match_id = m_id and sender_id <> app.uid() and not read;
end $$;


--
-- Name: mark_found_roomie(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mark_found_roomie() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.profiles set found_roomie = true where id in (new.profile_a, new.profile_b);
  return new;
end $$;


--
-- Name: mark_group_read(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.mark_group_read(p_group uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  update public.group_members set last_read_at = now()
  where group_id = p_group and user_id = app.uid();
$$;


--
-- Name: members_not_blocked(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.members_not_blocked(m_id uuid) RETURNS boolean
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select not exists (
    select 1
    from public.matches m
    join public.blocks b
      on (b.blocker_id = m.profile_a and b.blocked_id = m.profile_b)
      or (b.blocker_id = m.profile_b and b.blocked_id = m.profile_a)
    where m.id = m_id
  );
$$;


--
-- Name: my_groups(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_groups() RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select coalesce(json_agg(row_to_json(x) order by x.last_at desc nulls last), '[]'::json)
  from (
    select g.id, g.name, g.owner_id,
      (select count(*) from public.group_members m where m.group_id = g.id) as members,
      (select gm.content from public.group_messages gm where gm.group_id = g.id
         order by gm.created_at desc limit 1) as last_message,
      (select gm.created_at from public.group_messages gm where gm.group_id = g.id
         order by gm.created_at desc limit 1) as last_at
    from public.group_chats g
    where public.is_group_member(g.id)
  ) x;
$$;


--
-- Name: my_partner(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_partner() RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select case when c.id is null then null else
    json_build_object('couple_id', c.id, 'partner_id',
      case when c.a_id = app.uid() then c.b_id else c.a_id end,
      'partner_name', p.name)
  end
  from (select * from public.couples where app.uid() in (a_id, b_id) limit 1) c
  left join public.profiles p on p.id = (case when c.a_id = app.uid() then c.b_id else c.a_id end);
$$;


--
-- Name: my_referral_code(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_referral_code() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare code text;
begin
  select referral_code into code from public.profiles where id = app.uid();
  if code is null then
    code := upper(substr(replace(replace(encode(extensions.gen_random_bytes(6), 'base64'), '/', ''), '+', ''), 1, 6));
    update public.profiles set referral_code = code where id = app.uid();
  end if;
  return code;
end $$;


--
-- Name: my_visitor_count(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_visitor_count() RETURNS integer
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select count(distinct viewer_id)::int
    from public.profile_views
   where viewed_id = app.uid()
     and viewed_at > now() - interval '30 days';
$$;


--
-- Name: my_visitors(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.my_visitors() RETURNS TABLE(id uuid, name text, location text, role text, last_visit timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if public.effective_plan(app.uid()) <> 'pro' then
    return;  -- función exclusiva de Pro
  end if;
  return query
    select p.id, p.name, p.location, p.role::text, max(v.viewed_at) as last_visit
      from public.profile_views v
      join public.profiles p on p.id = v.viewer_id
     where v.viewed_id = app.uid()
       and v.viewed_at > now() - interval '30 days'
       and not p.is_banned
     group by p.id, p.name, p.location, p.role
     order by last_visit desc
     limit 100;
end;
$$;


--
-- Name: next_8am(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.next_8am() RETURNS timestamp with time zone
    LANGUAGE sql STABLE
    AS $$
  select case
    when (now() at time zone 'Europe/Madrid')
         < (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '8 hours')
      then (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '8 hours') at time zone 'Europe/Madrid'
    else (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '1 day 8 hours') at time zone 'Europe/Madrid'
  end;
$$;


--
-- Name: notify_application_status(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_application_status() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.status is distinct from old.status and new.status <> 'pending' then
    insert into public.notifications (user_id, actor_id, type, payload)
    values (new.applicant_id, new.provider_id, 'application_update',
            jsonb_build_object('status', new.status, 'provider_id', new.provider_id));
  end if;
  return new;
end $$;


--
-- Name: notify_on_like(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_on_like() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.liked then
    insert into public.notifications (user_id, actor_id, type, payload)
    values (new.swiped_id, new.swiper_id, 'like_received',
            jsonb_build_object('origin', new.origin, 'super', new.is_super));
  end if;
  return new;
end $$;


--
-- Name: notify_on_match(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_on_match() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: notify_on_message(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_on_message() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: notify_plan_activated(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_plan_activated() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  -- Solo al SUBIR de gratuito a un plan de pago (no al renovar ni al bajar)
  if coalesce(old.plan, 'free') = 'free'
     and new.plan in ('plus', 'pro')
  then
    insert into public.notifications (user_id, actor_id, type, payload)
    values (
      new.id,
      null,
      'plan_activated',
      jsonb_build_object(
        'plan', new.plan,
        -- El cliente usa esta clave para enseñar las instrucciones traducidas
        'feature', 'ai_assistant'
      )
    );
  end if;
  return new;
end $$;


--
-- Name: notify_price_drop(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_price_drop() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if new.price < old.price then
    insert into public.notifications (user_id, actor_id, type, payload)
    select f.user_id, new.profile_id, 'search_alert',
           jsonb_build_object('provider_id', new.profile_id, 'price', new.price, 'drop', true)
    from public.favorites f where f.target_id = new.profile_id;
  end if;
  return new;
end $$;


--
-- Name: notify_review(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_review() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  insert into public.notifications (user_id, actor_id, type, payload)
  values (new.reviewed_id, new.reviewer_id, 'review_received',
          jsonb_build_object('rating', new.rating));
  return new;
end $$;


--
-- Name: notify_saved_searches(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.notify_saved_searches() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: photo_is_duplicate(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.photo_is_duplicate(p_hash text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select exists (
    select 1 from public.photos
    where ahash = p_hash and profile_id <> app.uid()
  );
$$;


--
-- Name: plan_limits(public.plan_tier); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.plan_limits(p public.plan_tier) RETURNS TABLE(likes integer, chats integer, supers integer, no_ads boolean)
    LANGUAGE sql IMMUTABLE
    AS $$
  select v.likes, v.chats, v.supers, v.no_ads from (values
    ('free'::public.plan_tier, 10,  3, 1, false),
    ('lite'::public.plan_tier, 20,  5, 2, false),  -- barato, con anuncios
    ('plus'::public.plan_tier, 20, 10, 3, true),
    ('pro'::public.plan_tier,  50, 20, 6, true)
  ) v(plan, likes, chats, supers, no_ads)
  where v.plan = p;
$$;


--
-- Name: profile_badges(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.profile_badges(uid uuid) RETURNS json
    LANGUAGE sql STABLE
    AS $$
  select json_build_object(
    'verified', (select phone_verified from public.profiles where id = uid),
    'active', (select last_active_at > now() - interval '2 days' from public.profiles where id = uid),
    'well_rated', (select rating_count >= 3 and rating_avg >= 4 from public.profiles where id = uid),
    'popular', (select count(*) >= 10 from public.swipes where swiped_id = uid and liked)
  );
$$;


--
-- Name: propose_visit(uuid, timestamp with time zone, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.propose_visit(p_match uuid, p_when timestamp with time zone, p_note text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare vid uuid; other uuid;
begin
  insert into public.visits (match_id, proposer_id, scheduled_at, note)
  values (p_match, app.uid(), p_when, p_note) returning id into vid;
  select case when m.profile_a = app.uid() then m.profile_b else m.profile_a end into other
    from public.matches m where m.id = p_match;
  insert into public.notifications (user_id, actor_id, type, payload)
  values (other, app.uid(), 'new_message', jsonb_build_object('match_id', p_match, 'visit', true));
  return vid;
end $$;


--
-- Name: provider_stats(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.provider_stats() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare v int; l int; m int;
begin
  select coalesce(views, 0) into v from public.provider_profiles where profile_id = app.uid();
  select count(*) into l from public.swipes where swiped_id = app.uid() and liked;
  select count(*) into m from public.matches where app.uid() in (profile_a, profile_b);
  return json_build_object('views', coalesce(v, 0), 'likes', l, 'matches', m);
end $$;


--
-- Name: public_profile(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.public_profile(p_id uuid) RETURNS json
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: record_profile_view(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_profile_view(p_target uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if app.uid() is null or app.uid() = p_target then return; end if;
  insert into public.profile_views (viewer_id, viewed_id)
  values (app.uid(), p_target)
  on conflict (viewer_id, viewed_id, day)
  do update set viewed_at = now();
end;
$$;


--
-- Name: refresh_rating(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.refresh_rating() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare tgt uuid := coalesce(new.reviewed_id, old.reviewed_id);
begin
  update public.profiles p set
    rating_count = (select count(*) from public.reviews r where r.reviewed_id = tgt),
    rating_avg = coalesce((select round(avg(rating), 2) from public.reviews r where r.reviewed_id = tgt), 0)
  where p.id = tgt;
  return null;
end $$;


--
-- Name: register_view(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_view(p_provider uuid) RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  update public.provider_profiles set views = views + 1
  where profile_id = p_provider and profile_id <> app.uid();
$$;


--
-- Name: remove_group_member(uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.remove_group_member(p_group uuid, p_user uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = app.uid() and role = 'owner') then
    raise exception 'Solo el creador puede expulsar';
  end if;
  if p_user = app.uid() then raise exception 'Usa salir del grupo'; end if;
  delete from public.group_members where group_id = p_group and user_id = p_user;
end $$;


--
-- Name: rename_group(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rename_group(p_group uuid, p_name text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = app.uid() and role = 'owner') then
    raise exception 'Solo el creador puede renombrar el grupo';
  end if;
  update public.group_chats set name = p_name where id = p_group;
end $$;


--
-- Name: request_id_verification(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_id_verification(p_doc text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.profiles set id_doc_path = p_doc, id_status = 'pending' where id = app.uid();
end $$;


--
-- Name: request_verification_code(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_verification_code(p_purpose text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  delete from public.verification_codes
    where user_id = app.uid() and purpose = p_purpose and not consumed;
  insert into public.verification_codes (user_id, purpose, code, expires_at)
  values (app.uid(), p_purpose, public.gen_code(), now() + interval '15 minutes');
end $$;


--
-- Name: respond_visit(uuid, public.visit_status); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.respond_visit(p_visit uuid, p_status public.visit_status) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.visits set status = p_status
  where id = p_visit and exists (
    select 1 from public.matches m where m.id = match_id and app.uid() in (m.profile_a, m.profile_b)
  );
end $$;


--
-- Name: response_time_hours(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.response_time_hours(uid uuid) RETURNS numeric
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: set_application_status(uuid, public.application_status); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_application_status(p_app uuid, p_status public.application_status) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.applications set status = p_status
  where id = p_app and provider_id = app.uid();
end $$;


--
-- Name: set_group_looking(uuid, boolean, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_group_looking(p_group uuid, p_looking boolean, p_zone text, p_budget integer) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = app.uid() and role = 'owner') then
    raise exception 'Solo el creador puede editar la búsqueda del grupo';
  end if;
  update public.group_chats set looking = p_looking, zone = p_zone, budget_pp = p_budget where id = p_group;
end $$;


--
-- Name: set_listing_available(boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_listing_available(p_available boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.provider_profiles
     set available = p_available
   where profile_id = app.uid();
end;
$$;


--
-- Name: set_room_status(uuid, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_room_status(p_room uuid, p_status text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.rooms
     set status = p_status::public.room_status
   where id = p_room and provider_id = app.uid();
end;
$$;


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  new.updated_at = now();
  return new;
end $$;


--
-- Name: start_direct_conversation(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.start_direct_conversation(target uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  a uuid := least(app.uid(), target);
  b uuid := greatest(app.uid(), target);
  conv_id uuid;
  lim int;
begin
  if app.uid() = target then
    raise exception 'No puedes abrir un chat contigo mismo';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = app.uid() and blocked_id = target)
       or (blocker_id = target and blocked_id = app.uid())
  ) then
    raise exception 'Conversacion no disponible';
  end if;

  select id into conv_id from public.matches where profile_a = a and profile_b = b;
  if conv_id is not null then
    return conv_id; -- ya existía: no consume límite
  end if;

  -- Límite: inicios de chat en las ÚLTIMAS 24 HORAS (ventana rodante)
  select chats into lim from public.plan_limits(
    (select plan from public.profiles where id = app.uid())
  );
  if (
    select count(*) from public.matches
    where started_by = app.uid() and source = 'direct'
      and created_at >= now() - interval '24 hours'
  ) >= lim then
    raise exception 'limite diario de chats alcanzado';
  end if;

  insert into public.matches (profile_a, profile_b, source, started_by)
  values (a, b, 'direct', app.uid()) returning id into conv_id;
  insert into public.notifications (user_id, actor_id, type, payload)
  values (target, app.uid(), 'direct_request', jsonb_build_object('match_id', conv_id));
  return conv_id;
end $$;


--
-- Name: superlike_window_start(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.superlike_window_start() RETURNS timestamp with time zone
    LANGUAGE sql STABLE
    AS $$
  select case
    when (now() at time zone 'Europe/Madrid')
         >= (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '11 hours')
      then (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '11 hours')
             at time zone 'Europe/Madrid'
    else (date_trunc('day', now() at time zone 'Europe/Madrid') - interval '1 day' + interval '11 hours')
           at time zone 'Europe/Madrid'
  end;
$$;


--
-- Name: touch_active(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.touch_active() RETURNS void
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  update public.profiles set last_active_at = now() where id = app.uid();
$$;


--
-- Name: touch_last_active(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.touch_last_active() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.profiles set last_active_at = now() where id = app.uid();
  return new;
end $$;


--
-- Name: track_price_change(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.track_price_change() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
begin
  if new.price <> old.price then new.prev_price := old.price; end if;
  return new;
end $$;


--
-- Name: update_group_meta(uuid, text, timestamp with time zone, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_group_meta(p_group uuid, p_rules text, p_hw_at timestamp with time zone, p_hw_note text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = app.uid() and role = 'owner') then
    raise exception 'Solo el creador puede editar el grupo';
  end if;
  update public.group_chats set house_rules = p_rules, housewarming_at = p_hw_at, housewarming_note = p_hw_note where id = p_group;
end $$;


--
-- Name: use_passport(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.use_passport(p_city text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare n int;
begin
  select passports_left into n from public.profiles where id = app.uid();
  if n <= 0 then return false; end if;
  update public.profiles set passports_left = passports_left - 1, passport_city = p_city where id = app.uid();
  return true;
end $$;


--
-- Name: verification_level(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verification_level(uid uuid) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select case
    when p.id_verified then 3
    when p.phone_verified then 2
    when (select email_confirmed_at is not null from app.users u where u.id = uid) then 1
    else 0
  end
  from public.profiles p where p.id = uid;
$$;


--
-- Name: verify_code(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.verify_code(p_purpose text, p_code text) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare ok boolean;
begin
  update public.verification_codes
    set consumed = true
    where user_id = app.uid() and purpose = p_purpose
      and upper(code) = upper(p_code) and not consumed and expires_at > now();
  get diagnostics ok = row_count;
  if ok and p_purpose = 'phone' then
    update public.profiles set phone_verified = true where id = app.uid();
  end if;
  return ok;
end $$;


--
-- Name: who_liked_me(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.who_liked_me() RETURNS json
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
declare
  p public.plan_tier;
  cnt int;
  profs json;
begin
  select plan into p from public.profiles where id = app.uid();

  select count(*) into cnt
  from public.swipes s
  where s.swiped_id = app.uid() and s.liked
    and not exists (select 1 from public.swipes m where m.swiper_id = app.uid() and m.swiped_id = s.swiper_id)
    and s.swiper_id not in (select id from public.get_hidden_profile_ids());

  if p = 'free' then
    return json_build_object('plan', p, 'count', cnt, 'profiles', '[]'::json);
  end if;

  select coalesce(json_agg(row_to_json(x)), '[]'::json) into profs from (
    select pr.*, s.is_super, s.created_at as liked_at,
           (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = pr.id) as photos
    from public.swipes s
    join public.profiles pr on pr.id = s.swiper_id
    where s.swiped_id = app.uid() and s.liked
      and not exists (select 1 from public.swipes m where m.swiper_id = app.uid() and m.swiped_id = s.swiper_id)
      and s.swiper_id not in (select id from public.get_hidden_profile_ids())
    order by s.is_super desc, s.created_at desc
    limit 100
  ) x;

  return json_build_object('plan', p, 'count', cnt, 'profiles', profs);
end $$;


--
-- Name: zone_avg_price(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.zone_avg_price(p_zone text) RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select round(avg(price))::int from public.provider_profiles
  where p_zone <> '' and lower(flat_location) like '%' || lower(p_zone) || '%';
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: ai_usage; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_usage (
    user_id uuid NOT NULL,
    feature text NOT NULL,
    day date DEFAULT ((now() AT TIME ZONE 'Europe/Madrid'::text))::date NOT NULL,
    used integer DEFAULT 0 NOT NULL
);


--
-- Name: app_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    type text NOT NULL,
    target text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: applications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.applications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    applicant_id uuid NOT NULL,
    provider_id uuid NOT NULL,
    message text,
    doc_path text,
    move_in date,
    status public.application_status DEFAULT 'pending'::public.application_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT applications_check CHECK ((applicant_id <> provider_id)),
    CONSTRAINT applications_message_check CHECK ((char_length(message) <= 500))
);


--
-- Name: banned_identities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banned_identities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    email text,
    phone text,
    doc_hash text,
    full_name text,
    reason text,
    active boolean DEFAULT true NOT NULL,
    banned_by uuid,
    banned_at timestamp with time zone DEFAULT now() NOT NULL,
    unbanned_at timestamp with time zone
);


--
-- Name: blocks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.blocks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    blocker_id uuid NOT NULL,
    blocked_id uuid NOT NULL,
    reason public.block_reason NOT NULL,
    details text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT blocks_check CHECK ((blocker_id <> blocked_id))
);


--
-- Name: couple_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.couple_invites (
    token text NOT NULL,
    created_by uuid NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '7 days'::interval) NOT NULL
);


--
-- Name: couples; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.couples (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    a_id uuid NOT NULL,
    b_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT couples_check CHECK ((a_id < b_id))
);


--
-- Name: faq_misses; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.faq_misses (
    id bigint NOT NULL,
    question text NOT NULL,
    lang text DEFAULT 'es'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: faq_misses_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.faq_misses_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: faq_misses_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.faq_misses_id_seq OWNED BY public.faq_misses.id;


--
-- Name: favorites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.favorites (
    user_id uuid NOT NULL,
    target_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: group_chats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_chats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    owner_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    house_rules text,
    housewarming_at timestamp with time zone,
    housewarming_note text,
    looking boolean DEFAULT true NOT NULL,
    zone text,
    budget_pp integer
);


--
-- Name: group_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    group_id uuid NOT NULL,
    token text NOT NULL,
    created_by uuid NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '7 days'::interval) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: group_members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_members (
    group_id uuid NOT NULL,
    user_id uuid NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    last_read_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT group_members_role_check CHECK ((role = ANY (ARRAY['owner'::text, 'member'::text])))
);


--
-- Name: group_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    group_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    image_path text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT group_messages_check CHECK (((length(content) <= 2000) AND ((length(content) >= 1) OR (image_path IS NOT NULL))))
);


--
-- Name: group_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.group_profiles (
    profile_id uuid NOT NULL,
    budget_per_person integer NOT NULL,
    zones text[] DEFAULT '{}'::text[] NOT NULL,
    move_date date NOT NULL,
    group_size smallint NOT NULL,
    status public.group_status_t DEFAULT 'desde_cero'::public.group_status_t NOT NULL,
    has_pet boolean DEFAULT false NOT NULL,
    smoker boolean DEFAULT false NOT NULL,
    tidiness smallint NOT NULL,
    social_life smallint NOT NULL,
    expense_split text,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    db_no_smokers boolean DEFAULT false NOT NULL,
    db_pet_friendly boolean DEFAULT false NOT NULL,
    is_erasmus boolean DEFAULT false NOT NULL,
    short_term boolean DEFAULT false NOT NULL,
    CONSTRAINT group_profiles_budget_per_person_check CHECK ((budget_per_person > 0)),
    CONSTRAINT group_profiles_group_size_check CHECK ((group_size >= 2)),
    CONSTRAINT group_profiles_social_life_check CHECK (((social_life >= 1) AND (social_life <= 5))),
    CONSTRAINT group_profiles_tidiness_check CHECK (((tidiness >= 1) AND (tidiness <= 5)))
);


--
-- Name: login_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.login_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    city text,
    country text,
    lat double precision,
    lng double precision,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: matches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.matches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_a uuid NOT NULL,
    profile_b uuid NOT NULL,
    source text DEFAULT 'swipe'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    started_by uuid,
    CONSTRAINT matches_check CHECK ((profile_a < profile_b)),
    CONSTRAINT matches_source_check CHECK ((source = ANY (ARRAY['swipe'::text, 'direct'::text])))
);


--
-- Name: messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    sender_id uuid NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    read boolean DEFAULT false NOT NULL,
    image_path text,
    audio_path text,
    audio_secs integer,
    CONSTRAINT messages_content_check CHECK (((length(content) <= 2000) AND ((length(content) >= 1) OR (image_path IS NOT NULL) OR (audio_path IS NOT NULL))))
);


--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    actor_id uuid,
    type public.notification_type NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    read boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: photos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.photos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    profile_id uuid NOT NULL,
    kind text NOT NULL,
    storage_path text NOT NULL,
    "position" smallint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    is_avatar boolean DEFAULT false NOT NULL,
    ahash text,
    CONSTRAINT photos_kind_check CHECK ((kind = ANY (ARRAY['person'::text, 'flat'::text])))
);


--
-- Name: profile_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profile_views (
    viewer_id uuid NOT NULL,
    viewed_id uuid NOT NULL,
    day date DEFAULT ((now() AT TIME ZONE 'Europe/Madrid'::text))::date NOT NULL,
    viewed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT profile_views_check CHECK ((viewer_id <> viewed_id))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    name text NOT NULL,
    last_name text,
    birth_date date NOT NULL,
    location text NOT NULL,
    gender public.gender_t NOT NULL,
    occupation public.occupation_t NOT NULL,
    bio text DEFAULT ''::text NOT NULL,
    role public.user_role,
    instagram text,
    phone text,
    name_changed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    last_active_at timestamp with time zone DEFAULT now() NOT NULL,
    is_banned boolean DEFAULT false NOT NULL,
    is_admin boolean DEFAULT false NOT NULL,
    is_premium boolean DEFAULT false NOT NULL,
    plan public.plan_tier DEFAULT 'free'::public.plan_tier NOT NULL,
    plan_period text,
    plan_renews_at timestamp with time zone,
    phone_verified boolean DEFAULT false NOT NULL,
    dnd boolean DEFAULT false NOT NULL,
    dnd_until timestamp with time zone,
    weekly_email boolean DEFAULT false NOT NULL,
    notify_likes boolean DEFAULT true NOT NULL,
    notify_messages boolean DEFAULT true NOT NULL,
    notify_alerts boolean DEFAULT true NOT NULL,
    rating_avg numeric(3,2) DEFAULT 0 NOT NULL,
    rating_count integer DEFAULT 0 NOT NULL,
    referral_code text,
    referred_by uuid,
    referrals_count integer DEFAULT 0 NOT NULL,
    prompts jsonb DEFAULT '{}'::jsonb NOT NULL,
    quiz jsonb DEFAULT '{}'::jsonb NOT NULL,
    premium_until timestamp with time zone,
    boost_until timestamp with time zone,
    passports_left integer DEFAULT 1 NOT NULL,
    passport_city text,
    passport_refilled_at timestamp with time zone,
    partner_id uuid,
    partner_name text,
    id_verified boolean DEFAULT false NOT NULL,
    intro_video_url text,
    languages text[] DEFAULT '{}'::text[] NOT NULL,
    roomie_type text,
    found_roomie boolean DEFAULT false NOT NULL,
    likes_received integer DEFAULT 0 NOT NULL,
    spotify_artists text[] DEFAULT '{}'::text[] NOT NULL,
    id_status public.id_status_t DEFAULT 'none'::public.id_status_t NOT NULL,
    id_doc_path text,
    boost_used_at timestamp with time zone,
    is_root_admin boolean DEFAULT false NOT NULL,
    CONSTRAINT profiles_birth_date_check CHECK ((birth_date <= ((CURRENT_DATE - '16 years'::interval))::date)),
    CONSTRAINT profiles_plan_period_check CHECK ((plan_period = ANY (ARRAY['monthly'::text, 'annual'::text])))
);


--
-- Name: provider_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.provider_profiles (
    profile_id uuid NOT NULL,
    flat_location text NOT NULL,
    lat double precision,
    lng double precision,
    price integer NOT NULL,
    deposit_months smallint DEFAULT 1 NOT NULL,
    bills_included boolean DEFAULT false NOT NULL,
    has_elevator boolean DEFAULT false NOT NULL,
    has_terrace boolean DEFAULT false NOT NULL,
    has_ac boolean DEFAULT false NOT NULL,
    has_heating boolean DEFAULT false NOT NULL,
    has_dishwasher boolean DEFAULT false NOT NULL,
    total_people smallint NOT NULL,
    room_furnished boolean DEFAULT true NOT NULL,
    bed_type text,
    room_has_window boolean DEFAULT true NOT NULL,
    room_has_bathroom boolean DEFAULT false NOT NULL,
    room_has_desk boolean DEFAULT false NOT NULL,
    age_min smallint DEFAULT 16 NOT NULL,
    age_max smallint DEFAULT 99 NOT NULL,
    occupation_pref public.occupation_t[],
    accepts_couples boolean DEFAULT false NOT NULL,
    accepts_pets boolean DEFAULT false NOT NULL,
    accepts_smokers boolean DEFAULT false NOT NULL,
    gender_pref public.gender_pref_t DEFAULT 'indiferente'::public.gender_pref_t NOT NULL,
    tidiness smallint NOT NULL,
    social_life smallint NOT NULL,
    schedule smallint NOT NULL,
    flat_bio text DEFAULT ''::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    area_m2 integer,
    floor text,
    orientation text,
    energy_cert text,
    community_fees integer,
    available_from date,
    video_url text,
    views integer DEFAULT 0 NOT NULL,
    unavailable jsonb DEFAULT '[]'::jsonb NOT NULL,
    lgbt_friendly boolean DEFAULT false NOT NULL,
    home_language text,
    housemates_age_min smallint,
    housemates_age_max smallint,
    has_couple boolean DEFAULT false NOT NULL,
    short_term boolean DEFAULT false NOT NULL,
    prev_price integer,
    available boolean DEFAULT true NOT NULL,
    CONSTRAINT provider_profiles_age_min_check CHECK ((age_min >= 16)),
    CONSTRAINT provider_profiles_check CHECK ((age_max >= age_min)),
    CONSTRAINT provider_profiles_deposit_months_check CHECK ((deposit_months = ANY (ARRAY[0, 1, 2]))),
    CONSTRAINT provider_profiles_price_check CHECK ((price > 0)),
    CONSTRAINT provider_profiles_schedule_check CHECK (((schedule >= 1) AND (schedule <= 5))),
    CONSTRAINT provider_profiles_social_life_check CHECK (((social_life >= 1) AND (social_life <= 5))),
    CONSTRAINT provider_profiles_tidiness_check CHECK (((tidiness >= 1) AND (tidiness <= 5))),
    CONSTRAINT provider_profiles_total_people_check CHECK ((total_people >= 1))
);


--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.push_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reports (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reporter_id uuid NOT NULL,
    reported_id uuid NOT NULL,
    reason public.block_reason NOT NULL,
    details text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    status public.ticket_status DEFAULT 'open'::public.ticket_status NOT NULL,
    admin_notes text,
    resolved_by uuid,
    resolved_at timestamp with time zone,
    CONSTRAINT reports_check CHECK ((reporter_id <> reported_id))
);


--
-- Name: reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    reviewer_id uuid NOT NULL,
    reviewed_id uuid NOT NULL,
    rating smallint NOT NULL,
    comment text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reviews_check CHECK ((reviewer_id <> reviewed_id)),
    CONSTRAINT reviews_comment_check CHECK ((char_length(comment) <= 150)),
    CONSTRAINT reviews_rating_check CHECK (((rating >= 1) AND (rating <= 5)))
);


--
-- Name: rooms; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.rooms (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    provider_id uuid NOT NULL,
    name text NOT NULL,
    price integer NOT NULL,
    description text DEFAULT ''::text NOT NULL,
    status public.room_status DEFAULT 'disponible'::public.room_status NOT NULL,
    "position" smallint DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT rooms_price_check CHECK ((price > 0))
);


--
-- Name: saved_searches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.saved_searches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    mode text DEFAULT 'feed'::text NOT NULL,
    filters jsonb DEFAULT '{}'::jsonb NOT NULL,
    alerts boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT saved_searches_mode_check CHECK ((mode = ANY (ARRAY['feed'::text, 'map'::text])))
);


--
-- Name: seeker_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.seeker_profiles (
    profile_id uuid NOT NULL,
    budget_max integer NOT NULL,
    zones text[] DEFAULT '{}'::text[] NOT NULL,
    move_in_date date NOT NULL,
    stay_length public.stay_length_t NOT NULL,
    accepts_pets boolean DEFAULT false NOT NULL,
    private_bathroom boolean DEFAULT false NOT NULL,
    furnished boolean DEFAULT false NOT NULL,
    gender_pref public.gender_pref_t DEFAULT 'indiferente'::public.gender_pref_t NOT NULL,
    tidiness smallint NOT NULL,
    social_life smallint NOT NULL,
    schedule smallint NOT NULL,
    smoker boolean DEFAULT false NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    db_no_smokers boolean DEFAULT false NOT NULL,
    db_pet_friendly boolean DEFAULT false NOT NULL,
    lgbt_pref boolean DEFAULT false NOT NULL,
    is_erasmus boolean DEFAULT false NOT NULL,
    short_term boolean DEFAULT false NOT NULL,
    semester_from date,
    semester_to date,
    CONSTRAINT seeker_profiles_budget_max_check CHECK ((budget_max > 0)),
    CONSTRAINT seeker_profiles_schedule_check CHECK (((schedule >= 1) AND (schedule <= 5))),
    CONSTRAINT seeker_profiles_social_life_check CHECK (((social_life >= 1) AND (social_life <= 5))),
    CONSTRAINT seeker_profiles_tidiness_check CHECK (((tidiness >= 1) AND (tidiness <= 5)))
);


--
-- Name: support_tickets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.support_tickets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    email text NOT NULL,
    lang text DEFAULT 'es'::text NOT NULL,
    subject text NOT NULL,
    message text NOT NULL,
    bot_context text,
    status public.support_status DEFAULT 'open'::public.support_status NOT NULL,
    admin_notes text,
    resolved_by uuid,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: swipes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.swipes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    swiper_id uuid NOT NULL,
    swiped_id uuid NOT NULL,
    liked boolean NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    origin text DEFAULT 'match'::text NOT NULL,
    is_super boolean DEFAULT false NOT NULL,
    CONSTRAINT swipes_check CHECK ((swiper_id <> swiped_id)),
    CONSTRAINT swipes_origin_check CHECK ((origin = ANY (ARRAY['match'::text, 'feed'::text])))
);


--
-- Name: verification_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verification_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    purpose text NOT NULL,
    code text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    consumed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT verification_codes_purpose_check CHECK ((purpose = ANY (ARRAY['phone'::text, 'email'::text])))
);


--
-- Name: visits; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.visits (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    match_id uuid NOT NULL,
    proposer_id uuid NOT NULL,
    scheduled_at timestamp with time zone NOT NULL,
    note text,
    status public.visit_status DEFAULT 'pending'::public.visit_status NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: faq_misses id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faq_misses ALTER COLUMN id SET DEFAULT nextval('public.faq_misses_id_seq'::regclass);


--
-- Data for Name: ai_usage; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: app_events; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: applications; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: banned_identities; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: blocks; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: couple_invites; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: couples; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: faq_misses; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: favorites; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: group_chats; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: group_invites; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: group_members; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: group_messages; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: group_profiles; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: login_events; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: matches; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: messages; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: photos; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: profile_views; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: profiles; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: provider_profiles; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: push_subscriptions; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: reports; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: reviews; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: rooms; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: saved_searches; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: seeker_profiles; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: support_tickets; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: swipes; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: verification_codes; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Data for Name: visits; Type: TABLE DATA; Schema: public; Owner: -
--


--
-- Name: faq_misses_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.faq_misses_id_seq', 1, false);


--
-- Name: ai_usage ai_usage_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage
    ADD CONSTRAINT ai_usage_pkey PRIMARY KEY (user_id, feature, day);


--
-- Name: app_events app_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_events
    ADD CONSTRAINT app_events_pkey PRIMARY KEY (id);


--
-- Name: applications applications_applicant_id_provider_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_applicant_id_provider_id_key UNIQUE (applicant_id, provider_id);


--
-- Name: applications applications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_pkey PRIMARY KEY (id);


--
-- Name: banned_identities banned_identities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banned_identities
    ADD CONSTRAINT banned_identities_pkey PRIMARY KEY (id);


--
-- Name: blocks blocks_blocker_id_blocked_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blocks
    ADD CONSTRAINT blocks_blocker_id_blocked_id_key UNIQUE (blocker_id, blocked_id);


--
-- Name: blocks blocks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blocks
    ADD CONSTRAINT blocks_pkey PRIMARY KEY (id);


--
-- Name: couple_invites couple_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couple_invites
    ADD CONSTRAINT couple_invites_pkey PRIMARY KEY (token);


--
-- Name: couples couples_a_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couples
    ADD CONSTRAINT couples_a_id_key UNIQUE (a_id);


--
-- Name: couples couples_b_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couples
    ADD CONSTRAINT couples_b_id_key UNIQUE (b_id);


--
-- Name: couples couples_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couples
    ADD CONSTRAINT couples_pkey PRIMARY KEY (id);


--
-- Name: faq_misses faq_misses_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.faq_misses
    ADD CONSTRAINT faq_misses_pkey PRIMARY KEY (id);


--
-- Name: favorites favorites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_pkey PRIMARY KEY (user_id, target_id);


--
-- Name: group_chats group_chats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_chats
    ADD CONSTRAINT group_chats_pkey PRIMARY KEY (id);


--
-- Name: group_invites group_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_invites
    ADD CONSTRAINT group_invites_pkey PRIMARY KEY (id);


--
-- Name: group_invites group_invites_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_invites
    ADD CONSTRAINT group_invites_token_key UNIQUE (token);


--
-- Name: group_members group_members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_members
    ADD CONSTRAINT group_members_pkey PRIMARY KEY (group_id, user_id);


--
-- Name: group_messages group_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_messages
    ADD CONSTRAINT group_messages_pkey PRIMARY KEY (id);


--
-- Name: group_profiles group_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_profiles
    ADD CONSTRAINT group_profiles_pkey PRIMARY KEY (profile_id);


--
-- Name: login_events login_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_events
    ADD CONSTRAINT login_events_pkey PRIMARY KEY (id);


--
-- Name: matches matches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_pkey PRIMARY KEY (id);


--
-- Name: matches matches_profile_a_profile_b_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_profile_a_profile_b_key UNIQUE (profile_a, profile_b);


--
-- Name: messages messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: photos photos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_pkey PRIMARY KEY (id);


--
-- Name: profile_views profile_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_views
    ADD CONSTRAINT profile_views_pkey PRIMARY KEY (viewer_id, viewed_id, day);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_referral_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_referral_code_key UNIQUE (referral_code);


--
-- Name: provider_profiles provider_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.provider_profiles
    ADD CONSTRAINT provider_profiles_pkey PRIMARY KEY (profile_id);


--
-- Name: push_subscriptions push_subscriptions_endpoint_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);


--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: reports reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_pkey PRIMARY KEY (id);


--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);


--
-- Name: reviews reviews_reviewer_id_reviewed_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_reviewer_id_reviewed_id_key UNIQUE (reviewer_id, reviewed_id);


--
-- Name: rooms rooms_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_pkey PRIMARY KEY (id);


--
-- Name: saved_searches saved_searches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saved_searches
    ADD CONSTRAINT saved_searches_pkey PRIMARY KEY (id);


--
-- Name: seeker_profiles seeker_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seeker_profiles
    ADD CONSTRAINT seeker_profiles_pkey PRIMARY KEY (profile_id);


--
-- Name: support_tickets support_tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_pkey PRIMARY KEY (id);


--
-- Name: swipes swipes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.swipes
    ADD CONSTRAINT swipes_pkey PRIMARY KEY (id);


--
-- Name: swipes swipes_swiper_id_swiped_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.swipes
    ADD CONSTRAINT swipes_swiper_id_swiped_id_key UNIQUE (swiper_id, swiped_id);


--
-- Name: verification_codes verification_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verification_codes
    ADD CONSTRAINT verification_codes_pkey PRIMARY KEY (id);


--
-- Name: visits visits_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_pkey PRIMARY KEY (id);


--
-- Name: app_events_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX app_events_time_idx ON public.app_events USING btree (created_at DESC);


--
-- Name: banned_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banned_email_idx ON public.banned_identities USING btree (lower(email)) WHERE active;


--
-- Name: banned_phone_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banned_phone_idx ON public.banned_identities USING btree (phone) WHERE active;


--
-- Name: blocks_blocked_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX blocks_blocked_idx ON public.blocks USING btree (blocked_id);


--
-- Name: group_members_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX group_members_user_idx ON public.group_members USING btree (user_id);


--
-- Name: group_messages_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX group_messages_idx ON public.group_messages USING btree (group_id, created_at);


--
-- Name: login_events_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX login_events_time_idx ON public.login_events USING btree (created_at DESC);


--
-- Name: messages_match_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX messages_match_idx ON public.messages USING btree (match_id, created_at);


--
-- Name: notifications_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX notifications_user_idx ON public.notifications USING btree (user_id, created_at DESC);


--
-- Name: photos_ahash_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX photos_ahash_idx ON public.photos USING btree (ahash);


--
-- Name: photos_one_avatar_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX photos_one_avatar_idx ON public.photos USING btree (profile_id) WHERE is_avatar;


--
-- Name: photos_profile_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX photos_profile_idx ON public.photos USING btree (profile_id);


--
-- Name: profile_views_viewed_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX profile_views_viewed_idx ON public.profile_views USING btree (viewed_id, viewed_at DESC);


--
-- Name: profiles_phone_unique; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX profiles_phone_unique ON public.profiles USING btree (phone) WHERE (phone IS NOT NULL);


--
-- Name: reports_reported_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reports_reported_idx ON public.reports USING btree (reported_id);


--
-- Name: reviews_reviewed_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reviews_reviewed_idx ON public.reviews USING btree (reviewed_id);


--
-- Name: rooms_provider_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX rooms_provider_idx ON public.rooms USING btree (provider_id, "position");


--
-- Name: support_tickets_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX support_tickets_status_idx ON public.support_tickets USING btree (status, created_at DESC);


--
-- Name: swipes_swiped_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX swipes_swiped_idx ON public.swipes USING btree (swiped_id) WHERE liked;


--
-- Name: applications applications_notify_status; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER applications_notify_status AFTER UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.notify_application_status();


--
-- Name: group_profiles group_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER group_updated BEFORE UPDATE ON public.group_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: matches matches_found_roomie; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER matches_found_roomie AFTER INSERT ON public.matches FOR EACH ROW EXECUTE FUNCTION public.mark_found_roomie();


--
-- Name: matches matches_notify; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER matches_notify AFTER INSERT ON public.matches FOR EACH ROW EXECUTE FUNCTION public.notify_on_match();


--
-- Name: messages messages_notify; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER messages_notify AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.notify_on_message();


--
-- Name: messages messages_touch_active; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER messages_touch_active AFTER INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.touch_last_active();


--
-- Name: photos photos_auto_avatar; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER photos_auto_avatar BEFORE INSERT ON public.photos FOR EACH ROW EXECUTE FUNCTION public.auto_first_avatar();


--
-- Name: photos photos_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER photos_limit BEFORE INSERT ON public.photos FOR EACH ROW EXECUTE FUNCTION public.enforce_photo_limits();


--
-- Name: profiles profiles_block_banned; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_block_banned BEFORE INSERT OR UPDATE OF phone ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.block_banned_identity();


--
-- Name: profiles profiles_name_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_name_limit BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.enforce_name_change_limit();


--
-- Name: profiles profiles_notify_plan; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_notify_plan AFTER UPDATE OF plan ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.notify_plan_activated();


--
-- Name: profiles profiles_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER profiles_updated BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: provider_profiles provider_price_change; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER provider_price_change BEFORE UPDATE ON public.provider_profiles FOR EACH ROW EXECUTE FUNCTION public.track_price_change();


--
-- Name: provider_profiles provider_price_drop; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER provider_price_drop AFTER UPDATE ON public.provider_profiles FOR EACH ROW EXECUTE FUNCTION public.notify_price_drop();


--
-- Name: provider_profiles provider_search_alert; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER provider_search_alert AFTER INSERT ON public.provider_profiles FOR EACH ROW EXECUTE FUNCTION public.notify_saved_searches();


--
-- Name: provider_profiles provider_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER provider_updated BEFORE UPDATE ON public.provider_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: reviews reviews_notify; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER reviews_notify AFTER INSERT ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.notify_review();


--
-- Name: reviews reviews_refresh; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER reviews_refresh AFTER INSERT OR DELETE OR UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.refresh_rating();


--
-- Name: seeker_profiles seeker_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER seeker_updated BEFORE UPDATE ON public.seeker_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: swipes swipes_daily_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER swipes_daily_limit BEFORE INSERT ON public.swipes FOR EACH ROW EXECUTE FUNCTION public.enforce_swipe_limit();


--
-- Name: swipes swipes_likes_received; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER swipes_likes_received AFTER INSERT OR UPDATE ON public.swipes FOR EACH ROW EXECUTE FUNCTION public.bump_likes_received();


--
-- Name: swipes swipes_mutual_like; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER swipes_mutual_like AFTER INSERT ON public.swipes FOR EACH ROW EXECUTE FUNCTION public.handle_mutual_like();


--
-- Name: swipes swipes_notify; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER swipes_notify AFTER INSERT ON public.swipes FOR EACH ROW EXECUTE FUNCTION public.notify_on_like();


--
-- Name: swipes swipes_superlike_limit; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER swipes_superlike_limit BEFORE INSERT ON public.swipes FOR EACH ROW EXECUTE FUNCTION public.enforce_superlike_limit();


--
-- Name: swipes swipes_touch_active; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER swipes_touch_active AFTER INSERT ON public.swipes FOR EACH ROW EXECUTE FUNCTION public.touch_last_active();


--
-- Name: ai_usage ai_usage_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_usage
    ADD CONSTRAINT ai_usage_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: app_events app_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_events
    ADD CONSTRAINT app_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: applications applications_applicant_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_applicant_id_fkey FOREIGN KEY (applicant_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: applications applications_provider_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.applications
    ADD CONSTRAINT applications_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: banned_identities banned_identities_banned_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banned_identities
    ADD CONSTRAINT banned_identities_banned_by_fkey FOREIGN KEY (banned_by) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: banned_identities banned_identities_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banned_identities
    ADD CONSTRAINT banned_identities_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: blocks blocks_blocked_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blocks
    ADD CONSTRAINT blocks_blocked_id_fkey FOREIGN KEY (blocked_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: blocks blocks_blocker_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.blocks
    ADD CONSTRAINT blocks_blocker_id_fkey FOREIGN KEY (blocker_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: couple_invites couple_invites_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couple_invites
    ADD CONSTRAINT couple_invites_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: couples couples_a_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couples
    ADD CONSTRAINT couples_a_id_fkey FOREIGN KEY (a_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: couples couples_b_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.couples
    ADD CONSTRAINT couples_b_id_fkey FOREIGN KEY (b_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: favorites favorites_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: favorites favorites_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.favorites
    ADD CONSTRAINT favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: group_chats group_chats_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_chats
    ADD CONSTRAINT group_chats_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: group_invites group_invites_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_invites
    ADD CONSTRAINT group_invites_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: group_invites group_invites_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_invites
    ADD CONSTRAINT group_invites_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.group_chats(id) ON DELETE CASCADE;


--
-- Name: group_members group_members_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_members
    ADD CONSTRAINT group_members_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.group_chats(id) ON DELETE CASCADE;


--
-- Name: group_members group_members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_members
    ADD CONSTRAINT group_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: group_messages group_messages_group_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_messages
    ADD CONSTRAINT group_messages_group_id_fkey FOREIGN KEY (group_id) REFERENCES public.group_chats(id) ON DELETE CASCADE;


--
-- Name: group_messages group_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_messages
    ADD CONSTRAINT group_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: group_profiles group_profiles_profile_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.group_profiles
    ADD CONSTRAINT group_profiles_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: login_events login_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.login_events
    ADD CONSTRAINT login_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: matches matches_profile_a_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_profile_a_fkey FOREIGN KEY (profile_a) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: matches matches_profile_b_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_profile_b_fkey FOREIGN KEY (profile_b) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: matches matches_started_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.matches
    ADD CONSTRAINT matches_started_by_fkey FOREIGN KEY (started_by) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: messages messages_match_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_match_id_fkey FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


--
-- Name: messages messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.messages
    ADD CONSTRAINT messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: photos photos_profile_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.photos
    ADD CONSTRAINT photos_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: profile_views profile_views_viewed_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_views
    ADD CONSTRAINT profile_views_viewed_id_fkey FOREIGN KEY (viewed_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: profile_views profile_views_viewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profile_views
    ADD CONSTRAINT profile_views_viewer_id_fkey FOREIGN KEY (viewer_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES app.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_partner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_partner_id_fkey FOREIGN KEY (partner_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: profiles profiles_referred_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_referred_by_fkey FOREIGN KEY (referred_by) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: provider_profiles provider_profiles_profile_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.provider_profiles
    ADD CONSTRAINT provider_profiles_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: push_subscriptions push_subscriptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: reports reports_reported_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_reported_id_fkey FOREIGN KEY (reported_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: reports reports_reporter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: reports reports_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reports
    ADD CONSTRAINT reports_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: reviews reviews_reviewed_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_reviewed_id_fkey FOREIGN KEY (reviewed_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: reviews reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: rooms rooms_provider_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.rooms
    ADD CONSTRAINT rooms_provider_id_fkey FOREIGN KEY (provider_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: saved_searches saved_searches_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.saved_searches
    ADD CONSTRAINT saved_searches_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: seeker_profiles seeker_profiles_profile_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.seeker_profiles
    ADD CONSTRAINT seeker_profiles_profile_id_fkey FOREIGN KEY (profile_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: support_tickets support_tickets_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: support_tickets support_tickets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.support_tickets
    ADD CONSTRAINT support_tickets_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE SET NULL;


--
-- Name: swipes swipes_swiped_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.swipes
    ADD CONSTRAINT swipes_swiped_id_fkey FOREIGN KEY (swiped_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: swipes swipes_swiper_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.swipes
    ADD CONSTRAINT swipes_swiper_id_fkey FOREIGN KEY (swiper_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: verification_codes verification_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verification_codes
    ADD CONSTRAINT verification_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: visits visits_match_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_match_id_fkey FOREIGN KEY (match_id) REFERENCES public.matches(id) ON DELETE CASCADE;


--
-- Name: visits visits_proposer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.visits
    ADD CONSTRAINT visits_proposer_id_fkey FOREIGN KEY (proposer_id) REFERENCES public.profiles(id) ON DELETE CASCADE;


--
-- Name: ai_usage; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_usage ai_usage_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ai_usage_own ON public.ai_usage FOR SELECT USING ((app.uid() = user_id));


--
-- Name: app_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_events ENABLE ROW LEVEL SECURITY;

--
-- Name: applications app_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_insert ON public.applications FOR INSERT TO app_user WITH CHECK ((applicant_id = app.uid()));


--
-- Name: applications app_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_select ON public.applications FOR SELECT TO app_user USING (((applicant_id = app.uid()) OR (provider_id = app.uid())));


--
-- Name: applications app_update_provider; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_update_provider ON public.applications FOR UPDATE TO app_user USING ((provider_id = app.uid()));


--
-- Name: applications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;

--
-- Name: banned_identities banned_admin_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY banned_admin_read ON public.banned_identities FOR SELECT TO app_user USING ((EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = app.uid()) AND p.is_admin))));


--
-- Name: banned_identities; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.banned_identities ENABLE ROW LEVEL SECURITY;

--
-- Name: blocks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;

--
-- Name: blocks blocks_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY blocks_insert ON public.blocks FOR INSERT TO app_user WITH CHECK ((blocker_id = app.uid()));


--
-- Name: blocks blocks_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY blocks_select_own ON public.blocks FOR SELECT TO app_user USING ((blocker_id = app.uid()));


--
-- Name: couples; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.couples ENABLE ROW LEVEL SECURITY;

--
-- Name: couples couples_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY couples_delete ON public.couples FOR DELETE TO app_user USING (((app.uid() = a_id) OR (app.uid() = b_id)));


--
-- Name: couples couples_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY couples_select ON public.couples FOR SELECT TO app_user USING (((app.uid() = a_id) OR (app.uid() = b_id)));


--
-- Name: app_events events_admin_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY events_admin_read ON public.app_events FOR SELECT TO app_user USING ((EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = app.uid()) AND p.is_admin))));


--
-- Name: app_events events_insert_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY events_insert_own ON public.app_events FOR INSERT TO app_user WITH CHECK ((user_id = app.uid()));


--
-- Name: faq_misses; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.faq_misses ENABLE ROW LEVEL SECURITY;

--
-- Name: faq_misses faq_misses_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY faq_misses_admin ON public.faq_misses FOR SELECT USING ((EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = app.uid()) AND p.is_admin))));


--
-- Name: faq_misses faq_misses_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY faq_misses_insert ON public.faq_misses FOR INSERT WITH CHECK (true);


--
-- Name: favorites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;

--
-- Name: favorites favorites_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY favorites_all ON public.favorites TO app_user USING ((user_id = app.uid())) WITH CHECK ((user_id = app.uid()));


--
-- Name: group_chats gc_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gc_select ON public.group_chats FOR SELECT TO app_user USING (public.is_group_member(id));


--
-- Name: group_invites ginv_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ginv_select ON public.group_invites FOR SELECT TO app_user USING (public.is_group_member(group_id));


--
-- Name: group_members gm_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gm_select ON public.group_members FOR SELECT TO app_user USING (public.is_group_member(group_id));


--
-- Name: group_messages gmsg_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gmsg_insert ON public.group_messages FOR INSERT TO app_user WITH CHECK (((sender_id = app.uid()) AND public.is_group_member(group_id)));


--
-- Name: group_messages gmsg_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY gmsg_select ON public.group_messages FOR SELECT TO app_user USING (public.is_group_member(group_id));


--
-- Name: group_chats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_chats ENABLE ROW LEVEL SECURITY;

--
-- Name: group_invites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_invites ENABLE ROW LEVEL SECURITY;

--
-- Name: group_members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

--
-- Name: group_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: group_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.group_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: group_profiles group_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY group_select ON public.group_profiles FOR SELECT TO app_user USING (true);


--
-- Name: group_profiles group_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY group_write ON public.group_profiles TO app_user USING ((profile_id = app.uid())) WITH CHECK ((profile_id = app.uid()));


--
-- Name: login_events login_admin_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY login_admin_read ON public.login_events FOR SELECT TO app_user USING ((EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = app.uid()) AND p.is_admin))));


--
-- Name: login_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.login_events ENABLE ROW LEVEL SECURITY;

--
-- Name: login_events login_insert_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY login_insert_own ON public.login_events FOR INSERT TO app_user WITH CHECK ((user_id = app.uid()));


--
-- Name: matches; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;

--
-- Name: matches matches_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY matches_delete ON public.matches FOR DELETE TO app_user USING (((app.uid() = profile_a) OR (app.uid() = profile_b)));


--
-- Name: matches matches_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY matches_select ON public.matches FOR SELECT TO app_user USING (((app.uid() = profile_a) OR (app.uid() = profile_b)));


--
-- Name: messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

--
-- Name: messages messages_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY messages_insert ON public.messages FOR INSERT TO app_user WITH CHECK (((sender_id = app.uid()) AND (EXISTS ( SELECT 1
   FROM public.matches m
  WHERE ((m.id = messages.match_id) AND ((app.uid() = m.profile_a) OR (app.uid() = m.profile_b))))) AND public.members_not_blocked(match_id)));


--
-- Name: messages messages_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY messages_select ON public.messages FOR SELECT TO app_user USING ((EXISTS ( SELECT 1
   FROM public.matches m
  WHERE ((m.id = messages.match_id) AND ((app.uid() = m.profile_a) OR (app.uid() = m.profile_b))))));


--
-- Name: notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: notifications notifications_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notifications_select ON public.notifications FOR SELECT TO app_user USING ((user_id = app.uid()));


--
-- Name: notifications notifications_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notifications_update ON public.notifications FOR UPDATE TO app_user USING ((user_id = app.uid()));


--
-- Name: photos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.photos ENABLE ROW LEVEL SECURITY;

--
-- Name: photos photos_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY photos_select ON public.photos FOR SELECT TO app_user USING (true);


--
-- Name: photos photos_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY photos_write ON public.photos TO app_user USING ((profile_id = app.uid())) WITH CHECK ((profile_id = app.uid()));


--
-- Name: profile_views; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profile_views ENABLE ROW LEVEL SECURITY;

--
-- Name: profile_views profile_views_none; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profile_views_none ON public.profile_views FOR SELECT USING (false);


--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_delete ON public.profiles FOR DELETE TO app_user USING ((id = app.uid()));


--
-- Name: profiles profiles_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_insert ON public.profiles FOR INSERT TO app_user WITH CHECK ((id = app.uid()));


--
-- Name: profiles profiles_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_select ON public.profiles FOR SELECT TO app_user USING (((id = app.uid()) OR (NOT is_banned)));


--
-- Name: profiles profiles_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_update ON public.profiles FOR UPDATE TO app_user USING ((id = app.uid()));


--
-- Name: provider_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.provider_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: provider_profiles provider_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY provider_select ON public.provider_profiles FOR SELECT TO app_user USING (true);


--
-- Name: provider_profiles provider_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY provider_write ON public.provider_profiles TO app_user USING ((profile_id = app.uid())) WITH CHECK ((profile_id = app.uid()));


--
-- Name: push_subscriptions push_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY push_all ON public.push_subscriptions TO app_user USING ((user_id = app.uid())) WITH CHECK ((user_id = app.uid()));


--
-- Name: push_subscriptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

--
-- Name: reports; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

--
-- Name: reports reports_admin_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY reports_admin_all ON public.reports FOR SELECT TO app_user USING ((EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = app.uid()) AND p.is_admin))));


--
-- Name: reports reports_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY reports_insert ON public.reports FOR INSERT TO app_user WITH CHECK ((reporter_id = app.uid()));


--
-- Name: reports reports_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY reports_select_own ON public.reports FOR SELECT TO app_user USING ((reporter_id = app.uid()));


--
-- Name: reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: reviews reviews_delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY reviews_delete ON public.reviews FOR DELETE TO app_user USING ((reviewer_id = app.uid()));


--
-- Name: reviews reviews_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY reviews_insert ON public.reviews FOR INSERT TO app_user WITH CHECK (((reviewer_id = app.uid()) AND public.can_review(reviewed_id)));


--
-- Name: reviews reviews_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY reviews_select ON public.reviews FOR SELECT TO app_user USING (true);


--
-- Name: reviews reviews_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY reviews_update ON public.reviews FOR UPDATE TO app_user USING ((reviewer_id = app.uid()));


--
-- Name: rooms; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;

--
-- Name: rooms rooms_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rooms_select ON public.rooms FOR SELECT TO app_user USING (true);


--
-- Name: rooms rooms_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY rooms_write ON public.rooms TO app_user USING ((provider_id = app.uid())) WITH CHECK ((provider_id = app.uid()));


--
-- Name: saved_searches saved_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY saved_all ON public.saved_searches TO app_user USING ((user_id = app.uid())) WITH CHECK ((user_id = app.uid()));


--
-- Name: saved_searches; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.saved_searches ENABLE ROW LEVEL SECURITY;

--
-- Name: seeker_profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.seeker_profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: seeker_profiles seeker_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY seeker_select ON public.seeker_profiles FOR SELECT TO app_user USING (true);


--
-- Name: seeker_profiles seeker_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY seeker_write ON public.seeker_profiles TO app_user USING ((profile_id = app.uid())) WITH CHECK ((profile_id = app.uid()));


--
-- Name: support_tickets support_admin_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY support_admin_update ON public.support_tickets FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = app.uid()) AND p.is_admin))));


--
-- Name: support_tickets support_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY support_insert ON public.support_tickets FOR INSERT WITH CHECK (((app.uid() = user_id) OR (user_id IS NULL)));


--
-- Name: support_tickets support_own_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY support_own_select ON public.support_tickets FOR SELECT USING (((app.uid() = user_id) OR (EXISTS ( SELECT 1
   FROM public.profiles p
  WHERE ((p.id = app.uid()) AND p.is_admin)))));


--
-- Name: support_tickets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;

--
-- Name: swipes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.swipes ENABLE ROW LEVEL SECURITY;

--
-- Name: swipes swipes_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY swipes_insert ON public.swipes FOR INSERT TO app_user WITH CHECK ((swiper_id = app.uid()));


--
-- Name: swipes swipes_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY swipes_select ON public.swipes FOR SELECT TO app_user USING (((swiper_id = app.uid()) OR (swiped_id = app.uid())));


--
-- Name: verification_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.verification_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: visits; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;

--
-- Name: visits visits_insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY visits_insert ON public.visits FOR INSERT TO app_user WITH CHECK (((proposer_id = app.uid()) AND (EXISTS ( SELECT 1
   FROM public.matches m
  WHERE ((m.id = visits.match_id) AND ((app.uid() = m.profile_a) OR (app.uid() = m.profile_b)))))));


--
-- Name: visits visits_select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY visits_select ON public.visits FOR SELECT TO app_user USING ((EXISTS ( SELECT 1
   FROM public.matches m
  WHERE ((m.id = visits.match_id) AND ((app.uid() = m.profile_a) OR (app.uid() = m.profile_b))))));


--
-- Name: visits visits_update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY visits_update ON public.visits FOR UPDATE TO app_user USING ((EXISTS ( SELECT 1
   FROM public.matches m
  WHERE ((m.id = visits.match_id) AND ((app.uid() = m.profile_a) OR (app.uid() = m.profile_b))))));


--
-- PostgreSQL database dump complete
--


