// Edge Function: envía por SMS (Twilio) el código de verificación de teléfono.
// Invócala tras request_verification_code('phone'): lee el código vigente del
// usuario y lo manda a su teléfono.
//
// Deploy: supabase functions deploy send-sms
// Secretos: TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async (req) => {
  const { user_id } = await req.json();

  // Teléfono del perfil + último código no consumido y vigente
  const { data: profile } = await admin.from("profiles").select("phone").eq("id", user_id).single();
  const { data: code } = await admin
    .from("verification_codes")
    .select("code")
    .eq("user_id", user_id).eq("purpose", "phone").eq("consumed", false)
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false }).limit(1).single();

  if (!profile?.phone || !code) {
    return new Response(JSON.stringify({ error: "Sin teléfono o código" }), { status: 400 });
  }

  const sid = Deno.env.get("TWILIO_SID")!;
  const body = new URLSearchParams({
    To: profile.phone,
    From: Deno.env.get("TWILIO_FROM")!,
    Body: `Tu código de BuscoRoomie es ${code.code}. Caduca en 15 minutos.`,
  });

  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: "Basic " + btoa(`${sid}:${Deno.env.get("TWILIO_TOKEN")}`),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });

  return new Response(JSON.stringify({ ok: res.ok }), {
    headers: { "Content-Type": "application/json" },
  });
});
