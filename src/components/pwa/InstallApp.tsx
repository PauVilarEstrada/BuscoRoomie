import { tx } from "../../lib/tx";
import { useState } from "react";
import { Download, MonitorSmartphone, PlusSquare, Share } from "lucide-react";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { promptInstall, useInstallState } from "../../lib/pwa";

/**
 * Tarjeta "Instalar Convivo": instala la app en el ordenador, el móvil o la
 * tablet desde el propio navegador, sin tiendas de aplicaciones.
 */
export default function InstallApp({ variant = "card" }: { variant?: "card" | "button" }) {
  const { canPrompt, installed, ios } = useInstallState();
  const [help, setHelp] = useState(false);

  if (installed) return null;

  const install = async () => {
    if (canPrompt) {
      await promptInstall();
      return;
    }
    setHelp(true);
  };

  const trigger =
    variant === "button" ? (
      <Button variant="outline" onClick={() => void install()}>
        <Download size={17} /> {tx("Instalar app")}
      </Button>
    ) : (
      <section className="card flex items-center gap-4 p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
          <MonitorSmartphone size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">{tx("Instala Convivo")}</h2>
          <p className="text-sm text-muted">{tx("Úsala como una app en tu móvil, tablet u ordenador. Sin tiendas, ocupa muy poco.")}</p>
        </div>
        <Button size="sm" onClick={() => void install()}><Download size={16} /> {tx("Instalar")}</Button>
      </section>
    );

  return (
    <>
      {trigger}
      <Modal open={help} onClose={() => setHelp(false)} title={tx("Instalar Convivo")}>
        {ios ? (
          <ol className="space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2"><Share size={16} /></span>
              <span>{tx("En Safari, toca")}{" "}<b>{tx("Compartir")}</b> {tx("(el cuadrado con la flecha hacia arriba).")}</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2"><PlusSquare size={16} /></span>
              <span>{tx("Elige")}{" "}<b>{tx("Añadir a pantalla de inicio")}</b> {tx("y confirma con")}{" "}<b>{tx("Añadir")}</b>.</span>
            </li>
            <li className="text-muted">{tx("Funciona igual en iPhone y en iPad. Hazlo desde Safari: Chrome y otros navegadores en iOS no pueden instalar apps.")}</li>
          </ol>
        ) : (
          <div className="space-y-3 text-sm text-muted">
            <p><b className="text-fg">{tx("Chrome o Edge (Windows, Mac, Linux, Android):")}</b> {tx("pulsa el icono de instalar en la barra de direcciones o, en el menú ⋮, «Instalar Convivo».")}</p>
            <p><b className="text-fg">{tx("Android (Chrome, Samsung Internet):")}</b> {tx("menú ⋮ → «Instalar aplicación» o «Añadir a pantalla de inicio».")}</p>
            <p><b className="text-fg">{tx("Safari en Mac:")}</b> {tx("menú Archivo → «Añadir al Dock».")}</p>
            <p><b className="text-fg">Firefox:</b> {tx("abre Convivo en Chrome, Edge o Safari para instalarla como app.")}</p>
          </div>
        )}
        <Button className="mt-6 w-full" onClick={() => setHelp(false)}>{tx("Entendido")}</Button>
      </Modal>
    </>
  );
}
