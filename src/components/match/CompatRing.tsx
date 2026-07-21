import { motion } from "framer-motion";

/** Anillo circular animado con el % de compatibilidad. */
export default function CompatRing({ percent, size = 52 }: { percent: number; size?: number }) {
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = percent >= 80 ? "#10b981" : percent >= 60 ? "#ec4899" : "#f59e0b";

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none"
          className="stroke-zinc-200 dark:stroke-zinc-700" />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none"
          stroke={color} strokeLinecap="round" strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: c - (percent / 100) * c }}
          transition={{ duration: 0.9, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center">
        <span className="text-xs font-extrabold" style={{ color }}>{percent}%</span>
      </div>
    </div>
  );
}
