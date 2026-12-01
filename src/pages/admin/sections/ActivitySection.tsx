import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { card, Metric } from "../../../components/admin/AdminUi";
import * as admin from "../../../services/adminService";

/** Actividad: swipes, sesiones y eventos de uso. */
export default function ActivitySection({ overview }: { overview: admin.AdminOverview | null }) {
  const { t } = useTranslation();
  const [events, setEvents] = useState<admin.EventStat[]>([]);
  useEffect(() => {
    void (async () => setEvents(await admin.getEvents(30).catch(() => [])))();
  }, []);
  return (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label={t("adm.m_swipes_today")} value={overview?.swipes_today} />
            <Metric label={t("adm.m_likes_match")} value={overview?.swipes_match} />
            <Metric label={t("adm.m_likes_feed")} value={overview?.swipes_feed} />
            <Metric label={t("adm.m_sessions_7d")} value={overview?.sessions_7d} />
          </div>
          <div className={card}>
            <h2 className="mb-3 text-sm font-semibold text-muted">{t("adm.events_30d")}</h2>
            {events.length === 0 ? <p className="text-sm text-subtle">{t("adm.no_events")}</p> : (
              <table className="w-full text-sm">
                <thead><tr className="text-xs text-subtle"><th className="py-1 text-left">{t("adm.col_type")}</th><th className="text-left">{t("adm.col_element")}</th><th className="text-right">{t("adm.col_total")}</th></tr></thead>
                <tbody>
                  {events.map((e, i) => (
                    <tr key={i} className="border-t border-line">
                      <td className="py-1.5 font-medium">{e.type}</td>
                      <td className="text-muted">{e.target}</td>
                      <td className="text-right font-bold">{e.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
  );
}
