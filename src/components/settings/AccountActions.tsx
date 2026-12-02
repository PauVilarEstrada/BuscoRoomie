import { tx } from "../../lib/tx";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { AlertTriangle, Download, LogOut } from "lucide-react";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import { Field, TextInput } from "../ui/forms";
import { deleteAccount } from "../../services/profileService";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";

/** Cerrar sesión, exportar datos y eliminar la cuenta. */
export default function AccountActions() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const clear = useProfileStore((s) => s.clear);
  const signOut = useAuthStore((s) => s.signOut);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    await signOut();
    clear();
    navigate("/");
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteAccount(password);
      clear();
      await useAuthStore.getState().refresh();
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : tx("No se pudo eliminar la cuenta."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-5">
      <h2 className="mb-3 text-base font-semibold">{tx("Tu cuenta")}</h2>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="outline" onClick={() => void logout()}><LogOut size={16} /> {t("settings.logout")}</Button>
        <a href="/api/account/export" download className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 text-sm font-semibold hover:bg-surface-2">
          <Download size={16} /> {tx("Descargar mis datos")}
        </a>
      </div>
      <button onClick={() => setOpen(true)} className="mt-4 text-sm text-subtle underline-offset-2 hover:text-red-600 hover:underline">
        {t("settings.delete_account")}
      </button>

      <Modal open={open} onClose={() => setOpen(false)}>
        <div className="mb-3 flex items-center gap-2 text-red-600"><AlertTriangle size={20} /><h2 className="text-lg font-bold">{t("settings.delete_account_title")}</h2></div>
        <p className="text-sm text-muted">{t("settings.delete_account_body")}</p>
        <Field label={tx("Confirma con tu contraseña")}>
          <TextInput type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" className="mt-1" />
        </Field>
        {error && <p role="alert" className="mt-2 text-sm text-red-600">{error}</p>}
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
          <Button variant="danger" className="flex-1" loading={busy} disabled={!password} onClick={() => void remove()}>{t("settings.delete_forever")}</Button>
        </div>
      </Modal>
    </section>
  );
}
