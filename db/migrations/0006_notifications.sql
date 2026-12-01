-- ============================================================================
-- 0006 · Entrega de notificaciones (push y correo), recordatorios y resúmenes
-- ============================================================================

-- Momento en que una notificación se entregó por push/correo (null = pendiente)
alter table public.notifications add column if not exists delivered_at timestamptz;
create index if not exists notifications_pending_idx on public.notifications(created_at) where delivered_at is null;

-- Notificaciones antiguas: se dan por entregadas (no enviar avisos atrasados)
update public.notifications set delivered_at = coalesce(delivered_at, created_at);

-- Nuevos tipos (se usan a partir de la migración 0007)
alter type public.notification_type add value if not exists 'visit_reminder';
alter type public.notification_type add value if not exists 'visit_update';
alter type public.notification_type add value if not exists 'listing_verified';
alter type public.notification_type add value if not exists 'squad_invite';
alter type public.notification_type add value if not exists 'weekly_summary';

-- Recordatorios de visita
alter table public.visits add column if not exists reminded_at timestamptz;

-- Control de correos periódicos
create table if not exists app.mail_state (
  user_id          uuid primary key references app.users(id) on delete cascade,
  weekly_sent_at   timestamptz
);
