import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MenuImage } from "./MenuImage";
import { companyAppearance } from "../domain/companyAppearance.js";
export function PublicMenus({ store }) {
  const { t } = useTranslation();
  const menus = useMemo(() => store.menus || [], [store.menus]);
  const [selected, setSelected] = useState(menus[0]?.id || ""),
    [search, setSearch] = useState(""),
    [category, setCategory] = useState(""),
    [page, setPage] = useState(1);
  const selectedId = menus.some((m) => m.id === selected) ? selected : menus[0]?.id || "";
  const menu = menus.find((m) => m.id === selectedId) || menus[0];
  if (!menu) return null;
  const options = [
    ...new Set(menu.items.map((i) => i.category).filter(Boolean)),
  ];
  const normalized = (value) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const filtered = menu.items.filter(
    (i) =>
      (!category || i.category === category) &&
      normalized(i.name + " " + i.description).includes(normalized(search)),
  );
  const currency = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: store.currency || "BRL",
  });
  const appearance = companyAppearance(
    store.appearance.backgroundColor,
    menu.accentColor || store.appearance.accentColor,
    store.appearance.fontFamily,
  );
  return (
    <section
      id="cardapios"
      className="scroll-mt-28 space-y-7"
      aria-label={t("publicMenus.storeMenus")}
    >
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-brand">
          {t("publicMenus.selectedByStore")}
        </p>
        <h2 className="mt-2 text-3xl font-semibold sm:text-4xl">
          {t("publicMenus.title")}
        </h2>
        <p className="mt-3 max-w-2xl leading-relaxed">
          {t("publicMenus.description")}
        </p>
      </div>
      {menus.length > 1 && (
        <div
          className="flex flex-wrap gap-3"
          role="group"
          aria-label={t("publicMenus.chooseMenu")}
        >
          {menus.map((m) => (
            <button
              type="button"
              key={m.id}
              aria-pressed={m.id === menu.id}
              onClick={() => {
                setSelected(m.id);
                setCategory("");
                setSearch("");
                setPage(1);
              }}
              className={`rounded-full border px-5 py-3 text-sm font-semibold ${m.id === menu.id ? "bg-surface ring-2 ring-current" : "opacity-75"}`}
            >
              {m.name}
            </button>
          ))}
        </div>
      )}
      <div
        className="overflow-hidden rounded-3xl border border-current/15 bg-surface"
        style={appearance}
      >
        {menu.coverImageId && (
          <MenuImage
            tenantId={store.tenantId}
            id={menu.coverImageId}
            alt={t("publicMenus.menuImageAlt", { name: menu.name })}
            publicView
            className="h-48 w-full object-cover sm:h-64"
          />
        )}
        <div className="space-y-6 p-5 sm:p-8">
          <div className="max-w-3xl">
            <h3 className="text-2xl font-semibold text-brand">{menu.name}</h3>
            {menu.description && (
              <p className="mt-3 whitespace-pre-line leading-relaxed">
                {menu.description}
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              {t("publicMenus.search")}
              <input
                type="search"
                value={search}
                placeholder={t("publicMenus.searchPlaceholder")}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="mt-2"
              />
            </label>
            <label className="text-sm font-medium">
              {t("publicMenus.category")}
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="mt-2"
              >
                <option value="">{t("publicMenus.allCategories")}</option>
                {options.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          </div>
          <div
            className={
              menu.layout === "list"
                ? "space-y-4"
                : "grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
            }
          >
            {filtered.slice((page - 1) * 18, page * 18).map((item) => (
              <article
                key={item.id}
                className={`overflow-hidden rounded-2xl border border-current/15 bg-surface ${menu.layout === "list" ? "flex flex-col gap-4 p-4 sm:flex-row" : ""}`}
              >
                <div
                  className={
                    menu.layout === "list" ? "sm:w-32 sm:shrink-0" : ""
                  }
                >
                  <MenuImage
                    publicView
                    tenantId={store.tenantId}
                    id={item.imageId}
                    alt={t("publicMenus.itemImageAlt", { name: item.name })}
                    className={
                      menu.layout === "list"
                        ? "max-h-40 w-full rounded-xl object-contain sm:h-28"
                        : "h-48 w-full object-cover"
                    }
                  />
                </div>
                <div
                  className={
                    menu.layout === "list" ? "min-w-0 flex-1" : "space-y-3 p-5"
                  }
                >
                  {item.category && (
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand">
                      {item.category}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap justify-between gap-3">
                    <h4 className="min-w-0 flex-1 break-words text-lg font-semibold">
                      {item.name}
                    </h4>
                    <p className="font-semibold">
                      {item.price == null
                        ? t("publicMenus.priceOnRequest")
                        : currency.format(item.price / 100)}
                    </p>
                  </div>
                  {item.description && (
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">
                      {item.description}
                    </p>
                  )}
                  {item.availability && (
                    <p
                      className={`mt-4 inline-block rounded-full px-3 py-1 text-xs font-semibold ${item.availability === "unavailable" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-950"}`}
                    >
                      {item.availability === "unavailable"
                        ? t("publicMenus.unavailable")
                        : item.availability === "consult"
                          ? t("publicMenus.availabilityOnRequest")
                          : typeof item.stock === "number"
                            ? t("publicMenus.stockAvailable", { count: item.stock })
                             : t("publicMenus.available")}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
          {!filtered.length && (
            <p className="py-8 text-center">
              {t("publicMenus.noItems")}
            </p>
          )}
          {filtered.length > 18 && (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                className="rounded-xl border px-4 py-2"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {t("publicMenus.previous")}
              </button>
              <span className="text-sm">
                {t("publicMenus.pageOf", { page, total: Math.ceil(filtered.length / 18) })}
              </span>
              <button
                type="button"
                className="rounded-xl border px-4 py-2"
                disabled={page * 18 >= filtered.length}
                onClick={() => setPage((p) => p + 1)}
              >
                {t("publicMenus.next")}
              </button>
            </div>
          )}
          <p className="text-xs opacity-75">
            {t("publicMenus.imageDisclaimer")}
          </p>
        </div>
      </div>
    </section>
  );
}
