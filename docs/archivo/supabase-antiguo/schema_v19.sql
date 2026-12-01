-- =====================================================================
-- BuscoRoomie · schema_v19.sql
-- Nuevo valor del enum de planes: "Lite".
--
-- IMPORTANTE: este archivo SOLO añade el valor al enum, y nada más. Postgres
-- no permite USAR un valor de enum recién añadido en la misma transacción, y
-- las funciones SQL validan su cuerpo al crearse. Por eso el nuevo valor se
-- añade aquí (queda confirmado) y las funciones que lo usan van en schema_v20.
-- Ejecuta este archivo, y DESPUÉS schema_v20.sql.
-- =====================================================================

alter type public.plan_tier add value if not exists 'lite';
