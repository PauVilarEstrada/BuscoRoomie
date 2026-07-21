// Edge Function: recordatorios de uso 2 veces al día (13:00 y 21:00 España).
// Programada con pg_cron (ver ../README.md). Recibe { slot: "midday" | "night" }.
// Envía push a todos los usuarios con suscripción activa.
//
// Deploy: supabase functions deploy daily-reminders
import webpush from "https://esm.sh/web-push@3.6.7";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);
webpush.setVapidDetails(
  Deno.env.get("VAPID_SUBJECT") ?? "mailto:hola@buscoroomie.com",
  Deno.env.get("VAPID_PUBLIC_KEY")!,
  Deno.env.get("VAPID_PRIVATE_KEY")!
);

const MESSAGES = {
  midday: { title: "BuscoRoomie", body: "👀 Hay perfiles nuevos en tu zona. ¡Échales un ojo!", url: "/app/match" },
  night: { title: "BuscoRoomie", body: "🔥 ¿Sigues buscando piso? Te esperan nuevos matches", url: "/app/match" },
};

Deno.serve(async (req) => {
  const { slot = "midday" } = await req.json().catch(() => ({}));
  const msg = MESSAGES[slot as keyof typeof MESSAGES] ?? MESSAGES.midday;

  const { data: subs } = await admin.from("push_subscriptions").select("*");
  let sent = 0;
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(msg)
      );
      sent++;
    } catch (err) {
      if ((err as { statusCode?: number }).statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      }
    }
  }));

  return new Response(JSON.stringify({ slot, sent }), {
    headers: { "Content-Type": "application/json" },
  });
});
