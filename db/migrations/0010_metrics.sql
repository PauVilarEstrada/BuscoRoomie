-- ---------------------------------------------------------------------------
-- 0010 · Latencia por endpoint (agregada por hora, sin servicios externos).
-- Histograma en milisegundos: <50, <100, <200, <500, <1000, <2000, ≥2000.
-- ---------------------------------------------------------------------------
create table if not exists app.request_metrics (
  route     text not null,
  hour      timestamptz not null,
  count     integer not null default 0,
  errors    integer not null default 0,
  total_ms  bigint not null default 0,
  max_ms    integer not null default 0,
  buckets   integer[] not null default '{0,0,0,0,0,0,0}',
  primary key (route, hour)
);
create index if not exists request_metrics_hour_idx on app.request_metrics(hour desc);

-- Suma un lote de mediciones (JSON) a las filas por ruta y hora.
create or replace function app.add_request_metrics(p_batch jsonb) returns void
language plpgsql as $$
declare r jsonb;
begin
  for r in select * from jsonb_array_elements(p_batch) loop
    insert into app.request_metrics as m (route, hour, count, errors, total_ms, max_ms, buckets)
    values (r->>'route', (r->>'hour')::timestamptz, (r->>'count')::int, (r->>'errors')::int, (r->>'total_ms')::bigint,
            (r->>'max_ms')::int, array(select jsonb_array_elements_text(r->'buckets')::int))
    on conflict (route, hour) do update set
      count = m.count + excluded.count,
      errors = m.errors + excluded.errors,
      total_ms = m.total_ms + excluded.total_ms,
      max_ms = greatest(m.max_ms, excluded.max_ms),
      buckets = array(select coalesce(m.buckets[i], 0) + coalesce(excluded.buckets[i], 0) from generate_series(1, 7) i);
  end loop;
end $$;
