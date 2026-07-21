import { motion } from "framer-motion";
import { Crown, Infinity as InfinityIcon, Zap, EyeOff, Rocket } from "lucide-react";
import Modal from "../ui/Modal";
import Button from "../ui/Button";

const PERKS = [
  { icon: InfinityIcon, text: "Swipes ilimitados (adiós al límite de 100/día)" },
  { icon: EyeOff, text: "Sin anuncios en toda la app" },
  { icon: Zap, text: "Tu perfil destacado: aparece antes en RoomMatch" },
  { icon: Rocket, text: "Acceso anticipado a nuevas funciones" },
];

export default function PremiumModal({ open, onClose, reason }: {
  open: boolean;
  onClose: () => void;
  /** "limit" cuando se abre por agotar los swipes del día */
  reason?: "limit";
}) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center">
        <motion.span
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", damping: 10, stiffness: 200 }}
          className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-white shadow-lg shadow-amber-500/30"
        >
          <Crown size={28} />
        </motion.span>
        <h2 className="text-2xl font-extrabold">BuscoRoomie Premium</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {reason === "limit"
            ? "Has agotado tus 100 swipes de hoy. Con Premium no hay límites."
            : "Encuentra roomie antes, sin límites ni anuncios."}
        </p>
      </div>
      <ul className="mt-5 flex flex-col gap-2.5">
        {PERKS.map(({ icon: Icon, text }, i) => (
          <motion.li
            key={text}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 + i * 0.07 }}
            className="flex items-center gap-3 text-sm"
          >
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-500 dark:bg-amber-500/10">
              <Icon size={16} />
            </span>
            {text}
          </motion.li>
        ))}
      </ul>
      <div className="mt-6 flex flex-col gap-2">
        <Button disabled className="w-full !bg-gradient-to-r !from-amber-400 !to-amber-500">
          <Crown size={16} />
          Muy pronto — estamos en beta
        </Button>
        <button onClick={onClose} className="py-1 text-sm text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-300">
          {reason === "limit" ? "Vuelvo mañana" : "Ahora no"}
        </button>
      </div>
    </Modal>
  );
}
