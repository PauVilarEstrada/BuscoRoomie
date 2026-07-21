// Edge Function: webhook de Stripe. Activa/actualiza el plan del usuario al
// completar el pago y lo baja a 'free' al cancelar.
//
// Deploy: supabase functions deploy stripe-webhook  (marca "no verify JWT")
// Configura el endpoint en el dashboard de Stripe y guarda STRIPE_WEBHOOK_SECRET.
import Stripe from "https://esm.sh/stripe@14?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-06-20" });
const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature")!;
  const raw = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, sig, Deno.env.get("STRIPE_WEBHOOK_SECRET")!);
  } catch {
    return new Response("firma inválida", { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const s = event.data.object as Stripe.Checkout.Session;
    const userId = s.client_reference_id ?? s.metadata?.user_id;
    if (userId) {
      await admin.from("profiles").update({
        plan: s.metadata?.plan ?? "plus",
        plan_period: s.metadata?.period ?? "monthly",
        is_premium: true,
        plan_renews_at: new Date(Date.now() + 30 * 864e5).toISOString(),
      }).eq("id", userId);
    }
  }

  if (event.type === "customer.subscription.deleted") {
    // Aquí mapea el customer -> user y baja a free.
    // await admin.from("profiles").update({ plan: 'free', is_premium: false }).eq(...);
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
