import { supabase } from "../lib/supabase";
import type { PlanTier } from "../lib/plans";

/**
 * Inicia el pago con tarjeta abriendo Stripe Checkout.
 * Llama a la Edge Function `stripe-checkout`, que crea la sesión y devuelve
 * la URL de pago segura de Stripe. Al terminar, el webhook activa el plan.
 * Ver STRIPE_SETUP.md para configurarlo y cobrar de verdad.
 */
export async function startCheckout(plan: PlanTier, period: "monthly" | "annual"): Promise<void> {
  const { data, error } = await supabase.functions.invoke("stripe-checkout", {
    body: { plan, period },
  });
  if (error) throw error;
  const url = (data as { url?: string })?.url;
  if (!url) throw new Error("No se pudo iniciar el pago");
  window.location.href = url; // redirige a la pasarela de Stripe
}
