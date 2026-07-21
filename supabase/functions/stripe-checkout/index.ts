// Edge Function: crea una sesión de Stripe Checkout para suscribirse.
// El frontend la llama con { plan: "plus"|"pro", period: "monthly"|"annual" }
// y redirige a la URL devuelta.
//
// Deploy: supabase functions deploy stripe-checkout
// Secretos: STRIPE_SECRET_KEY y los price IDs de cada plan/periodo:
//   STRIPE_PRICE_PLUS_MONTHLY, STRIPE_PRICE_PLUS_ANNUAL,
//   STRIPE_PRICE_PRO_MONTHLY,  STRIPE_PRICE_PRO_ANNUAL
import Stripe from "https://esm.sh/stripe@14?target=deno";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, { apiVersion: "2024-06-20" });

Deno.serve(async (req) => {
  const { plan, period } = await req.json();
  const authHeader = req.headers.get("Authorization") ?? "";
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("no auth", { status: 401 });

  const priceKey = `STRIPE_PRICE_${plan.toUpperCase()}_${period.toUpperCase()}`;
  const price = Deno.env.get(priceKey);
  if (!price) return new Response("precio no configurado", { status: 400 });

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    customer_email: user.email ?? undefined,
    client_reference_id: user.id, // el webhook lo usa para marcar el plan
    metadata: { user_id: user.id, plan, period },
    success_url: "https://buscoroomie.com/app?upgraded=1",
    cancel_url: "https://buscoroomie.com/pricing",
  });

  return new Response(JSON.stringify({ url: session.url }), {
    headers: { "Content-Type": "application/json" },
  });
});
