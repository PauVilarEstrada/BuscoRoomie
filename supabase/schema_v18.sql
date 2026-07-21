-- =====================================================================
-- BuscoRoomie · schema_v18.sql
-- Ventaja EXCLUSIVA del plan Pro: "Quién ha visitado tu perfil"
--
-- Registramos cada visita a un perfil (una por visitante y día). Solo los
-- usuarios PRO pueden ver la lista de quién les ha visitado; el resto ve el
-- número y un aviso de que es una función Pro (gancho de conversión).
-- =====================================================================

create table if not exists public.profile_views (
  viewer_id  uuid not null references public.profiles(id) on delete cascade,
  viewed_id  uuid not null references public.profiles(id) on delete cascade,
  day        date not null default (now() at time zone 'Europe/Madrid')::date,
  viewed_at  timestamptz not null default now(),
  primary key (viewer_id, viewed_id, day),
  check (viewer_id <> viewed_id)
);

create index if not exists profile_views_viewed_idx on public.profile_views (viewed_id, viewed_at desc);

alter table public.profile_views enable row level security;

-- Nadie lee esta tabla directamente; se accede por RPCs con control de plan.
drop policy if exists profile_views_none on public.profile_views;
create policy profile_views_none on public.profile_views
  for select using (false);

-- Registrar una visita (upsert por visitante/visitado/día).
create or replace function public.record_profile_view(p_target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or auth.uid() = p_target then return; end if;
  insert into public.profile_views (viewer_id, viewed_id)
  values (auth.uid(), p_target)
  on conflict (viewer_id, viewed_id, day)
  do update set viewed_at = now();
end;
$$;

-- Nº de visitantes únicos en los últimos 30 días (lo ve cualquiera).
create or replace function public.my_visitor_count()
returns int
language sql
security definer
set search_path = public
as $$
  select count(distinct viewer_id)::int
    from public.profile_views
   where viewed_id = auth.uid()
     and viewed_at > now() - interval '30 days';
$$;

-- Lista de visitantes: SOLO plan Pro. Para el resto devuelve vacío.
create or replace function public.my_visitors()
returns table (id uuid, name text, location text, role text, last_visit timestamptz)
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.effective_plan(auth.uid()) <> 'pro' then
    return;  -- función exclusiva de Pro
  end if;
  return query
    select p.id, p.name, p.location, p.role::text, max(v.viewed_at) as last_visit
      from public.profile_views v
      join public.profiles p on p.id = v.viewer_id
     where v.viewed_id = auth.uid()
       and v.viewed_at > now() - interval '30 days'
       and not p.is_banned
     group by p.id, p.name, p.location, p.role
     order by last_visit desc
     limit 100;
end;
$$;

grant execute on function public.record_profile_view(uuid) to authenticated;
grant execute on function public.my_visitor_count()        to authenticated;
grant execute on function public.my_visitors()             to authenticated;
