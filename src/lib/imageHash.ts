/**
 * Hash perceptual (average hash) de una imagen, en el cliente.
 * Reduce a 8x8 en escala de grises y compara cada píxel con la media → 64 bits.
 * Sirve para detectar la MISMA foto subida en varias cuentas (antifraude),
 * sin depender de ningún servicio externo.
 */
export async function averageHash(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  try {
    const bmp = await createImageBitmap(file);
    const size = 8;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bmp, 0, 0, size, size);
    const { data } = ctx.getImageData(0, 0, size, size);

    const gray: number[] = [];
    for (let i = 0; i < data.length; i += 4) {
      gray.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    }
    const avg = gray.reduce((a, b) => a + b, 0) / gray.length;

    // 64 bits → 16 hex
    let bits = "";
    for (const g of gray) bits += g >= avg ? "1" : "0";
    let hex = "";
    for (let i = 0; i < 64; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16);
    return hex;
  } catch {
    return null;
  }
}
