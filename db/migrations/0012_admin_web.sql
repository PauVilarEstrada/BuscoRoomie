-- ---------------------------------------------------------------------------
-- 0012 · Admin: tickets del formulario público (nombre sin cuenta) y panel
-- de visitas web agregadas.
-- ---------------------------------------------------------------------------
create or replace function public.admin_support_tickets(p_status text default null)
returns table(id uuid, user_id uuid, name text, email text, lang text, subject text, message text,
              bot_context text, status text, admin_notes text, created_at timestamptz)
language sql security definer set search_path = public as $$
  select t.id, t.user_id, coalesce(p.name, t.contact_name), t.email, t.lang,
         t.subject, t.message, t.bot_context,
         t.status::text, t.admin_notes, t.created_at
    from support_tickets t
    left join profiles p on p.id = t.user_id
   where exists (select 1 from profiles a where a.id = app.uid() and a.is_admin)
     and (p_status is null or t.status::text = p_status)
   order by t.created_at desc
   limit 300;
$$;

create or replace function public.admin_web_stats(p_days int default 30)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  since date := (now() at time zone 'Europe/Madrid')::date - greatest(least(p_days, 365), 1);
begin
  perform public.assert_admin();
  return json_build_object(
    'daily', coalesce((select json_agg(x order by x.day) from (
      select day, sum(views)::int as views from app.web_stats where day >= since group by day) x), '[]'::json),
    'paths', coalesce((select json_agg(x) from (
      select path, sum(views)::int as views from app.web_stats where day >= since group by path order by 2 desc limit 15) x), '[]'::json),
    'referrers', coalesce((select json_agg(x) from (
      select case when referrer = '' then '(directo)' else referrer end as referrer, sum(views)::int as views
        from app.web_stats where day >= since group by 1 order by 2 desc limit 10) x), '[]'::json),
    'devices', coalesce((select json_agg(x) from (
      select device, sum(views)::int as views from app.web_stats where day >= since group by device order by 2 desc) x), '[]'::json),
    'langs', coalesce((select json_agg(x) from (
      select lang, sum(views)::int as views from app.web_stats where day >= since group by lang order by 2 desc) x), '[]'::json)
  );
end $$;

revoke all on function public.admin_web_stats(int) from public;
grant execute on function public.admin_web_stats(int) to authenticated;
