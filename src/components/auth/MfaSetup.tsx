import { tx } from "../../lib/tx";
import { useEffect, useMemo, useState } from "react";
import qrcode from "qrcode-generator";
import { Copy, Download } from "lucide-react";
import Button from "../ui/Button";
import { Field, TextInput } from "../ui/forms";
import { api, ApiError } from "../../lib/api";

const QR_TYPE = 0; // tamaño automático
const QR_CELL = 5;
const QR_MARGIN = 2;
const TOTP_DIGITS = 6;

const errorText = (err: unknown) => (err instanceof ApiError ? err.message : tx("Algo ha fallado. Inténtalo de nuevo."));

/**
 * Activación de la verificación en dos pasos (TOTP): QR, clave manual,
 * comprobación del primer código y códigos de recuperación.
 */
export default function MfaSetup({ onDone }: { onDone: () => void }) {
  const [setup, setSetup] = useState<{ secret: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        setSetup(await api.post<{ secret: string; uri: string }>("/auth/mfa/setup"));
      } catch (err) {
        setError(errorText(err));
      }
    })();
  }, []);

  // QR generado en el navegador como imagen (sin servicios externos ni HTML inyectado).
  const qrImage = useMemo(() => {
    if (!setup) return "";
    const qr = qrcode(QR_TYPE, "M");
    qr.addData(setup.uri);
    qr.make();
    return qr.createDataURL(QR_CELL, QR_MARGIN);
  }, [setup]);

  async function enable() {
    setError(null);
    setLoading(true);
    try {
      const res = await api.post<{ recoveryCodes: string[] }>("/auth/mfa/enable", { code });
      setCodes(res.recoveryCodes);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setLoading(false);
    }
  }

  const download = (list: string[]) => {
    const blob = new Blob([tx("Códigos de recuperación de Convivo\n\n{{v0}}\n\nCada código sirve una sola vez.\n", { v0: list.join("\n") })], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "convivo-codigos-recuperacion.txt";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  if (codes) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">{tx("¡Activada! Guarda estos códigos de recuperación en un lugar seguro. Cada uno sirve una vez si pierdes el móvil.")}</p>
        <ul className="grid grid-cols-2 gap-2 rounded-xl bg-surface-2 p-3 font-mono text-sm">
          {codes.map((c) => <li key={c}>{c}</li>)}
        </ul>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => void navigator.clipboard?.writeText(codes.join("\n"))}><Copy size={16} /> {tx("Copiar")}</Button>
          <Button variant="outline" onClick={() => download(codes)}><Download size={16} /> {tx("Descargar")}</Button>
        </div>
        <Button className="w-full" onClick={onDone}>{tx("He guardado los códigos")}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
        <li>{tx("Abre tu app de autenticación (Google Authenticator, Microsoft Authenticator, 1Password…).")}</li>
        <li>{tx("Escanea el código QR o introduce la clave manualmente.")}</li>
        <li>{tx("Escribe el código de 6 dígitos que aparece.")}</li>
      </ol>
      {setup && (
        <>
          <img src={qrImage} alt={tx("Código QR para tu app de autenticación")} className="mx-auto w-48 rounded-2xl bg-white p-2 [image-rendering:pixelated]" />
          <p className="break-all rounded-xl bg-surface-2 px-3 py-2 text-center font-mono text-xs">{setup.secret}</p>
        </>
      )}
      <Field label={tx("Código de verificación")}>
        <TextInput value={code} onChange={(e) => setCode(e.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={8} className="text-center font-mono tracking-[0.4em]" />
      </Field>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button className="w-full" onClick={() => void enable()} loading={loading} disabled={!setup || code.length < TOTP_DIGITS}>{tx("Activar")}</Button>
    </div>
  );
}
