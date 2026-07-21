import { useEffect, useRef, useState } from "react";
import { useInView, animate } from "framer-motion";

/** Contador que cuenta hasta `to` cuando entra en pantalla. */
export default function Counter({ to, suffix = "", prefix = "", duration = 1.4 }: {
  to: number;
  suffix?: string;
  prefix?: string;
  duration?: number;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, to, {
      duration,
      ease: "easeOut",
      onUpdate: (v) => setValue(v),
    });
    return () => controls.stop();
  }, [inView, to, duration]);

  const display = to % 1 === 0 ? Math.round(value).toLocaleString("es-ES") : value.toFixed(1);
  return <span ref={ref}>{prefix}{display}{suffix}</span>;
}
