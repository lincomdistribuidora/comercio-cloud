import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ArrowRight, Building2 } from "lucide-react";
import { repository } from "../application/repository";
import { isFirebase } from "../infrastructure/firebase";

export function PublicSponsorCarousel() {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const requested = useRef(false);

  async function loadPage(nextCursor = 0, append = false) {
    if (!isFirebase || !repository.publicSponsorCarousel) { setLoading(false); return; }
    if (requested.current) return;
    requested.current = true;
    try {
      const page = await repository.publicSponsorCarousel(nextCursor);
      const withLogos = await Promise.all((page.items || []).map(async (item) => ({
        ...item,
        logoUrl: item.logoUrl || "",
      })));
      const visible = withLogos.filter((item) => item.logoUrl);
      setItems((current) => append ? [...current, ...visible] : visible);
      setTotal(page.total || 0);
      setCursor(page.nextCursor);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
      requested.current = false;
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => loadPage(0, false), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (items.length <= 1) return undefined;
    const timer = window.setTimeout(() => {
      const visibleCards = window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 2 : 1;
      const maxIndex = Math.max(0, items.length - visibleCards);
      if (index < maxIndex) {
        const nextIndex = index + 1;
        setIndex(nextIndex);
        if (nextIndex >= maxIndex - 2 && cursor != null) loadPage(cursor, true);
      } else if (cursor != null) {
        loadPage(cursor, true);
      } else {
        setIndex(0);
      }
    }, 4200);
    return () => window.clearTimeout(timer);
  }, [index, items.length, cursor]);

  useEffect(() => {
    const refresh = window.setInterval(() => {
      setIndex(0);
      loadPage(0, false);
    }, 45 * 60 * 1000);
    return () => window.clearInterval(refresh);
  }, []);

  const hasSponsors = items.length > 0;

  return (
    <section aria-label={t("publicSite.sponsors.aria")} className="border-y border-white/10 bg-[#0b1928]">
      <div className="mx-auto orbita-fluid px-5 py-12 sm:px-8">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-300">{t("publicSite.sponsors.eyebrow")}</p>
            <h2 className="mt-2 text-2xl font-bold text-white">{t("publicSite.sponsors.title")}</h2>
            {hasSponsors && <p className="mt-1 text-sm text-slate-400">{t(total === 1 ? "publicSite.sponsors.single" : "publicSite.sponsors.multiple", { total })}</p>}
          </div>
          {hasSponsors && <a href="/#/patrocinador" className="text-sm font-semibold text-cyan-200 hover:text-white">{t("publicSite.sponsors.promote")} <ArrowRight className="ml-1 inline" size={15}/></a>}
        </div>

        {loading && !hasSponsors ? (
          <p role="status" className="rounded-2xl border border-white/10 bg-white/[.04] p-10 text-center text-sm text-slate-400">{t("publicSite.sponsors.loading")}</p>
        ) : !hasSponsors ? (
          <a href="/#/patrocinador" className="group flex min-h-52 flex-col items-center justify-center rounded-3xl border border-dashed border-cyan-300/40 bg-gradient-to-br from-cyan-300/10 to-blue-500/10 px-6 py-10 text-center transition hover:border-cyan-200 hover:bg-cyan-300/15">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-cyan-300/15 text-cyan-200"><Building2 size={28}/></span>
            <h3 className="mt-4 text-2xl font-bold text-white">{t("publicSite.sponsors.publishTitle")}</h3>
            <p className="mt-2 max-w-xl text-sm text-slate-300">{t("publicSite.sponsors.publishDescription")}</p>
            <span className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-bold text-slate-950">{t("publicSite.sponsors.publishCta")} <ArrowRight size={16}/></span>
          </a>
        ) : (
          <div className="overflow-hidden">
            <div className="flex transition-transform duration-700 ease-in-out" style={{ transform: `translateX(-${items.length ? index * (100 / items.length) : 0}%)` }}>
              {items.map((item) => (
                <article key={item.id} className="w-full shrink-0 px-2 sm:w-1/2 lg:w-1/4">
                  <div className="flex h-44 flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/[.04] p-5">
                    <img src={item.logoUrl} alt={`Logo de ${item.name}`} className="h-20 max-w-full object-contain" loading="lazy"/>
                    <p className="mt-4 line-clamp-1 text-center text-sm font-semibold text-white">{item.name}</p>
                    {item.location && <p className="mt-1 line-clamp-1 text-xs text-slate-400">{item.location}</p>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
        {error && !hasSponsors && <p className="mt-3 text-center text-xs text-slate-500">{t("publicSite.sponsors.error")}</p>}
      </div>
    </section>
  );
}
