-- =====================================================================
-- BuscoRoomie · schema_v15.sql
-- Asistente de perfil con IA + chatbot de soporte
--
-- Contiene:
--   1. ai_usage        → límite diario de uso del asistente (en el servidor)
--   2. consume_ai_credit()  → RPC que gasta un crédito y dice si se permite
--   3. support_tickets → tickets creados desde el chatbot cuando escala
--   4. RPCs de admin para ver y resolver esos tickets
--   5. faq_misses      → preguntas que el chatbot NO supo responder
--                        (oro puro: te dice qué añadir al .txt)
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Uso diario de funciones de IA
-- ---------------------------------------------------------------------
create table if not exists ai_usage (
  user_id     uuid not null references profiles(id) on delete cascade,
  feature     text not null,
  day         date not null default (now() at time zone 'Europe/Madrid')::date,
  used        int  not null default 0,
  primary key (user_id, feature, day)
);

alter table ai_usage enable row level security;

drop policy if exists ai_usage_own on ai_usage;
create policy ai_usage_own on ai_usage
  for select using (auth.uid() = user_id);

-- Gasta un crédito si queda cupo. Devuelve true si se permite la llamada.
-- SECURITY DEFINER: el cliente no puede manipular el contador.
create or replace function consume_ai_credit(p_feature text, p_limit int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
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

-- Cuántos créditos le quedan hoy al usuario (para pintarlo en la interfaz)
create or replace function ai_credits_left(p_feature text, p_limit int)
returns int
language sql
security definer
set search_path = public
as $$
  select greatest(0, p_limit - coalesce((
    select used from ai_usage
     where user_id = auth.uid()
       and feature = p_feature
       and day = (now() at time zone 'Europe/Madrid')::date
  ), 0));
$$;

grant execute on function consume_ai_credit(text, int) to authenticated;
grant execute on function ai_credits_left(text, int)   to authenticated;

-- ---------------------------------------------------------------------
-- 2. Tickets de soporte (el chatbot escala aquí lo que no sabe)
-- ---------------------------------------------------------------------
do $$ begin
  create type support_status as enum ('open', 'in_review', 'answered', 'closed');
exception when duplicate_object then null; end $$;

create table if not exists support_tickets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references profiles(id) on delete set null,
  email       text not null,
  lang        text not null default 'es',
  subject     text not null,
  message     text not null,
  -- Últimas preguntas del usuario al bot, para que el equipo tenga contexto
  bot_context text,
  status      support_status not null default 'open',
  admin_notes text,
  resolved_by uuid references profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists support_tickets_status_idx on support_tickets (status, created_at desc);

alter table support_tickets enable row level security;

-- El usuario ve y crea los suyos; el admin lo ve todo
drop policy if exists support_own_select on support_tickets;
create policy support_own_select on support_tickets
  for select using (
    auth.uid() = user_id
    or exists (select 1 from profiles p where p.id = auth.uid() and p.is_admin)
  );

drop policy if exists support_insert on support_tickets;
create policy support_insert on support_tickets
  for insert with check (auth.uid() = user_id or user_id is null);

drop policy if exists support_admin_update on support_tickets;
create policy support_admin_update on support_tickets
  for update using (
    exists (select 1 from profiles p where p.id = auth.uid() and p.is_admin)
  );

-- Listado para el panel de administración
create or replace function admin_support_tickets(p_status text default null)
returns table (
  id uuid, user_id uuid, name text, email text, lang text,
  subject text, message text, bot_context text,
  status text, admin_notes text, created_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select t.id, t.user_id, p.name, t.email, t.lang,
         t.subject, t.message, t.bot_context,
         t.status::text, t.admin_notes, t.created_at
    from support_tickets t
    left join profiles p on p.id = t.user_id
   where exists (select 1 from profiles a where a.id = auth.uid() and a.is_admin)
     and (p_status is null or t.status::text = p_status)
   order by t.created_at desc
   limit 300;
$$;

create or replace function admin_set_support_ticket(
  p_id uuid, p_status text, p_notes text default null
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from profiles a where a.id = auth.uid() and a.is_admin) then
    raise exception 'solo administradores';
  end if;

  update support_tickets
     set status      = p_status::support_status,
         admin_notes = coalesce(p_notes, admin_notes),
         resolved_by = case when p_status in ('answered','closed') then auth.uid() else resolved_by end,
         resolved_at = case when p_status in ('answered','closed') then now() else resolved_at end
   where id = p_id;
end;
$$;

grant execute on function admin_support_tickets(text)             to authenticated;
grant execute on function admin_set_support_ticket(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 3. Preguntas que el chatbot no supo responder
--    Sirve para saber qué preguntas añadir al .txt. Sin datos personales.
-- ---------------------------------------------------------------------
create table if not exists faq_misses (
  id         bigserial primary key,
  question   text not null,
  lang       text not null default 'es',
  created_at timestamptz not null default now()
);

alter table faq_misses enable row level security;

drop policy if exists faq_misses_insert on faq_misses;
create policy faq_misses_insert on faq_misses
  for insert with check (true);

drop policy if exists faq_misses_admin on faq_misses;
create policy faq_misses_admin on faq_misses
  for select using (
    exists (select 1 from profiles p where p.id = auth.uid() and p.is_admin)
  );

-- Agrupadas y ordenadas por frecuencia: lo que más te preguntan y no sabes responder
create or replace function admin_faq_gaps()
returns table (question text, lang text, times bigint, last_seen timestamptz)
language sql
security definer
set search_path = public
as $$
  select lower(trim(question)) as question, lang, count(*) as times, max(created_at) as last_seen
    from faq_misses
   where exists (select 1 from profiles a where a.id = auth.uid() and a.is_admin)
     and created_at > now() - interval '90 days'
   group by 1, 2
   order by times desc, last_seen desc
   limit 100;
$$;

grant execute on function admin_faq_gaps() to authenticated;

-- ---------------------------------------------------------------------
-- 4. Aviso al contratar un plan: cómo usar el asistente de IA
--
--    Se dispara siempre que el plan pasa de 'free' a uno de pago, venga de
--    Stripe, del panel de administración o de un UPDATE manual.
-- ---------------------------------------------------------------------
alter type public.notification_type add value if not exists 'plan_activated';

create or replace function public.notify_plan_activated()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

drop trigger if exists profiles_notify_plan on public.profiles;
create trigger profiles_notify_plan
  after update of plan on public.profiles
  for each row execute function public.notify_plan_activated();

-- ---------------------------------------------------------------------
-- Listo. Siguiente paso: despliega la Edge Function del asistente
--   supabase functions deploy profile-assistant
--   supabase secrets set AI_API_KEY=... AI_BASE_URL=... AI_MODEL=...
-- Ver AI_SETUP.md para elegir proveedor (hay opciones gratuitas).
-- ---------------------------------------------------------------------
