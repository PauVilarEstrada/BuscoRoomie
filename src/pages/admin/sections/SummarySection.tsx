import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Ban, Users, Flag, BadgeCheck, Eye, Activity } from "lucide-react";
import { LineChart, Donut, BarChart } from "../../../components/admin/Charts";
import { card, Metric } from "../../../components/admin/AdminUi";
import * as admin from "../../../services/adminService";

/** Resumen: métricas generales y actividad de los últimos 30 días. */
export default function SummarySection({ overview }: { overview: admin.AdminOverview | null }) {
  const { t } = useTranslation();
  const [series, setSeries] = useState<admin.TimePoint[]>([]);
  const [dist, setDist] = useState<admin.Distribution | null>(null);
  useEffect(() => {
    void (async () => {
      const [ts, d] = await Promise.all([admin.getTimeseries(30).catch(() => []), admin.getDistribution().catch(() => null)]);
      setSeries(ts);
      setDist(d);
    })();
  }, []);
  return (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Metric label={t("adm.m_users")} value={overview?.users_total} icon={Users} />
            <Metric label={t("adm.m_active_24h")} value={overview?.active_24h} icon={Activity} color="text-emerald-500" />
            <Metric label={t("adm.m_active_7d")} value={overview?.active_7d} icon={Activity} color="text-emerald-500" />
            <Metric label="Verificaciones pendientes" value={overview?.pending_ids} icon={BadgeCheck} color="text-amber-500" />
            <Metric label={t("adm.m_listings")} value={overview?.listings} />
            <Metric label={t("adm.m_listing_views")} value={overview?.listing_views} icon={Eye} color="text-sky-500" />
            <Metric label={t("adm.m_matches")} value={overview?.matches_total} />
            <Metric label={t("adm.m_messages_today")} value={overview?.messages_today} />
            <Metric label={t("adm.m_groups")} value={overview?.groups_total} />
            <Metric label={t("adm.m_reviews")} value={overview?.reviews_total} />
            <Metric label={t("adm.m_open_reports")} value={overview?.open_tickets} icon={Flag} color="text-red-500" />
            <Metric label={t("adm.m_banned")} value={overview?.banned} icon={Ban} color="text-red-500" />
          </div>
          <div className={card}>
            <h2 className="mb-2 text-sm font-semibold text-muted">{t("adm.activity_30d")}</h2>
            <LineChart data={series as unknown as { day: string; [k: string]: string | number }[]}
              keys={["signups", "matches", "messages", "likes"]} />
          </div>
          {dist && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className={card}><h2 className="mb-3 text-sm font-semibold text-muted">{t("adm.verification")}</h2><Donut data={dist.verification} /></div>
              <div className={card}><h2 className="mb-3 text-sm font-semibold text-muted">{t("adm.modes")}</h2><BarChart data={dist.roles} /></div>
            </div>
          )}
        </div>
  );
}
