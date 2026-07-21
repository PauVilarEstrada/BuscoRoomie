// Edge Function: emails transaccionales (Resend) para match/mensaje/like.
// Disparada por Database Webhook sobre INSERT en public.notifications.
//
// Deploy: supabase functions deploy send-email
// Secretos: RESEND_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

const SUBJECT: Record<string, string> = {
  like_received: "Alguien te ha dado like en BuscoRoomie ❤️",
  new_match: "¡Tienes un nuevo match! 🎉",
  new_message: "Tienes un mensaje nuevo 💬",
  direct_request: "Alguien ha iniciado un chat contigo 👋",
};

Deno.serve(async (req) => {
  const { record: n } = await req.json();
  // Email del destinatario (desde auth.users)
  const { data: user } = await admin.auth.admin.getUserById(n.user_id);
  const email = user?.user?.email;
  if (!email) return new Response("no email", { status: 200 });

  const subject = SUBJECT[n.type] ?? "Novedades en BuscoRoomie";
  const html = `<div style="font-family:sans-serif">
    <h2 style="color:#ec4899">${subject}</h2>
    <p>Entra en BuscoRoomie para verlo.</p>
    <a href="https://buscoroomie.com/app" style="display:inline-block;background:#ec4899;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Abrir BuscoRoomie</a>
  </div>`;

  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: "BuscoRoomie <hola@buscoroomie.com>", to: email, subject, html }),
  });

  return new Response(JSON.stringify({ ok: true }), { headers: { "Content-Type": "application/json" } });
});
