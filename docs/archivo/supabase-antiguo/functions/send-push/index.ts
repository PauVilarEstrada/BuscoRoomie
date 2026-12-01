// Edge Function: envía notificaciones push (Web Push + VAPID).
// Disparada por un Database Webhook sobre INSERT en public.notifications,
// o invocada manualmente con { user_id, title, body, url }.
//
// Deploy: supabase functions deploy send-push
// Secretos: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT,
//           SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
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

const TEXT: Record<string, string> = {
  like_received: "❤️ Alguien te ha dado like — descubre quién",
  new_match: "🎉 ¡Nuevo match! Ya podéis hablar",
  new_message: "💬 Tienes un mensaje nuevo",
  direct_request: "👋 Alguien ha iniciado un chat contigo",
};

Deno.serve(async (req) => {
  const payload = await req.json();
  // Formato Database Webhook: { record: {...notification} }
  const n = payload.record ?? payload;
  const userId = n.user_id;
  const isSuper = n.payload?.super === true || n.payload?.super === "true";
  const title = "BuscoRoomie";
  const body = isSuper && n.type === "like_received"
    ? "⭐ ¡Alguien te ha dado un SUPER like!"
    : (TEXT[n.type] ?? "Tienes novedades");
  const url = n.payload?.match_id ? `/app/messages/${n.payload.match_id}` : "/app/match";

  const { data: subs } = await admin
    .from("push_subscriptions")
    .select("*")
    .eq("user_id", userId);

  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify({ title, body, url })
      );
    } catch (err) {
      // 410/404 => suscripción caducada: la borramos
      if ((err as { statusCode?: number }).statusCode === 410) {
        await admin.from("push_subscriptions").delete().eq("endpoint", s.endpoint);
      }
    }
  }));

  return new Response(JSON.stringify({ sent: subs?.length ?? 0 }), {
    headers: { "Content-Type": "application/json" },
  });
});
