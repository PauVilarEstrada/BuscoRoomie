import type { LucideIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

interface Props {
  icon: LucideIcon;
  title: string;
  phase: string;
}

/** Estado vacío temporal para las vistas de fases futuras */
export default function PhasePlaceholder({ icon: Icon, title, phase }: Props) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
        <Icon size={30} />
      </span>
      <div>
        <h1 className="text-xl font-bold">{title}</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          {t("common.phase_note", { phase })}
        </p>
      </div>
    </div>
  );
}
