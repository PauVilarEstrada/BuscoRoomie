import { tx } from "../../lib/tx";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

/**
 * Carrusel de fotos estilo Tinder: toca la mitad izquierda/derecha para
 * navegar, con barras de progreso arriba. No interfiere con el drag del swipe.
 */
export default function PhotoCarousel({ urls, alt }: { urls: string[]; alt: string }) {
  const [idx, setIdx] = useState(0);
  const [dir, setDir] = useState(1);

  if (urls.length === 0) {
    return <div className="grid h-full w-full place-items-center bg-zinc-200 text-5xl">🏠</div>;
  }

  const go = (d: number) => {
    setDir(d);
    setIdx((i) => (i + d + urls.length) % urls.length);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-line">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.img
          key={idx}
          src={urls[idx]}
          alt={alt}
          draggable={false}
          initial={{ opacity: 0, x: dir * 48, scale: 1.02 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: -dir * 48 }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          className="h-full w-full object-cover"
        />
      </AnimatePresence>

      {urls.length > 1 && (
        <>
          {/* Barras de progreso (como Tinder/Stories) */}
          <div className="absolute inset-x-0 top-0 z-10 flex gap-1 p-2">
            {urls.map((_, i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors ${
                  i === idx ? "bg-white" : "bg-white/35"
                }`}
              />
            ))}
          </div>
          {/* Zonas de toque */}
          <button
            aria-label={tx("Foto anterior")}
            onClick={(e) => { e.stopPropagation(); go(-1); }}
            className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-pointer"
          />
          <button
            aria-label={tx("Foto siguiente")}
            onClick={(e) => { e.stopPropagation(); go(1); }}
            className="absolute inset-y-0 right-0 z-10 w-1/3 cursor-pointer"
          />
          {/* Contador */}
          <span className="absolute top-4 right-2 z-10 rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur">
            {idx + 1}/{urls.length}
          </span>
        </>
      )}
    </div>
  );
}
