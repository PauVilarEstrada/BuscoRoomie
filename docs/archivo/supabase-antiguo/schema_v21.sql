-- =====================================================================
-- BuscoRoomie · schema_v20.sql
-- Notas de voz en el chat (audios)
--
-- Añade una columna audio_path a los mensajes. El audio se guarda en el bucket
-- 'photos' (privado del propio remitente) como el resto de adjuntos del chat.
-- La traducción NO aplica a los audios (solo a mensajes de texto).
-- =====================================================================

alter table public.messages add column if not exists audio_path text;
alter table public.messages add column if not exists audio_secs int;

-- Un mensaje es válido si tiene texto, imagen o audio.
alter table public.messages drop constraint if exists messages_content_check;
alter table public.messages add constraint messages_content_check
  check (
    length(content) <= 2000
    and (length(content) >= 1 or image_path is not null or audio_path is not null)
  );
