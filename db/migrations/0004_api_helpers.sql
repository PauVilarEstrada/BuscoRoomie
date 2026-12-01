-- ============================================================================
-- 0004 · Funciones de apoyo para la API y modo "todo gratis"
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Tarjeta de perfil en JSON con sus datos de rol y fotos.
-- Se ejecuta como app_user (security invoker): el RLS de cada tabla se aplica.
-- Para perfiles ajenos se eliminan los campos privados (teléfono, documento,
-- preferencias internas…), que antes cualquier usuario podía leer.
-- ---------------------------------------------------------------------------
create or replace function public.profile_card(p_id uuid)
returns jsonb language sql stable set search_path = public, extensions as $$
  select
    (to_jsonb(p) - case when p.id = app.uid() then array[]::text[] else array[
        'phone', 'id_doc_path', 'referred_by', 'referral_code', 'plan_period', 'plan_renews_at',
        'dnd', 'dnd_until', 'weekly_email', 'notify_likes', 'notify_messages', 'notify_alerts',
        'passports_left', 'passport_refilled_at', 'passport_city', 'name_changed_at',
        'partner_id', 'is_root_admin', 'boost_used_at', 'is_admin', 'is_banned'
      ] end)
    || jsonb_build_object(
      'seeker_profiles',   (select to_jsonb(s) from public.seeker_profiles s where s.profile_id = p.id),
      'provider_profiles', (select to_jsonb(v) from public.provider_profiles v where v.profile_id = p.id),
      'group_profiles',    (select to_jsonb(g) from public.group_profiles g where g.profile_id = p.id),
      'photos', coalesce((
        select jsonb_agg(to_jsonb(ph) - 'ahash' order by ph.kind, ph.position, ph.created_at)
          from public.photos ph where ph.profile_id = p.id
      ), '[]'::jsonb)
    )
  from public.profiles p
  where p.id = p_id
$$;
grant execute on function public.profile_card(uuid) to app_user;

-- Vista mínima de un perfil (para chats, listas…)
create or replace function public.profile_mini(p_id uuid)
returns jsonb language sql stable set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'last_active_at', p.last_active_at,
    'id_verified', p.id_verified, 'role', p.role,
    'photos', coalesce((
      select jsonb_agg(jsonb_build_object('id', ph.id, 'storage_path', ph.storage_path, 'kind', ph.kind,
                                          'is_avatar', ph.is_avatar, 'position', ph.position)
                       order by ph.is_avatar desc, ph.position)
        from public.photos ph where ph.profile_id = p.id and ph.kind = 'person'
    ), '[]'::jsonb)
  )
  from public.profiles p where p.id = p_id
$$;
grant execute on function public.profile_mini(uuid) to app_user;

-- ---------------------------------------------------------------------------
-- Modo gratuito: mientras no haya planes de pago, todo el mundo tiene todas
-- las funciones. Los límites diarios se mantienen como protección anti-spam.
-- Para volver a planes de pago basta con restaurar effective_plan.
-- ---------------------------------------------------------------------------
create or replace function public.effective_plan(uid uuid)
returns public.plan_tier language sql stable as $$
  select 'pro'::public.plan_tier where uid is not null
$$;

create or replace function public.plan_limits(p public.plan_tier)
returns table(likes integer, chats integer, supers integer, no_ads boolean)
language sql immutable as $$
  select v.likes, v.chats, v.supers, v.no_ads from (values
    ('free'::public.plan_tier, 100, 30, 5, false),
    ('lite'::public.plan_tier, 100, 30, 5, false),
    ('plus'::public.plan_tier, 100, 30, 5, false),
    ('pro'::public.plan_tier,  100, 30, 5, false)
  ) v(plan, likes, chats, supers, no_ads)
  where v.plan = p;
$$;

-- ---------------------------------------------------------------------------
-- Administración de cuentas (solo desde la API tras comprobar is_admin)
-- ---------------------------------------------------------------------------
create or replace function app.is_admin(p_uid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin and not is_banned from public.profiles where id = p_uid), false)
$$;

-- Los administradores no tienen perfil de roomie, pero sí una fila mínima en
-- profiles (is_admin = true) para que las funciones de admin existentes los
-- reconozcan. Se crea con la función de alta de admin (scripts/seed-admin).

-- ---------------------------------------------------------------------------
-- Caché de geocodificación (la API consulta OpenStreetMap una sola vez por
-- dirección y nunca expone la IP del usuario a terceros).
-- ---------------------------------------------------------------------------
create table if not exists app.geocode_cache (
  query       text primary key,
  lat         double precision,
  lng         double precision,
  created_at  timestamptz not null default now()
);
