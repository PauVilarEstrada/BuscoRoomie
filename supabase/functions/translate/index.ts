// Edge Function: traduce un texto (para el botón "traducir" del chat).
// Útil para Erasmus / estudiantes internacionales. Solo texto escrito.
//
// Usa DeepL si hay DEEPL_API_KEY; si no, cae a LibreTranslate (gratis, sin
// clave; usa una instancia pública o la tuya con LIBRETRANSLATE_URL).
//
// Deploy: supabase functions deploy translate
const json = (o: unknown) => new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const { text, to = "ES" } = await req.json();
  const deepl = Deno.env.get("DEEPL_API_KEY");

  if (deepl) {
    const res = await fetch("https://api-free.deepl.com/v2/translate", {
      method: "POST",
      headers: { Authorization: `DeepL-Auth-Key ${deepl}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ text, target_lang: String(to).toUpperCase() }),
    });
    const data = await res.json();
    return json({ text: data?.translations?.[0]?.text ?? null });
  }

  // Fallback gratis: LibreTranslate (detecta idioma origen automáticamente)
  const base = Deno.env.get("LIBRETRANSLATE_URL") ?? "https://libretranslate.com";
  try {
    const res = await fetch(`${base}/translate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ q: text, source: "auto", target: String(to).toLowerCase(), format: "text" }),
    });
    const data = await res.json();
    return json({ text: data?.translatedText ?? null });
  } catch {
    return json({ text: null, error: "sin proveedor de traducción" });
  }
});
