import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Button from "../../../components/ui/Button";
import { TextInput } from "../../../components/ui/forms";
import { card } from "../../../components/admin/AdminUi";
import * as admin from "../../../services/adminService";

/** Administradores del panel (solo el admin raíz puede conceder o retirar acceso). */
export default function AdminsSection({ isRoot }: { isRoot: boolean }) {
  const { t } = useTranslation();
  const [admins, setAdmins] = useState<admin.AdminUser[]>([]);
  const [newAdmin, setNewAdmin] = useState("");
  const [adminMsg, setAdminMsg] = useState<string | null>(null);
  const load = async () => setAdmins(await admin.listAdmins().catch(() => []));
  useEffect(() => {
    void load();
  }, []);
  async function grantAdmin(grant: boolean) {
    setAdminMsg(null);
    try {
      const ok = await admin.setAdminByEmail(newAdmin.trim(), grant);
      setAdminMsg(ok ? (grant ? t("adm.access_granted") : t("adm.access_revoked")) : t("adm.no_user_email"));
      setNewAdmin("");
      await load();
    } catch (e) {
      setAdminMsg(e instanceof Error ? e.message : t("adm.error"));
    }
  }
  return (
        <div className="flex flex-col gap-4">
          <h2 className="text-lg font-bold">{t("adm.panel_access")}</h2>
          {admins.map((a) => (
            <div key={a.id} className={`${card} flex items-center gap-3`}>
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 font-bold text-brand-500 dark:text-brand-300 dark:bg-brand-500/10">{a.name?.[0] ?? "?"}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{a.name} {a.is_root && <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:bg-amber-500/15">{t("adm.root_badge")}</span>}</p>
                <p className="truncate text-xs text-subtle">{a.email}</p>
              </div>
            </div>
          ))}

          {isRoot ? (
            <div className={card}>
              <h3 className="mb-2 text-sm font-semibold">{t("adm.grant_revoke")}</h3>
              <p className="mb-3 text-xs text-subtle">{t("adm.grant_hint")}</p>
              <TextInput placeholder="email@ejemplo.com" value={newAdmin} onChange={(e) => setNewAdmin(e.target.value)} />
              {adminMsg && <p className="mt-2 text-sm text-brand-500 dark:text-brand-300">{adminMsg}</p>}
              <div className="mt-3 flex gap-2">
                <Button className="flex-1" disabled={!newAdmin.trim()} onClick={() => grantAdmin(true)}>{t("adm.grant")}</Button>
                <Button variant="secondary" className="flex-1" disabled={!newAdmin.trim()} onClick={() => grantAdmin(false)}>{t("adm.revoke")}</Button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-subtle">{t("adm.only_root")}</p>
          )}
        </div>
  );
}
