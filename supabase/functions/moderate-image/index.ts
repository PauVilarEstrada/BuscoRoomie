// Edge Function: moderación automática de imágenes al subirlas.
// Dispárala con un Storage Webhook (objeto creado en el bucket 'photos') o
// llámala tras subir una foto con { path }. Si la imagen es inapropiada,
// marca la fila en `photos` (o la borra) para ocultarla.
//
// Deploy: supabase functions deploy moderate-image
// Secreto: MODERATION_API_KEY (proveedor de moderación de imágenes)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);

Deno.serve(async (req) => {
  const { path } = await req.json();
  const publicUrl = admin.storage.from("photos").getPublicUrl(path).data.publicUrl;

  // Ejemplo con Sightengine (nudity/gore/ofensivo). Pon SIGHTENGINE_USER y
  // SIGHTENGINE_SECRET como secretos. Si no están, deja pasar (safe = true).
  let safe = true;
  const seUser = Deno.env.get("SIGHTENGINE_USER");
  const seSecret = Deno.env.get("SIGHTENGINE_SECRET");
  if (seUser && seSecret) {
    try {
      const params = new URLSearchParams({
        url: publicUrl, models: "nudity-2.1,gore-2.0,offensive",
        api_user: seUser, api_secret: seSecret,
      });
      const v = await fetch(`https://api.sightengine.com/1.0/check.json?${params}`).then((r) => r.json());
      const nudity = v?.nudity?.sexual_activity ?? v?.nudity?.raw ?? 0;
      const gore = v?.gore?.prob ?? 0;
      safe = nudity < 0.6 && gore < 0.6;
    } catch { safe = true; }
  }

  if (!safe) {
    await admin.storage.from("photos").remove([path]);
    await admin.from("photos").delete().eq("storage_path", path);
  }

  return new Response(JSON.stringify({ path, safe, publicUrl }), {
    headers: { "Content-Type": "application/json" },
  });
});
