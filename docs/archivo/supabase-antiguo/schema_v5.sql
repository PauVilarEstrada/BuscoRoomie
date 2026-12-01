-- ============================================================
-- BuscoRoomie · Migración v5 (Super Like)
-- Ejecutar DESPUÉS de schema.sql … schema_v4.sql.
-- Regla: 1 Super Like al día para TODO EL MUNDO (también premium).
-- El contador se reinicia cada día a las 11:00 (hora de España).
-- ============================================================

alter table public.swipes add column if not exists is_super boolean not null default false;

-- ---------- VENTANA DIARIA QUE EMPIEZA A LAS 11:00 (Europe/Madrid) ----------
-- Devuelve el instante (timestamptz) del último "hoy a las 11:00" en España.
-- Si aún no son las 11:00, la ventana empezó ayer a las 11:00.
create or replace function public.superlike_window_start()
returns timestamptz
language sql stable as $$
  select case
    when (now() at time zone 'Europe/Madrid')
         >= (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '11 hours')
      then (date_trunc('day', now() at time zone 'Europe/Madrid') + interval '11 hours')
             at time zone 'Europe/Madrid'
    else (date_trunc('day', now() at time zone 'Europe/Madrid') - interval '1 day' + interval '11 hours')
           at time zone 'Europe/Madrid'
  end;
$$;

-- ---------- LÍMITE: 1 SUPER LIKE POR VENTANA ----------
create or replace function public.enforce_superlike_limit()
returns trigger language plpgsql as $$
begin
  if new.is_super then
    if exists (
      select 1 from public.swipes
      where swiper_id = new.swiper_id
        and is_super
        and created_at >= public.superlike_window_start()
    ) then
      raise exception 'limite diario de superlikes alcanzado';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists swipes_superlike_limit on public.swipes;
create trigger swipes_superlike_limit before insert on public.swipes
  for each row execute function public.enforce_superlike_limit();

-- Super likes restantes hoy (0 o 1) y a qué hora se reinicia
create or replace function public.get_superlikes_remaining()
returns int
language sql security definer set search_path = public stable as $$
  select case when exists (
    select 1 from public.swipes
    where swiper_id = auth.uid()
      and is_super
      and created_at >= public.superlike_window_start()
  ) then 0 else 1 end;
$$;

-- ---------- NOTIFICACIÓN: marcar cuando es un SUPER like ----------
-- Reemplaza la función de v2 para incluir is_super en el payload.
create or replace function public.notify_on_like()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.liked then
    insert into public.notifications (user_id, actor_id, type, payload)
    values (new.swiped_id, new.swiper_id, 'like_received',
            jsonb_build_object('origin', new.origin, 'super', new.is_super));
  end if;
  return new;
end $$;
