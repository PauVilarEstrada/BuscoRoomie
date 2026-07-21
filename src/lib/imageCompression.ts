/**
 * Compresión de imágenes en el cliente antes de subirlas a Supabase Storage.
 * Redimensiona al lado máximo indicado y recomprime a JPEG. Clave para no
 * agotar el Storage del plan gratuito y para que las cargas sean rápidas.
 */
interface Options {
  maxDim?: number; // lado mayor máximo en px
  quality?: number; // 0..1
}

export async function compressImage(file: File, opts: Options = {}): Promise<File> {
  const { maxDim = 1280, quality = 0.8 } = opts;
  if (!file.type.startsWith("image/")) return file;

  try {
    const bitmap = await createImageBitmap(file).catch(() => loadViaImg(file));
    const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap as CanvasImageSource, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/jpeg", quality)
    );
    if (!blob) return file;

    // Si por lo que sea queda más grande, nos quedamos con el original
    if (blob.size >= file.size) return file;

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg" });
  } catch {
    return file; // ante cualquier fallo, sube el original
  }
}

/** Fallback para navegadores sin createImageBitmap. */
function loadViaImg(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}
