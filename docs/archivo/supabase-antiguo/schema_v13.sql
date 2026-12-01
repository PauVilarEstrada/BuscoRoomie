-- ============================================================
-- BuscoRoomie · Migración v13 (Correcciones de negocio y admin)
-- Ejecutar DESPUÉS de schema.sql … schema_v12.sql.
--
-- · Boost limitado a planes de pago (1 al día) → la ventaja tiene sentido
-- · Reseñas solo entre personas con match o conversación
-- · Notificación al solicitante cuando aceptan/rechazan su solicitud
-- · Admin: acceso al documento de identidad y series temporales para gráficas
-- ============================================================

-- ---------- BOOST: SOLO PLANES DE PAGO, 1 AL DÍA ----------
alter table public.profiles add column if not exists boost_used_at timestamptz;

create or replace function public.activate_boost()
returns timestamptz language plpgsql security definer set search_path = public as $$
declare last_use timestamptz;
begin
  if public.effective_plan(auth.uid()) = 'free' then
    raise exception 'boost solo para planes de pago';
  end if;
  select boost_used_at into last_use from public.profiles where id = auth.uid();
  if last_use is not null and last_use >= public.daily_window_start() then
    raise exception 'ya has usado el boost de hoy';
  end if;
  update public.profiles
    set boost_until = now() + interval '30 minutes', boost_used_at = now()
    where id = auth.uid();
  return now() + interval '30 minutes';
end $$;

-- Estado del boost para la UI
create or replace function public.get_boost_state()
returns json language plpgsql security definer set search_path = public stable as $$
declare p record;
begin
  select boost_until, boost_used_at into p from public.profiles where id = auth.uid();
  return json_build_object(
    'paying', public.effective_plan(auth.uid()) <> 'free',
    'active_until', p.boost_until,
    'used_today', (p.boost_used_at is not null and p.boost_used_at >= public.daily_window_start())
  );
end $$;

-- ---------- RESEÑAS: SOLO CON MATCH O CONVERSACIÓN ----------
-- Igual criterio que para bloquear: tiene que haber relación previa.
-- (Denunciar/reportar sigue siendo siempre posible.)
create or replace function public.can_review(target uuid)
returns boolean language sql security definer set search_path = public stable as $$
  select exists (
    select 1 from public.matches m
    where (m.profile_a = auth.uid() and m.profile_b = target)
       or (m.profile_b = auth.uid() and m.profile_a = target)
  );
$$;

drop policy if exists "reviews_insert" on public.reviews;
create policy "reviews_insert" on public.reviews
  for insert to authenticated
  with check (reviewer_id = auth.uid() and public.can_review(reviewed_id));

-- ---------- SOLICITUDES: AVISAR AL SOLICITANTE ----------
alter type public.notification_type add value if not exists 'application_update';

create or replace function public.notify_application_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status and new.status <> 'pending' then
    insert into public.notifications (user_id, actor_id, type, payload)
    values (new.applicant_id, new.provider_id, 'application_update',
            jsonb_build_object('status', new.status, 'provider_id', new.provider_id));
  end if;
  return new;
end $$;

drop trigger if exists applications_notify_status on public.applications;
create trigger applications_notify_status after update on public.applications
  for each row execute function public.notify_application_status();

-- ---------- ADMIN: VER DOCUMENTOS DE IDENTIDAD ----------
drop policy if exists "docs_admin_read" on storage.objects;
create policy "docs_admin_read" on storage.objects for select to authenticated
  using (
    bucket_id = 'documents'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin)
  );

-- Devuelve una URL firmada para que el admin vea el documento desde la app
create or replace function public.admin_id_doc_path(p_user uuid)
returns text language plpgsql security definer set search_path = public stable as $$
begin
  perform public.assert_admin();
  return (select id_doc_path from public.profiles where id = p_user);
end $$;

-- ---------- ADMIN: SERIES TEMPORALES PARA GRÁFICAS ----------
create or replace function public.admin_timeseries(p_days int default 30)
returns json language plpgsql security definer set search_path = public stable as $$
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

-- Distribución por plan y por rol (para gráficas de tarta)
create or replace function public.admin_distribution()
returns json language plpgsql security definer set search_path = public stable as $$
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
