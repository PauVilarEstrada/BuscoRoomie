-- ---------------------------------------------------------------------------
-- 0011 · Idioma del usuario (correos y avisos en su idioma), formulario de
-- contacto público y analítica propia de visitas (sin cookies ni IP).
-- ---------------------------------------------------------------------------
alter table app.users add column if not exists lang text not null default 'es';
do $$ begin
  alter table app.users add constraint users_lang_check check (lang in ('es', 'ca', 'en', 'fr', 'it'));
exception when duplicate_object then null; end $$;

-- Origen del ticket: el formulario público de contacto o el chat de ayuda.
alter table public.support_tickets add column if not exists source text not null default 'chat';
alter table public.support_tickets add column if not exists contact_name text;

-- Visitas agregadas por día: sin identificadores, sin IP, sin cookies.
create table if not exists app.web_stats (
  day        date not null,
  path       text not null,
  referrer   text not null default '',
  device     text not null default 'desktop' check (device in ('mobile', 'tablet', 'desktop')),
  lang       text not null default 'es',
  country    text not null default '',
  views      integer not null default 0,
  primary key (day, path, referrer, device, lang, country)
);
create index if not exists web_stats_day_idx on app.web_stats(day desc);

create or replace function app.add_web_view(p_path text, p_referrer text, p_device text, p_lang text, p_country text)
returns void language sql as $$
  insert into app.web_stats as w (day, path, referrer, device, lang, country, views)
  values ((now() at time zone 'Europe/Madrid')::date, p_path, p_referrer, p_device, p_lang, p_country, 1)
  on conflict (day, path, referrer, device, lang, country) do update set views = w.views + 1
$$;
