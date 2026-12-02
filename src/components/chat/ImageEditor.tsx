import { tx } from "../../lib/tx";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { X, Crop, Brush, Undo2, Send, Check } from "lucide-react";
import Button from "../ui/Button";

/**
 * Editor de imagen antes de enviarla en el chat.
 * Permite: recortar (arrastrando un rectángulo), pintar con pincel de colores,
 * y escribir un mensaje que acompaña a la foto.
 *
 * Devuelve el archivo editado + el texto al pulsar "Enviar".
 */

const COLORS = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7", "#ec4899", "#000000", "#ffffff"];

type Tool = "brush" | "crop";

interface Props {
  file: File;
  index: number;   // 1-based, para "1 de N"
  total: number;
  onSend: (edited: File, caption: string) => void;
  onCancel: () => void;
  caption: string;
  setCaption: (c: string) => void;
  sendLabel: string;
}

export default function ImageEditor({ file, index, total, onSend, onCancel, caption, setCaption, sendLabel }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [tool, setTool] = useState<Tool>("brush");
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(6);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  // Historial para deshacer (guardamos ImageData antes de cada trazo/recorte)
  const history = useRef<ImageData[]>([]);
  const cropStart = useRef<{ x: number; y: number } | null>(null);
  const [cropRect, setCropRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [ready, setReady] = useState(false);

  // Carga la imagen en el canvas a tamaño manejable
  useEffect(() => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const canvas = canvasRef.current!;
      const maxDim = 1200;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      imgRef.current = img;
      history.current = [ctx.getImageData(0, 0, canvas.width, canvas.height)];
      setReady(true);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, [file]);

  // Coordenadas del puntero relativas al canvas (con escala CSS→píxeles reales)
  function pos(e: React.PointerEvent) {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function pushHistory() {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    history.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (history.current.length > 20) history.current.shift();
  }

  function onDown(e: React.PointerEvent) {
    if (!ready) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = pos(e);
    if (tool === "brush") {
      pushHistory();
      drawing.current = true;
      last.current = p;
      const ctx = canvasRef.current!.getContext("2d")!;
      ctx.beginPath();
      ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      cropStart.current = p;
      setCropRect({ x: p.x, y: p.y, w: 0, h: 0 });
    }
  }

  function onMove(e: React.PointerEvent) {
    if (!ready) return;
    const p = pos(e);
    if (tool === "brush" && drawing.current && last.current) {
      const ctx = canvasRef.current!.getContext("2d")!;
      ctx.strokeStyle = color;
      ctx.lineWidth = size;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(last.current.x, last.current.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      last.current = p;
    } else if (tool === "crop" && cropStart.current) {
      setCropRect({
        x: Math.min(cropStart.current.x, p.x),
        y: Math.min(cropStart.current.y, p.y),
        w: Math.abs(p.x - cropStart.current.x),
        h: Math.abs(p.y - cropStart.current.y),
      });
    }
  }

  function onUp() {
    drawing.current = false;
    last.current = null;
    cropStart.current = null;
  }

  function applyCrop() {
    if (!cropRect || cropRect.w < 10 || cropRect.h < 10) return;
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const data = ctx.getImageData(cropRect.x, cropRect.y, cropRect.w, cropRect.h);
    pushHistory();
    canvas.width = Math.round(cropRect.w);
    canvas.height = Math.round(cropRect.h);
    ctx.putImageData(data, 0, 0);
    setCropRect(null);
    setTool("brush");
  }

  function undo() {
    if (history.current.length < 2) return;
    history.current.pop();
    const img = history.current[history.current.length - 1];
    const canvas = canvasRef.current!;
    canvas.width = img.width;
    canvas.height = img.height;
    canvas.getContext("2d")!.putImageData(img, 0, 0);
    setCropRect(null);
  }

  function send() {
    canvasRef.current!.toBlob((blob) => {
      if (!blob) return;
      const edited = new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
      onSend(edited, caption);
    }, "image/jpeg", 0.9);
  }

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[1100] flex flex-col bg-black/90"
    >
      {/* Cabecera */}
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <button onClick={onCancel} aria-label={tx("Cancelar")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
          <X size={20} />
        </button>
        <span className="text-sm font-semibold">{total > 1 ? tx("Foto {{v0}} de {{v1}}", { v0: index, v1: total }) : tx("Editar foto")}</span>
        <button onClick={undo} aria-label={tx("Deshacer")} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10">
          <Undo2 size={18} />
        </button>
      </div>

      {/* Lienzo */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2">
        <div className="relative">
          <canvas
            ref={canvasRef}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            className="max-h-[60dvh] max-w-full touch-none rounded-lg"
            style={{ cursor: tool === "brush" ? "crosshair" : "cell" }}
          />
          {/* Rectángulo de recorte */}
          {tool === "crop" && cropRect && cropRect.w > 0 && canvasRef.current && (
            <div
              className="pointer-events-none absolute border-2 border-white/90 bg-white/10"
              style={{
                left: `${(cropRect.x / canvasRef.current.width) * 100}%`,
                top: `${(cropRect.y / canvasRef.current.height) * 100}%`,
                width: `${(cropRect.w / canvasRef.current.width) * 100}%`,
                height: `${(cropRect.h / canvasRef.current.height) * 100}%`,
              }}
            />
          )}
        </div>
      </div>

      {/* Herramientas */}
      <div className="space-y-3 bg-zinc-900 p-3">
        <div className="flex items-center gap-2">
          <button onClick={() => setTool("brush")}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${tool === "brush" ? "bg-brand-500 text-white" : "bg-zinc-800 text-zinc-300"}`}>
            <Brush size={15} /> {tx("Pincel")}
          </button>
          <button onClick={() => setTool("crop")}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold ${tool === "crop" ? "bg-brand-500 text-white" : "bg-zinc-800 text-zinc-300"}`}>
            <Crop size={15} /> {tx("Recortar")}
          </button>
          {tool === "crop" && cropRect && cropRect.w > 10 && (
            <button onClick={applyCrop} className="flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-white">
              <Check size={15} /> {tx("Aplicar")}
            </button>
          )}
        </div>

        {/* Paleta de colores + grosor (solo pincel) */}
        {tool === "brush" && (
          <div className="flex items-center gap-3">
            <div className="flex gap-1.5">
              {COLORS.map((c) => (
                <button key={c} onClick={() => setColor(c)} aria-label={tx("Color {{v0}}", { v0: c })}
                  className={`h-7 w-7 rounded-full border-2 ${color === c ? "border-white" : "border-transparent"}`}
                  style={{ background: c }} />
              ))}
            </div>
            <input type="range" min={2} max={28} value={size} onChange={(e) => setSize(Number(e.target.value))}
              className="flex-1 accent-brand-500" aria-label={tx("Grosor del pincel")} />
          </div>
        )}

        {/* Pie de foto + enviar */}
        <div className="flex items-center gap-2">
          <input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder={tx("Añade un mensaje…")}
            className="min-w-0 flex-1 rounded-full border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-sm text-white outline-none focus:border-brand-500"
          />
          <Button onClick={send} className="shrink-0">
            <span className="inline-flex items-center gap-1.5"><Send size={15} /> {sendLabel}</span>
          </Button>
        </div>
      </div>
    </motion.div>
  );
}
