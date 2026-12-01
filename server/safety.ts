/**
 * Detector de mensajes de estafa típicos en alquileres. No bloquea nada: marca
 * el mensaje para que quien lo recibe vea un aviso de seguridad, y registra el
 * evento para moderación. Patrones probados con frases reales de estafas.
 */

export type Risk = "payment" | "external_link" | "off_platform";

// Pago por adelantado: "paga la fianza por bizum antes de verlo", "hazme una transferencia para reservar";
// no casa con "la fianza es de dos meses".
// https://regex101.com/?flavor=javascript&regex=%5Cb(transferencia%7Cbizum%7Cwestern%20union%7Cmoneygram%7Cpaypal%7Cpaysafecard%7Ctarjeta%20regalo%7Cingreso%7Cingresar%7Cpagar%7Cpaga%7Cadelant%5Cw*)%5Cb&flags=i&testString=paga%20la%20fianza%20por%20bizum%20antes%20de%20verlo%0Ala%20fianza%20es%20de%20dos%20meses
const PAYMENT_WORDS = /\b(transferencia|bizum|western union|moneygram|paypal|paysafecard|tarjeta regalo|ingreso|ingresar|pagar|paga|adelant\w*)\b/i;
// Contexto de reserva o fianza: "fianza", "señal", "reserva", "depósito", "llaves por correo".
// https://regex101.com/?flavor=javascript&regex=%5Cb(fianza%7Cse%C3%B1al%7Creserva%7Creservar%7Cdep%C3%B3sito%7Cdeposito%7Cllaves%20por%20correo%7Cantes%20de%20ver%5Cw*)%5Cb&flags=i&testString=para%20reservar%20la%20habitaci%C3%B3n%0Ahola%20qu%C3%A9%20tal
const PAYMENT_CONTEXT = /\b(fianza|señal|reserva|reservar|depósito|deposito|llaves por correo|antes de ver\w*)\b/i;
// Enlaces externos: "http://pago-seguro.xyz" o "www.alquiler-ok.com"; no casa con "convivo".
// https://regex101.com/?flavor=javascript&regex=(https%3F%3A%5C%2F%5C%2F%7Cwww%5C.)%5CS%2B&flags=i&testString=entra%20en%20https%3A%2F%2Fpago-seguro.xyz%0Ahola
const LINK = /(https?:\/\/|www\.)\S+/i;
// Clásico de estafa: "estoy en el extranjero", "vivo fuera de España", "te mando las llaves".
// https://regex101.com/?flavor=javascript&regex=%5Cb(estoy%20(en%20el%20)%3Fextranjero%7Cvivo%20fuera%20de%20espa%C3%B1a%7Cestoy%20fuera%20de%20espa%C3%B1a%7Cte%20(env%C3%ADo%7Cenvio%7Cmando)%20las%20llaves)%5Cb&flags=i&testString=ahora%20estoy%20en%20el%20extranjero%0Avivo%20en%20Madrid
const OFF_PLATFORM = /\b(estoy (en el )?extranjero|vivo fuera de españa|estoy fuera de españa|te (envío|envio|mando) las llaves)\b/i;

export function detectRisk(text: string): Risk | null {
  if (!text) return null;
  if (PAYMENT_WORDS.test(text) && PAYMENT_CONTEXT.test(text)) return "payment";
  if (OFF_PLATFORM.test(text)) return "off_platform";
  if (LINK.test(text)) return "external_link";
  return null;
}
