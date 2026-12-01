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
        <Download size={17} /> Instalar app
      </Button>
    ) : (
      <section className="card flex items-center gap-4 p-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-300">
          <MonitorSmartphone size={24} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Instala Convivo</h2>
          <p className="text-sm text-muted">Úsala como una app en tu móvil, tablet u ordenador. Sin tiendas, ocupa muy poco.</p>
        </div>
        <Button size="sm" onClick={() => void install()}><Download size={16} /> Instalar</Button>
      </section>
    );

  return (
    <>
      {trigger}
      <Modal open={help} onClose={() => setHelp(false)} title="Instalar Convivo">
        {ios ? (
          <ol className="space-y-4 text-sm">
            <li className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2"><Share size={16} /></span>
              <span>En Safari, toca <b>Compartir</b> (el cuadrado con la flecha hacia arriba).</span>
            </li>
            <li className="flex items-start gap-3">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-surface-2"><PlusSquare size={16} /></span>
              <span>Elige <b>Añadir a pantalla de inicio</b> y confirma con <b>Añadir</b>.</span>
            </li>
          </ol>
        ) : (
          <div className="space-y-3 text-sm text-muted">
            <p><b className="text-fg">Chrome o Edge (Windows, Mac, Linux, Android):</b> pulsa el icono de instalar en la barra de direcciones o, en el menú ⋮, «Instalar Convivo».</p>
            <p><b className="text-fg">Safari en Mac:</b> menú Archivo → «Añadir al Dock».</p>
            <p><b className="text-fg">Firefox:</b> abre Convivo en Chrome, Edge o Safari para instalarla como app.</p>
          </div>
        )}
        <Button className="mt-6 w-full" onClick={() => setHelp(false)}>Entendido</Button>
      </Modal>
    </>
  );
}
