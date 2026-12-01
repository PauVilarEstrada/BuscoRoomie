import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BarChart } from "../../../components/admin/Charts";
import { card } from "../../../components/admin/AdminUi";
import * as admin from "../../../services/adminService";
import WaitlistCard from "./WaitlistCard";

/** Conexiones por ciudad. */
export default function ConnectionsSection() {
  const { t } = useTranslation();
  const [geo, setGeo] = useState<admin.GeoPoint[]>([]);
  useEffect(() => {
    void (async () => setGeo(await admin.getGeo(30).catch(() => [])))();
  }, []);
  return (
        <div className="flex flex-col gap-4">
          <div className={card}>
            <h2 className="mb-3 text-sm font-semibold text-muted">{t("adm.connections_by_city")}</h2>
            {geo.length === 0 ? <p className="text-sm text-subtle">{t("adm.no_connections")}</p> : (
              <>
                <BarChart data={geo.slice(0, 8).map((g) => ({ key: g.city, value: g.sessions }))} />
                <table className="mt-4 w-full text-sm">
                  <thead><tr className="text-xs text-subtle"><th className="py-1 text-left">{t("adm.col_city")}</th><th className="text-right">{t("adm.col_sessions")}</th><th className="text-right">{t("adm.col_users")}</th></tr></thead>
                  <tbody>
                    {geo.map((g, i) => (
                      <tr key={i} className="border-t border-line">
                        <td className="py-1.5 font-medium">{g.city}{g.country ? ` (${g.country})` : ""}</td>
                        <td className="text-right">{g.sessions}</td>
                        <td className="text-right text-muted">{g.users}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </div>
          <WaitlistCard />
        </div>
  );
}
