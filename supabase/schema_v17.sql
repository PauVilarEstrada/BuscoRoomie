-- =====================================================================
-- BuscoRoomie · schema_v17.sql
-- Inicios de chat: ventana rodante de 24 h (no el reinicio fijo de las 11:00)
--
-- Los LIKES y SUPER LIKES siguen reiniciándose a las 11:00 (hora de España).
-- Los INICIOS DE CHAT pasan a contarse en las últimas 24 horas: cada plaza se
-- libera 24 h después de haberla usado. Así, "desde tu primer inicio de chat,
-- cuentan 24 horas para volver a tener ese hueco".
--
-- Un "inicio de chat" solo se cuenta cuando ABRES una conversación NUEVA con
-- alguien (matches.source = 'direct', started_by = tú). Si ya hablabais o si
-- es la otra persona quien te escribe, no consume nada de tu cupo.
-- =====================================================================

-- ---------- start_direct_conversation con ventana de 24 h ----------
create or replace function public.start_direct_conversation(target uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  a uuid := least(auth.uid(), target);
  b uuid := greatest(auth.uid(), target);
  conv_id uuid;
  lim int;
begin
  if auth.uid() = target then
    raise exception 'No puedes abrir un chat contigo mismo';
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = auth.uid() and blocked_id = target)
       or (blocker_id = target and blocked_id = auth.uid())
  ) then
    raise exception 'Conversacion no disponible';
  end if;

  select id into conv_id from public.matches where profile_a = a and profile_b = b;
  if conv_id is not null then
    return conv_id; -- ya existía: no consume límite
  end if;

  -- Límite: inicios de chat en las ÚLTIMAS 24 HORAS (ventana rodante)
  select chats into lim from public.plan_limits(
    (select plan from public.profiles where id = auth.uid())
  );
  if (
    select count(*) from public.matches
    where started_by = auth.uid() and source = 'direct'
      and created_at >= now() - interval '24 hours'
  ) >= lim then
    raise exception 'limite diario de chats alcanzado';
  end if;

  insert into public.matches (profile_a, profile_b, source, started_by)
  values (a, b, 'direct', auth.uid()) returning id into conv_id;
  insert into public.notifications (user_id, actor_id, type, payload)
  values (target, auth.uid(), 'direct_request', jsonb_build_object('match_id', conv_id));
  return conv_id;
end $$;

-- ---------- get_usage con la nueva ventana para chats ----------
create or replace function public.get_usage()
returns json
language plpgsql security definer set search_path = public stable as $$
declare
  p public.plan_tier;
  lk int; ch int; su int; ads boolean;
  used_likes int; used_chats int; used_supers int;
  w timestamptz := public.daily_window_start();          -- 11:00 para likes/supers
  chat_from timestamptz := now() - interval '24 hours';  -- 24 h rodantes para chats
  oldest_chat timestamptz;
begin
  select plan into p from public.profiles where id = auth.uid();
  select likes, chats, supers, no_ads into lk, ch, su, ads from public.plan_limits(p);

  select count(*) into used_likes from public.swipes
    where swiper_id = auth.uid() and liked and not is_super and created_at >= w;
  select count(*) into used_supers from public.swipes
    where swiper_id = auth.uid() and is_super and created_at >= w;

  -- Inicios de chat en las últimas 24 h + cuándo se libera la plaza más antigua
  select count(*), min(created_at) into used_chats, oldest_chat
    from public.matches
   where started_by = auth.uid() and source = 'direct'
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

grant execute on function public.start_direct_conversation(uuid) to authenticated;
grant execute on function public.get_usage() to authenticated;
