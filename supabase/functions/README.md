# Edge Functions de BuscoRoomie

Estas funciones cubren lo que necesita claves/servidor y **no funciona en local sin desplegarlas**. Se despliegan con la CLI de Supabase:

```bash
supabase functions deploy send-push
supabase functions deploy send-email
supabase functions deploy daily-reminders
supabase functions deploy send-sms
supabase functions deploy stripe-checkout
supabase functions deploy stripe-webhook
supabase functions deploy moderate-image
```

Secretos (en el dashboard de Supabase → Edge Functions → Secrets, o `supabase secrets set`):

| Secreto | Para |
|---|---|
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Push (genera el par con `npx web-push generate-vapid-keys`) |
| `RESEND_API_KEY` | Emails transaccionales |
| `TWILIO_SID`, `TWILIO_TOKEN`, `TWILIO_FROM` | SMS de verificación |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_*` | Suscripciones |
| `MODERATION_API_KEY` | Moderación de imágenes |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Acceso a la BD desde las funciones |

La clave pública VAPID también va en el `.env` del frontend como `VITE_VAPID_PUBLIC_KEY`.

## Automatizar (webhooks y cron)

- **Push/emails por evento**: crea un *Database Webhook* (Supabase → Database → Webhooks) sobre `INSERT` en `public.notifications` que llame a `send-push` y `send-email`.
- **Recordatorios 13:00 y 21:00 (hora de España)**: programa `daily-reminders` con `pg_cron`. En UTC son las 11:00 y 19:00 (horario de verano) — ajusta según corresponda:

```sql
-- Requiere las extensiones pg_cron y pg_net habilitadas
select cron.schedule('reminder-mediodia', '0 11 * * *', $$
  select net.http_post(
    url := 'https://TU-PROYECTO.functions.supabase.co/daily-reminders',
    headers := '{"Authorization":"Bearer TU_SERVICE_ROLE_KEY","Content-Type":"application/json"}'::jsonb,
    body := '{"slot":"midday"}'::jsonb
  );
$$);

select cron.schedule('reminder-noche', '0 19 * * *', $$
  select net.http_post(
    url := 'https://TU-PROYECTO.functions.supabase.co/daily-reminders',
    headers := '{"Authorization":"Bearer TU_SERVICE_ROLE_KEY","Content-Type":"application/json"}'::jsonb,
    body := '{"slot":"night"}'::jsonb
  );
$$);
```

## Anti-bots

Activa **hCaptcha** o **Cloudflare Turnstile** en Supabase → Authentication → Bot & Abuse Protection, y añade el widget en el registro con la clave pública. Complementa con los límites por IP que Supabase aplica de serie.
