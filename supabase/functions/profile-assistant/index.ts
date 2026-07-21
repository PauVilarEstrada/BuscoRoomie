// Edge Function: asistente de perfil con IA.
//
// El usuario manda cuatro ideas sueltas sobre sí mismo y devolvemos:
//   - 3 propuestas de biografía en su idioma
//   - una nota de 0 a 100 para su perfil
//   - 3-5 consejos concretos para mejorarlo
//
// SEGURIDAD Y COSTE
//   · Solo planes de pago: se comprueba en el servidor con effective_plan().
//     El cliente NO puede saltárselo.
//   · Límite diario por usuario (ai_usage), también en el servidor.
//   · La clave del proveedor vive aquí como secreto, nunca en el navegador.
//   · Enviamos solo el texto necesario: nada de email, teléfono ni documento.
//
// PROVEEDOR: GROQ (por defecto)
//   Groq tiene capa gratuita y es de los más rápidos. Su API es compatible con
//   la de OpenAI, así que cambiar de proveedor luego (DeepSeek, Qwen, OpenRouter)
//   es solo cambiar AI_BASE_URL y AI_MODEL: no se toca este código.
//
//   1. Crea la clave en https://console.groq.com/keys  (empieza por gsk_)
//   2. supabase secrets set AI_API_KEY=gsk_tu_clave
//
//   Eso es todo: AI_BASE_URL y AI_MODEL ya apuntan a Groq por defecto.
//   Opcionalmente:
//     supabase secrets set AI_MODEL=llama-3.1-8b-instant   (más rápido y barato)
//     supabase secrets set AI_BASE_URL=https://api.deepseek.com  (otro proveedor)
//
// Si no hay clave, la función responde 503 y el cliente usa su generador
// local de plantillas (coste 0, sin conexión). Ver AI_SETUP.md.
//
// Deploy: supabase functions deploy profile-assistant

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Cuántas generaciones al día por usuario de pago. */
const DAILY_LIMIT = Number(Deno.env.get("AI_DAILY_LIMIT") ?? "15");

const LANG_NAMES: Record<string, string> = {
  en: "English", es: "Spanish", fr: "French", de: "German", ar: "Arabic",
  ca: "Catalan", eu: "Basque", gl: "Galician", zh: "Simplified Chinese", it: "Italian",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  try {
    /* ---------- 1. Identificar al usuario ---------- */
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader) return json({ error: "unauthorized" }, 401);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData } = await supabase.auth.getUser();
    const user = userData?.user;
    if (!user) return json({ error: "unauthorized" }, 401);

    /* ---------- 2. Comprobar el plan (en el servidor) ---------- */
    // El asistente es exclusivo de Plus y Pro (Lite NO lo incluye).
    const { data: plan } = await supabase.rpc("effective_plan", { uid: user.id });
    if (plan !== "plus" && plan !== "pro") return json({ error: "plan_required" }, 403);

    /* ---------- 3. Límite diario ---------- */
    const { data: allowed, error: usageErr } = await supabase.rpc("consume_ai_credit", {
      p_feature: "profile_assistant",
      p_limit: DAILY_LIMIT,
    });
    if (usageErr) return json({ error: "usage_error" }, 500);
    if (allowed === false) return json({ error: "daily_limit" }, 429);

    /* ---------- 4. Entrada ---------- */
    const body = await req.json().catch(() => ({}));
    const ideas = String(body.ideas ?? "").slice(0, 600).trim();
    const lang = String(body.lang ?? "es").slice(0, 5).split("-")[0];
    const role = String(body.role ?? "room_seeker");
    const profile = body.profile ?? {};
    if (ideas.length < 4) return json({ error: "too_short" }, 400);

    /* ---------- 5. Proveedor ---------- */
    // Groq por defecto. Solo hace falta AI_API_KEY.
    const apiKey = Deno.env.get("AI_API_KEY") ?? Deno.env.get("GROQ_API_KEY");
    const baseUrl = Deno.env.get("AI_BASE_URL") ?? "https://api.groq.com/openai/v1";
    const model = Deno.env.get("AI_MODEL") ?? "llama-3.3-70b-versatile";
    if (!apiKey) return json({ error: "not_configured" }, 503);

    const roleText = role === "room_provider"
      ? "is offering a spare room in their flat"
      : role === "group_seeker"
      ? "is looking for people to rent a whole flat with"
      : "is looking for a room in a shared flat";

    const language = LANG_NAMES[lang] ?? "Spanish";

    const system = [
      "You write flatmate-search profiles for BuscoRoomie, a Spanish roommate-matching app.",
      `Write everything in ${language}.`,
      "Rules for the bios:",
      "- 2 to 4 sentences, 220 to 380 characters each.",
      "- First person, warm, natural, specific. No clichés like 'I'm an easy-going person'.",
      "- Cover what matters for living together: occupation, schedule, tidiness, social life, habits, and what they want in a flatmate.",
      "- Never invent facts that are not in the user's input. If something is unknown, leave it out.",
      "- No emojis, no hashtags, no phone numbers, emails or links.",
      "- The three proposals must differ clearly in tone: one warm and friendly, one concise and practical, one with a bit of personality and humour.",
      "Rules for the score and tips:",
      "- score: integer 0-100 judging how complete and appealing the resulting profile is.",
      "- tips: 3 to 5 short, concrete, actionable suggestions. No generic advice.",
      'Answer ONLY with valid JSON: {"bios":["...","...","..."],"score":0,"tips":["...","..."]}',
    ].join("\n");

    const facts = [
      `The user ${roleText}.`,
      profile.age ? `Age: ${profile.age}.` : "",
      profile.occupation ? `Occupation field: ${profile.occupation}.` : "",
      profile.location ? `City: ${profile.location}.` : "",
      profile.photos != null ? `Photos uploaded: ${profile.photos}.` : "",
      profile.completeness != null ? `Profile completeness: ${profile.completeness}%.` : "",
    ].filter(Boolean).join(" ");

    const aiRes = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.85,
        max_tokens: 900,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: `${facts}\n\nTheir own words:\n${ideas}` },
        ],
      }),
    });

    if (!aiRes.ok) {
      const detail = await aiRes.text();
      console.error("proveedor IA:", aiRes.status, detail.slice(0, 300));
      return json({ error: "provider_error" }, 502);
    }

    const data = await aiRes.json();
    const raw = data?.choices?.[0]?.message?.content ?? "{}";

    let parsed: { bios?: string[]; score?: number; tips?: string[] };
    try {
      parsed = JSON.parse(raw);
    } catch {
      const m = /\{[\s\S]*\}/.exec(raw);
      parsed = m ? JSON.parse(m[0]) : {};
    }

    const bios = (parsed.bios ?? [])
      .filter((b) => typeof b === "string" && b.trim().length > 20)
      .map((b) => b.trim().slice(0, 500))
      .slice(0, 3);

    if (!bios.length) return json({ error: "empty" }, 502);

    return json({
      bios,
      score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 60))),
      tips: (parsed.tips ?? []).filter((t: unknown) => typeof t === "string").slice(0, 5),
      model,
    });
  } catch (e) {
    console.error(e);
    return json({ error: "server_error" }, 500);
  }
});
