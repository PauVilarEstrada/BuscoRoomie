import { tx } from "../../lib/tx";
import { useCallback, useEffect, useState } from "react";
import { Fingerprint, Trash2 } from "lucide-react";
import Button from "../ui/Button";
import { ApiError } from "../../lib/api";
import { addPasskey, listPasskeys, passkeysSupported, removePasskey, type PasskeyInfo } from "../../lib/passkeys";

/** Passkeys de la cuenta: entrar con huella, Face ID o Windows Hello, sin contraseña. */
export default function PasskeyList() {
  const [items, setItems] = useState<PasskeyInfo[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = passkeysSupported();

  const load = useCallback(async () => {
    setItems(await listPasskeys().catch(() => []));
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function add() {
    setError(null);
    setBusy(true);
    try {
      await addPasskey(navigator.platform ? tx("Passkey · {{v0}}", { v0: navigator.platform }) : tx("Passkey"));
      await load();
    } catch (err) {
      // Cancelar el diálogo del sistema no es un error para el usuario.
      if (err instanceof Error && err.name === "NotAllowedError") return;
      setError(err instanceof ApiError ? err.message : tx("No se pudo crear la passkey en este dispositivo."));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!window.confirm(tx("¿Quitar esta passkey? Podrás seguir entrando con tu contraseña."))) return;
    await removePasskey(id);
    await load();
  }

  return (
    <div className="mt-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-muted">{tx("Passkeys")}</h3>
          <p className="text-xs text-subtle">{tx("Entra con tu huella, Face ID o Windows Hello, sin escribir la contraseña.")}</p>
        </div>
        {supported && <Button size="sm" variant="outline" onClick={() => void add()} loading={busy}><Fingerprint size={16} /> {tx("Añadir")}</Button>}
      </div>
      {!supported && <p className="text-xs text-subtle">{tx("Este navegador no admite passkeys.")}</p>}
      {error && <p role="alert" className="mb-2 text-sm text-red-600">{error}</p>}
      <ul className="space-y-2">
        {items.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5">
            <Fingerprint size={18} className="text-muted" />
            <span className="min-w-0 flex-1 text-sm">
              <span className="block truncate font-medium">{p.name}{p.backed_up ? tx(" · sincronizada") : ""}</span>
              <span className="block text-xs text-subtle">
                {tx("Creada el")}{" "}{new Date(p.created_at).toLocaleDateString()}
                {p.last_used_at ? tx(" · último uso {{v0}}", { v0: new Date(p.last_used_at).toLocaleDateString() }) : ""}
              </span>
            </span>
            <button onClick={() => void remove(p.id)} aria-label={tx("Quitar passkey")} className="grid h-8 w-8 place-items-center rounded-full text-subtle hover:bg-surface hover:text-red-600">
              <Trash2 size={16} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
