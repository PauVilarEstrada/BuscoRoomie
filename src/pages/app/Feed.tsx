import { Fragment, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Heart, MessageCircle, LayoutGrid, SlidersHorizontal, Bookmark, BellRing } from "lucide-react";
import ProfileCard from "../../components/match/ProfileCard";
import ListingCard from "../../components/match/ListingCard";
import AdSlot from "../../components/ui/AdSlot";
import Button from "../../components/ui/Button";
import { fetchCandidates, swipe, SwipeLimitError } from "../../services/matchService";
import type { ScoredCandidate } from "../../services/matchService";
import { startDirectConversation, ChatLimitError } from "../../services/chatService";
import { getUsage } from "../../services/usageService";
import { getFavoriteIds, addFavorite, removeFavorite } from "../../services/favoritesService";
import { saveSearch } from "../../services/savedSearchService";
import { useProfileStore } from "../../stores/profileStore";
import { one } from "../../types/db";
import type { Profile, Role, Usage } from "../../types/db";
import PremiumModal from "../../components/premium/PremiumModal";
import ReportModal from "../../components/match/ReportModal";
import ShareToChat from "../../components/chat/ShareToChat";
import ApplyModal from "../../components/match/ApplyModal";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { verificationLevel } from "../../lib/badges";

const VERIFIED_LEVEL = 2;
import { roleLabel } from "../../lib/labels";

const AD_EVERY = 3;

interface Filters {
  maxPrice: number | "";
  zone: string;
  role: Role | "all";
  noSmokers: boolean;
  petFriendly: boolean;
  lgbt: boolean;
  shortTerm: boolean;
  premiumOnly: boolean;
}

const DEFAULT_FILTERS: Filters = {
  maxPrice: "", zone: "", role: "all", noSmokers: false, petFriendly: false,
  lgbt: false, shortTerm: false, premiumOnly: false,
};

function matchesFilters(p: Profile, f: Filters): boolean {
  const seeker = one(p.seeker_profiles);
  const provider = one(p.provider_profiles);
  const group = one(p.group_profiles);

  if (f.role !== "all" && p.role !== f.role) return false;

  if (f.maxPrice !== "" && provider && provider.price > f.maxPrice) return false;

  if (f.zone.trim()) {
    const q = f.zone.trim().toLowerCase();
    const zones = [
      ...(seeker?.zones ?? []),
      ...(group?.zones ?? []),
      provider?.flat_location ?? "",
      p.location,
    ].map((z) => z.toLowerCase());
    if (!zones.some((z) => z.includes(q) || q.includes(z))) return false;
  }

  if (f.noSmokers && (seeker?.smoker || group?.smoker)) return false;

  if (f.petFriendly) {
    const ok = provider?.accepts_pets || seeker?.accepts_pets || group?.has_pet;
    if (!ok) return false;
  }
  if (f.lgbt && !(provider?.lgbt_friendly || seeker?.lgbt_pref)) return false;
  if (f.shortTerm && !(provider?.short_term || seeker?.short_term || group?.short_term)) return false;
  if (f.premiumOnly && !(provider?.verified_at || verificationLevel(p) >= VERIFIED_LEVEL)) return false;
  return true;
}

export default function Feed() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useProfileStore((s) => s.profile);
  const [items, setItems] = useState<ScoredCandidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [liked, setLiked] = useState<Set<string>>(new Set());
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [showFilters, setShowFilters] = useState(false);
  const [saved, setSaved] = useState(false);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [showPremium, setShowPremium] = useState(false);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<{ id: string; name: string } | null>(null);
  const [applyTarget, setApplyTarget] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    fetchCandidates(profile, null, "browse")
      .then(setItems)
      .finally(() => setLoading(false));
    void getUsage().then(setUsage);
    void getFavoriteIds().then(setFavs);
  }, [profile]);

  const visible = useMemo(
    () => items.filter((c) => matchesFilters(c.profile, filters)),
    [items, filters]
  );

  // Roles que puede ver el usuario (para el selector de tipo)
  const roleOptions = useMemo(() => {
    const set = new Set(items.map((c) => c.profile.role).filter(Boolean)) as Set<Role>;
    return [...set];
  }, [items]);

  const setF = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters({ ...filters, [k]: v });
  const activeCount =
    (filters.maxPrice !== "" ? 1 : 0) + (filters.zone ? 1 : 0) + (filters.role !== "all" ? 1 : 0) +
    (filters.noSmokers ? 1 : 0) + (filters.petFriendly ? 1 : 0) +
    (filters.lgbt ? 1 : 0) + (filters.shortTerm ? 1 : 0) + (filters.premiumOnly ? 1 : 0);

  async function like(id: string) {
    if ((usage?.likes_left ?? 1) <= 0) { setShowPremium(true); return; }
    setLiked((s) => new Set(s).add(id));
    setUsage((u) => u && { ...u, likes_left: Math.max(0, u.likes_left - 1) });
    try {
      const match = await swipe(id, true, "feed");
      if (match && match.source === "swipe") navigate(`/app/messages/${match.id}`);
    } catch (e) {
      if (e instanceof SwipeLimitError) { setUsage((u) => u && { ...u, likes_left: 0 }); setShowPremium(true); }
    }
  }

  async function message(id: string) {
    if ((usage?.chats_left ?? 1) <= 0) { setShowPremium(true); return; }
    try {
      const convId = await startDirectConversation(id);
      setUsage((u) => u && { ...u, chats_left: Math.max(0, u.chats_left - 1) });
      navigate(`/app/messages/${convId}`);
    } catch (e) {
      if (e instanceof ChatLimitError) { setUsage((u) => u && { ...u, chats_left: 0 }); setShowPremium(true); }
    }
  }

  async function toggleFav(id: string) {
    const isFav = favs.has(id);
    setFavs((s) => {
      const n = new Set(s);
      isFav ? n.delete(id) : n.add(id);
      return n;
    });
    await (isFav ? removeFavorite(id) : addFavorite(id)).catch(() => {});
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-5">
        <CardSkeleton />
        <CardSkeleton />
      </div>
    );
  }

  const chipBase = "rounded-full border px-3 py-1.5 text-xs font-medium transition";
  const chipOn = "border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400";
  const chipOff = "border-zinc-300 text-zinc-500 dark:border-zinc-700 dark:text-zinc-400";

  return (
    <div className="flex flex-col gap-4">
      {/* Barra de filtros */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("nav.feed")}</h1>
          {usage && (
            <p className="text-xs text-zinc-400">
              {t("feed.usage", { chats: usage.chats_left, likes: usage.likes_left })}
            </p>
          )}
        </div>
        <button
          onClick={() => setShowFilters((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
            showFilters || activeCount > 0
              ? "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
              : "text-zinc-500 hover:bg-surface-2"
          }`}
        >
          <SlidersHorizontal size={16} />
          {t("common.filters")}{activeCount > 0 ? ` (${activeCount})` : ""}
        </button>
      </div>

      {showFilters && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          className="overflow-hidden rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number" placeholder={t("feed.max_price")} value={filters.maxPrice}
                onChange={(e) => setF("maxPrice", e.target.value === "" ? "" : Number(e.target.value))}
                className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900"
              />
              <input
                placeholder={t("feed.zone_ph")} value={filters.zone}
                onChange={(e) => setF("zone", e.target.value)}
                className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900"
              />
            </div>
            {roleOptions.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => setF("role", "all")} className={`${chipBase} ${filters.role === "all" ? chipOn : chipOff}`}>
                  {t("feed.all")}
                </button>
                {roleOptions.map((r) => (
                  <button key={r} onClick={() => setF("role", r)} className={`${chipBase} ${filters.role === r ? chipOn : chipOff}`}>
                    {roleLabel(r)}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-1.5">
              <button onClick={() => setF("noSmokers", !filters.noSmokers)} className={`${chipBase} ${filters.noSmokers ? chipOn : chipOff}`}>
                🚭 {t("feed.no_smokers")}
              </button>
              <button onClick={() => setF("petFriendly", !filters.petFriendly)} className={`${chipBase} ${filters.petFriendly ? chipOn : chipOff}`}>
                🐾 {t("feed.pet_friendly")}
              </button>
              <button onClick={() => setF("lgbt", !filters.lgbt)} className={`${chipBase} ${filters.lgbt ? chipOn : chipOff}`}>
                🏳️‍🌈 {t("feed.lgbt")}
              </button>
              <button onClick={() => setF("shortTerm", !filters.shortTerm)} className={`${chipBase} ${filters.shortTerm ? chipOn : chipOff}`}>
                📅 {t("feed.short_term")}
              </button>
              <button onClick={() => setF("premiumOnly", !filters.premiumOnly)} className={`${chipBase} ${filters.premiumOnly ? chipOn : chipOff}`}>
                ✅ {t("feed.verified_only", "Verificados")}
              </button>
              {activeCount > 0 && (
                <button onClick={() => setFilters(DEFAULT_FILTERS)} className={`${chipBase} ${chipOff}`}>
                  {t("common.clear")}
                </button>
              )}
            </div>
            {(filters.zone || filters.maxPrice !== "") && (
              <button
                onClick={async () => {
                  const name = filters.zone
                    ? `${filters.zone}${filters.maxPrice ? ` · ${filters.maxPrice}€` : ""}`
                    : t("feed.up_to_price", { price: filters.maxPrice });
                  await saveSearch(name, "feed", { zone: filters.zone, maxPrice: filters.maxPrice }).catch(() => {});
                  setSaved(true);
                  setTimeout(() => setSaved(false), 2000);
                }}
                className="mt-1 inline-flex items-center gap-1.5 self-start rounded-full bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
              >
                <BellRing size={14} /> {saved ? t("feed.search_saved") : t("feed.save_search")}
              </button>
            )}
          </div>
        </motion.div>
      )}

      {visible.length === 0 ? (
        <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/10 dark:text-brand-400">
            <LayoutGrid size={30} />
          </span>
          <div>
            <h2 className="text-lg font-bold">{t("feed.empty_title")}</h2>
            <p className="mt-1 text-sm text-muted">
              {activeCount > 0 ? t("feed.empty_filters") : t("feed.empty_widen")}
            </p>
          </div>
        </div>
      ) : (
        visible.map((c, i) => (
          <Fragment key={c.profile.id}>
            {usage?.ads && i > 0 && i % AD_EVERY === 0 && (
              <AdSlot slot="feed" format="horizontal" className="h-24 w-full" />
            )}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.3 }}
            >
              {(() => {
                const cardFooter = (
                  <div className="flex gap-2">
                    <Button variant={liked.has(c.profile.id) ? "secondary" : "primary"} className="flex-1"
                      disabled={liked.has(c.profile.id)} onClick={() => like(c.profile.id)}>
                      <Heart size={16} fill={liked.has(c.profile.id) ? "currentColor" : "none"} />
                      {liked.has(c.profile.id) ? t("feed.sent") : t("feed.like")}
                    </Button>
                    <Button variant="secondary" className="flex-1" onClick={() => message(c.profile.id)}>
                      <MessageCircle size={16} /> {t("feed.message")}
                    </Button>
                    <button onClick={() => toggleFav(c.profile.id)} aria-label={t("feed.save_fav")}
                      className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border transition ${
                        favs.has(c.profile.id) ? "border-brand-500 bg-brand-50 text-brand-500 dark:bg-brand-500/10" : "border-zinc-200 text-zinc-400 hover:text-brand-500 dark:border-zinc-700"
                      }`}>
                      <Bookmark size={18} fill={favs.has(c.profile.id) ? "currentColor" : "none"} />
                    </button>
                  </div>
                );
                const applyAction = c.profile.role === "room_provider"
                  ? { label: t("feed.apply_room"), onClick: () => setApplyTarget(c.profile.id) } : undefined;
                return c.profile.role === "room_provider" ? (
                  <ListingCard profile={c.profile} me={profile} onReport={() => setReportTarget(c.profile.id)} onShare={() => setShareTarget(c.profile)} extraAction={applyAction} footer={cardFooter} />
                ) : (
                  <ProfileCard profile={c.profile} me={profile} expandable onReport={() => setReportTarget(c.profile.id)} onShare={() => setShareTarget(c.profile)} footer={cardFooter} />
                );
              })()}
            </motion.div>
          </Fragment>
        ))
      )}

      <PremiumModal open={showPremium} onClose={() => setShowPremium(false)}
        reason={usage?.likes_left === 0 || usage?.chats_left === 0 ? "limit" : undefined} />
      <ReportModal targetId={reportTarget} onClose={() => setReportTarget(null)} />
      <ShareToChat profileId={shareTarget?.id ?? null} profileName={shareTarget?.name} onClose={() => setShareTarget(null)} />
      <ApplyModal providerId={applyTarget} onClose={() => setApplyTarget(null)} />
    </div>
  );
}
