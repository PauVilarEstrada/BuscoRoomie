// Edge Function: resumen semanal por email (opt-in).
// Envía solo a usuarios con weekly_email = true. Programar con pg_cron
// (p. ej. lunes a las 9:00). Requiere Resend.
//
// Deploy: supabase functions deploy weekly-summary
// Secretos: RESEND_API_KEY, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
//
// Cron sugerido (pg_cron + pg_net):
//   select cron.schedule('weekly-summary', '0 9 * * 1', $$
//     select net.http_post(
//       url := 'https://TU-PROYECTO.functions.supabase.co/weekly-summary',
//       headers := '{"Authorization":"Bearer SERVICE_ROLE","Content-Type":"application/json"}'::jsonb,
//       body := '{}'::jsonb);
//   $$);
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async () => {
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();

  // Usuarios que han pedido el resumen
  const { data: users } = await admin
    .from("profiles")
    .select("id, name, role")
    .eq("weekly_email", true);

  let sent = 0;
  for (const u of users ?? []) {
    const email = (await admin.auth.admin.getUserById(u.id)).data?.user?.email;
    if (!email) continue;

    // Métricas personales de la semana (respetando las preferencias del usuario)
    const [{ count: likes }, { count: matches }, { count: msgs }] = await Promise.all([
      admin.from("swipes").select("*", { count: "exact", head: true }).eq("swiped_id", u.id).eq("liked", true).gte("created_at", weekAgo),
      admin.from("matches").select("*", { count: "exact", head: true }).or(`profile_a.eq.${u.id},profile_b.eq.${u.id}`).gte("created_at", weekAgo),
      admin.from("notifications").select("*", { count: "exact", head: true }).eq("user_id", u.id).eq("type", "new_message").gte("created_at", weekAgo),
    ]);

    const html = `<div style="font-family:sans-serif;max-width:520px">
      <h2 style="color:#ec4899">Tu semana en BuscoRoomie 🏠</h2>
      <p>Hola ${u.name}, esto es lo que ha pasado:</p>
      <ul>
        <li><strong>${likes ?? 0}</strong> personas te han dado like</li>
        <li><strong>${matches ?? 0}</strong> nuevos matches</li>
        <li><strong>${msgs ?? 0}</strong> conversaciones con mensajes nuevos</li>
      </ul>
      <a href="https://buscoroomie.com/app" style="display:inline-block;background:#ec4899;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Ver novedades</a>
      <p style="color:#999;font-size:12px;margin-top:24px">Puedes desactivar este resumen en Configuración → Qué te avisamos.</p>
    </div>`;

    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: "BuscoRoomie <hola@buscoroomie.com>", to: email, subject: "Tu resumen semanal 🏠", html }),
    });
    sent++;
  }

  return new Response(JSON.stringify({ sent }), { headers: { "Content-Type": "application/json" } });
});
