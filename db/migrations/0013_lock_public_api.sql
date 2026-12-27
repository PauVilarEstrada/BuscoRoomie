-- La aplicación solo usa la base de datos desde su API. Supabase concede por
-- defecto permisos a anon y authenticated (los de la clave pública que recibe
-- el navegador) y Postgres deja ejecutar funciones nuevas a cualquiera: se
-- retira todo. Las migraciones futuras deben revocar sus funciones a public.
revoke all on all functions in schema public from public;
grant execute on all functions in schema public to app_user;

do $$
declare r text;
begin
  foreach r in array array['anon', 'authenticated'] loop
    if exists (select 1 from pg_roles where rolname = r) then
      execute format('revoke all on all tables in schema public from %I', r);
      execute format('revoke all on all sequences in schema public from %I', r);
      execute format('revoke all on all functions in schema public from %I', r);
      execute format('alter default privileges in schema public revoke all on tables from %I', r);
      execute format('alter default privileges in schema public revoke all on sequences from %I', r);
      execute format('alter default privileges in schema public revoke all on functions from %I', r);
    end if;
  end loop;
end $$;
