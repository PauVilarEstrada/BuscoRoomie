import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Ban, RotateCcw } from "lucide-react";
import Modal from "../../../components/ui/Modal";
import Button from "../../../components/ui/Button";
import { TextInput } from "../../../components/ui/forms";
import { blockReasonLabel } from "../../../lib/labels";
import { card, Metric } from "../../../components/admin/AdminUi";
import * as admin from "../../../services/adminService";
import type { BlockReason } from "../../../types/db";

/** Usuarios: buscador, ficha con acciones de cuenta, más denunciados e identidades baneadas. */
export default function UsersSection({ overview, onChange }: { overview: admin.AdminOverview | null; onChange: () => void }) {
  const { t } = useTranslation();
  const [userQuery, setUserQuery] = useState("");
  const [users, setUsers] = useState<admin.AdminUserRow[]>([]);
  const [userDetail, setUserDetail] = useState<admin.AdminUserRow | null>(null);
  const [userStats, setUserStats] = useState<admin.AdminUserStats | null>(null);
  const [accountMsg, setAccountMsg] = useState<string | null>(null);
  const [stats, setStats] = useState<admin.BlockStat[]>([]);
  const [detail, setDetail] = useState<{ stat: admin.BlockStat; rows: admin.BlockDetail[] } | null>(null);
  const [banned, setBanned] = useState<admin.BannedIdentity[]>([]);

  const loadAll = async () => {
    const [s, b] = await Promise.all([admin.getBlockStats().catch(() => []), admin.getBannedIdentities().catch(() => [])]);
    setStats(s);
    setBanned(b);
    onChange();
  };
  useEffect(() => {
    void loadAll();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function runUserSearch(q: string) {
    setUsers(await admin.searchUsers(q).catch(() => []));
  }
  useEffect(() => {
    const timer = setTimeout(() => void runUserSearch(userQuery), 250);
    return () => clearTimeout(timer);
  }, [userQuery]);

  async function openUser(u: admin.AdminUserRow) {
    setUserDetail(u);
    setUserStats(null);
    setUserStats(await admin.getUserStats(u.id).catch(() => null));
  }

  async function makeResetLink(userId: string) {
    try {
      const url = await admin.getResetLink(userId);
      await navigator.clipboard?.writeText(url).catch(() => undefined);
      setAccountMsg(`Enlace copiado (válido 24 h, un solo uso): ${url}`);
    } catch {
      setAccountMsg("No se pudo generar el enlace.");
    }
  }

  async function accountAction(userId: string, action: "unlock" | "logout") {
    try {
      await (action === "unlock" ? admin.unlockUser(userId) : admin.logoutUserEverywhere(userId));
      setAccountMsg(action === "unlock" ? "Acceso desbloqueado." : "Sesiones cerradas en todos sus dispositivos.");
    } catch {
      setAccountMsg("No se pudo completar la acción.");
    }
  }


  async function openDetail(stat: admin.BlockStat) {
    setDetail({ stat, rows: await admin.getBlockDetails(stat.blocked_id).catch(() => []) });
  }
  async function toggleBan(stat: admin.BlockStat) {
    await admin.setBan(stat.blocked_id, !stat.banned).catch(() => {});
    await loadAll();
    setDetail(null);
  }

  return (
    <>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label={t("adm.m_seekers")} value={overview?.seekers} />
            <Metric label={t("adm.m_providers")} value={overview?.providers} />
            <Metric label={t("adm.m_groups")} value={overview?.groups} />
            <Metric label={t("adm.m_verified_phone")} value={overview?.verified_phone} />
          </div>

          {/* Buscador de usuarios */}
          <div>
            <h2 className="mb-2 text-lg font-bold">{t("adm.all_users")}</h2>
            <TextInput
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              placeholder={t("adm.user_search_ph")}
            />
            <div className="mt-3 overflow-hidden rounded-2xl border border-line">
              {users.length === 0 ? (
                <p className="p-4 text-sm text-subtle">
                  {userQuery ? t("adm.no_results") : t("adm.search_hint")}
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b border-line text-left text-xs text-subtle">
                    <tr>
                      <th className="p-3 font-semibold">{t("adm.col_user")}</th>
                      <th className="hidden p-3 font-semibold sm:table-cell">{t("adm.col_contact")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.id} className="border-b border-line last:border-0">
                        <td className="p-3">
                          <button onClick={() => openUser(u)} className="text-left hover:text-brand-500">
                            <span className="font-semibold">{u.name} {u.last_name ?? ""}</span>
                            {u.is_banned && <span className="ml-2 rounded-full bg-red-100 px-1.5 text-[10px] font-bold text-red-600 dark:bg-red-500/10">{t("adm.banned_badge")}</span>}
                            {u.is_admin && <span className="ml-1 rounded-full bg-brand-100 px-1.5 text-[10px] font-bold text-brand-600 dark:text-brand-300 dark:bg-brand-500/10">{t("adm.admin")}</span>}
                            <span className="block text-xs text-subtle">{u.location} · {u.role ?? t("adm.no_mode")}</span>
                          </button>
                        </td>
                        <td className="hidden p-3 text-xs text-subtle sm:table-cell">
                          {u.email}<br />{u.phone ?? t("adm.no_phone")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>

          <h2 className="mt-2 text-lg font-bold">{t("adm.most_reported")}</h2>
          {stats.length === 0 ? <p className="text-sm text-subtle">{t("adm.no_reports_emoji")}</p> : (
            <div className="overflow-hidden rounded-2xl border border-line">
              {stats.map((s) => (
                <button key={s.blocked_id} onClick={() => openDetail(s)}
                  className="flex w-full items-center gap-3 border-b border-line bg-surface px-4 py-3 text-left last:border-0 hover:bg-surface-2">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{s.name}
                      {s.banned && <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-500/10">{t("adm.banned_badge")}</span>}
                    </p>
                    <p className="truncate text-xs text-subtle">{s.reasons.map((r) => blockReasonLabel(r as BlockReason)).join(" · ")}</p>
                  </div>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-red-50 text-sm font-bold text-red-500 dark:bg-red-500/10">{s.reports}</span>
                </button>
              ))}
            </div>
          )}
          <h2 className="mt-2 text-lg font-bold">{t("adm.perma_banned")}</h2>
          {banned.length === 0 ? <p className="text-sm text-subtle">{t("adm.none")}</p> : (
            <div className="flex flex-col gap-2">
              {banned.map((b) => (
                <div key={b.id} className={`${card} flex items-center gap-3`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{b.full_name || t("adm.no_name")} {!b.active && <span className="text-xs text-emerald-500">{t("adm.unblocked")}</span>}</p>
                    <p className="truncate text-xs text-subtle">{b.email} · {b.phone ?? t("adm.no_phone")} · {b.reason}</p>
                  </div>
                  {b.active && (
                    <Button variant="secondary" onClick={async () => { await admin.unbanIdentity(b.id); await loadAll(); }}>
                      <RotateCcw size={16} /> {t("adm.unblock")}
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      <Modal open={userDetail !== null} onClose={() => { setUserDetail(null); setAccountMsg(null); }}>
        {userDetail && (
          <>
            <h2 className="text-lg font-bold">
              {userDetail.name} {userDetail.last_name ?? ""}
            </h2>
            <p className="mt-1 text-sm text-muted">
              {userDetail.email} · {userDetail.phone ?? "sin teléfono"}
            </p>
            <p className="text-xs text-subtle">
              {userDetail.location} · {userDetail.role ?? t("adm.no_mode")} · {t("adm.joined")} {new Date(userDetail.created_at).toLocaleDateString()}
              {userDetail.rating_count ? ` · ⭐ ${(userDetail.rating_avg ?? 0).toFixed(1)} (${userDetail.rating_count})` : ""}
            </p>

            {/* Acciones de cuenta */}
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => void makeResetLink(userDetail.id)}>Enlace para cambiar contraseña</Button>
              <Button size="sm" variant="outline" onClick={() => void accountAction(userDetail.id, "unlock")}>Desbloquear acceso</Button>
              <Button size="sm" variant="outline" onClick={() => void accountAction(userDetail.id, "logout")}>Cerrar todas sus sesiones</Button>
            </div>
            {accountMsg && <p className="mt-2 break-all rounded-xl bg-surface-2 px-3 py-2 text-xs">{accountMsg}</p>}

            {/* Estadísticas */}
            {userStats ? (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {([
                  [t("adm.us_likes_given"), userStats.likes_given],
                  [t("adm.us_super_likes"), userStats.super_likes],
                  [t("adm.us_matches"), userStats.matches],
                  [t("adm.us_messages"), userStats.messages],
                  [t("adm.us_profile_visits"), userStats.profile_visits],
                  [t("adm.us_photos"), userStats.photos],
                  [t("adm.us_reviews"), userStats.reviews],
                ] as [string, number][]).map(([label, val]) => (
                  <div key={label} className="rounded-xl bg-surface-2 p-3 text-center">
                    <p className="text-xl font-extrabold text-brand-500 dark:text-brand-300">{val}</p>
                    <p className="text-[11px] text-subtle">{label}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-subtle">{t("adm.loading_stats")}</p>
            )}

            <Link to={`/u/${userDetail.id}`} onClick={() => setUserDetail(null)}
              className="mt-4 block text-center text-sm font-semibold text-brand-500 dark:text-brand-300 hover:underline">
              {t("adm.view_public_profile")}
            </Link>
          </>
        )}
      </Modal>

      <Modal open={detail !== null} onClose={() => setDetail(null)}>
        {detail && (
          <>
            <h2 className="text-lg font-bold">{detail.stat.name}</h2>
            <p className="mt-1 text-sm text-muted">{t("adm.reports_count", { n: detail.stat.reports })}</p>
            <div className="mt-4 max-h-64 overflow-y-auto rounded-xl bg-surface-2 p-3">
              {detail.rows.map((r, i) => (
                <div key={i} className="border-b border-line py-2 text-sm last:border-0">
                  <p className="font-semibold">{blockReasonLabel(r.reason as BlockReason)}</p>
                  {r.details && <p className="text-muted">"{r.details}"</p>}
                </div>
              ))}
            </div>
            <div className="mt-5 flex gap-3">
              <Button variant="secondary" className="flex-1" onClick={() => setDetail(null)}>{t("common.close")}</Button>
              <Button className={`flex-1 ${detail.stat.banned ? "" : "!bg-red-500 hover:!bg-red-600"}`} onClick={() => toggleBan(detail.stat)}>
                {detail.stat.banned ? <RotateCcw size={16} /> : <Ban size={16} />}
                {detail.stat.banned ? t("adm.unban") : t("adm.ban")}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
