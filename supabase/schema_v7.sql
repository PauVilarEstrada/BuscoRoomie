-- ============================================================
-- BuscoRoomie · Migración v7 (Chat grupal, No molestar, Presencia)
-- Ejecutar DESPUÉS de schema.sql … schema_v6.sql.
--
-- Incluye:
--  · Chat grupal para la modalidad "Busco grupo" (multi-persona)
--  · Invitación a un grupo mediante enlace con token
--  · Modo "No molestar" para notificaciones
--  · Estado de actividad (activo ahora / recientemente)
-- ============================================================

-- ---------- MODO NO MOLESTAR ----------
alter table public.profiles add column if not exists dnd boolean not null default false;
alter table public.profiles add column if not exists dnd_until timestamptz;

-- ¿El usuario tiene silenciadas las notificaciones ahora mismo?
create or replace function public.is_dnd(uid uuid)
returns boolean language sql stable as $$
  select coalesce(dnd, false) or coalesce(dnd_until > now(), false)
  from public.profiles where id = uid;
$$;

-- ---------- PRESENCIA / ACTIVIDAD ----------
-- last_active_at ya existe (v3). Refréscalo desde el cliente al abrir/enfocar.
create or replace function public.touch_active()
returns void language sql security definer set search_path = public as $$
  update public.profiles set last_active_at = now() where id = auth.uid();
$$;

-- ============================================================
-- CHAT GRUPAL
-- ============================================================
create table if not exists public.group_chats (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id  uuid not null references public.group_chats (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists group_members_user_idx on public.group_members (user_id);

create table if not exists public.group_messages (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.group_chats (id) on delete cascade,
  sender_id  uuid not null references public.profiles (id) on delete cascade,
  content    text not null default '',
  image_path text,
  created_at timestamptz not null default now(),
  check (length(content) <= 2000 and (length(content) >= 1 or image_path is not null))
);
create index if not exists group_messages_idx on public.group_messages (group_id, created_at);

create table if not exists public.group_invites (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references public.group_chats (id) on delete cascade,
  token      text not null unique,
  created_by uuid not null references public.profiles (id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

alter table public.group_chats    enable row level security;
alter table public.group_members  enable row level security;
alter table public.group_messages enable row level security;
alter table public.group_invites  enable row level security;

-- Helper sin recursión de RLS
create or replace function public.is_group_member(gid uuid, uid uuid default auth.uid())
returns boolean language sql security definer set search_path = public stable as $$
  select exists (select 1 from public.group_members where group_id = gid and user_id = uid);
$$;

-- Políticas: solo los miembros ven y escriben en su grupo
create policy "gc_select" on public.group_chats
  for select to authenticated using (public.is_group_member(id));
create policy "gm_select" on public.group_members
  for select to authenticated using (public.is_group_member(group_id));
create policy "gmsg_select" on public.group_messages
  for select to authenticated using (public.is_group_member(group_id));
create policy "gmsg_insert" on public.group_messages
  for insert to authenticated
  with check (sender_id = auth.uid() and public.is_group_member(group_id));
create policy "ginv_select" on public.group_invites
  for select to authenticated using (public.is_group_member(group_id));

-- Realtime para el chat grupal
alter publication supabase_realtime add table public.group_messages;

-- ---------- RPCs ----------
-- Crear un grupo (el creador queda como owner y primer miembro)
create or replace function public.create_group(p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid;
begin
  insert into public.group_chats (name, owner_id) values (p_name, auth.uid()) returning id into gid;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid());
  return gid;
end $$;

-- Generar un enlace de invitación (token). Solo miembros.
create or replace function public.create_group_invite(p_group uuid)
returns text language plpgsql security definer set search_path = public as $$
declare tok text;
begin
  if not public.is_group_member(p_group) then
    raise exception 'Solo los miembros pueden invitar';
  end if;
  tok := encode(gen_random_bytes(9), 'base64');
  tok := replace(replace(replace(tok, '/', '_'), '+', '-'), '=', '');
  insert into public.group_invites (group_id, token, created_by) values (p_group, tok, auth.uid());
  return tok;
end $$;

-- Datos públicos mínimos de una invitación (para la pantalla de "unirse")
create or replace function public.get_invite(p_token text)
returns json language plpgsql security definer set search_path = public stable as $$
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

-- Unirse a un grupo con un token válido
create or replace function public.join_group(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare gid uuid; exp timestamptz;
begin
  select group_id, expires_at into gid, exp from public.group_invites where token = p_token;
  if gid is null then raise exception 'Invitación no válida'; end if;
  if exp < now() then raise exception 'La invitación ha caducado'; end if;
  insert into public.group_members (group_id, user_id) values (gid, auth.uid())
    on conflict do nothing;
  return gid;
end $$;

-- Salir de un grupo
create or replace function public.leave_group(p_group uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.group_members where group_id = p_group and user_id = auth.uid();
$$;

-- Mis grupos con el último mensaje y nº de miembros
create or replace function public.my_groups()
returns json language sql security definer set search_path = public stable as $$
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

-- Miembros de un grupo (para la cabecera del chat)
create or replace function public.group_members_list(p_group uuid)
returns json language sql security definer set search_path = public stable as $$
  select coalesce(json_agg(json_build_object(
    'id', p.id, 'name', p.name, 'photos',
    (select coalesce(json_agg(ph), '[]'::json) from public.photos ph where ph.profile_id = p.id)
  )), '[]'::json)
  from public.group_members m join public.profiles p on p.id = m.user_id
  where m.group_id = p_group and public.is_group_member(p_group);
$$;
