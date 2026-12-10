import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Field, Button } from "../components/ui";
import { Autocomplete } from "../components/Autocomplete";
import { MenuImage } from "../components/MenuImage";
import { menuMedia } from "../application/menuMedia";
import { menuStatus, validateMenu } from "../domain/menus.js";
import { can } from "../domain/policy.js";
import { usePanelBack } from "../application/usePanelBack";
const newItem = () => ({
  id: crypto.randomUUID(),
  name: "",
  description: "",
  category: "",
  price: null,
  stock: null,
  productId: "",
  imageId: "",
  active: true,
});
const newMenu = () => ({
  id: crypto.randomUUID(),
  version: 0,
  name: "",
  description: "",
  active: false,
  startAt: "",
  endAt: "",
  layout: "grid",
  stockDisplay: "hidden",
  accentColor: "",
  coverImageId: "",
  items: [],
});
function localTime(value) {
  if (!value) return "";
  const d = new Date(value);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
function ImageField({
  tenantId,
  id,
  onChange,
  label,
  disabled,
  onError,
  onBusyChange,
}) {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <MenuImage
        tenantId={tenantId}
        id={id}
        alt={label}
        className="h-32 max-w-full rounded-xl object-contain"
      />
      <label className="block text-sm font-medium">
        {label}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={disabled || busy}
          onChange={async (e) => {
            const input = e.currentTarget,
              file = input.files?.[0];
            if (!file) return;
            setBusy(true);
            onBusyChange?.(true);
            try {
              const record = await menuMedia.upload(tenantId, file);
              onChange(record.id);
            } catch (e) {
              onError(e.message);
            } finally {
              setBusy(false);
              onBusyChange?.(false);
              input.value = "";
            }
          }}
        />
      </label>
      {busy && <p role="status">{t("menusPage.uploadingImage")}</p>}
      {id && (
        <button
          type="button"
          className="text-sm underline"
          disabled={disabled || busy}
          onClick={() => onChange("")}
        >
          {t("menusPage.removeImage")}
        </button>
      )}
    </div>
  );
}
export function Menus({ data, tenantId, member, run, busy }) {
  const { t, i18n } = useTranslation();
  const statusLabels = { inactive: t("menusPage.status.inactive"), scheduled: t("menusPage.status.scheduled"), expired: t("menusPage.status.expired"), live: t("menusPage.status.live") };
  const locale = i18n.language === "ja" ? "ja-JP" : i18n.language === "en" ? "en-US" : "pt-BR";
  const [edit, setEdit] = useState(null),
    [search, setSearch] = useState(""),
    [filter, setFilter] = useState("all"),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [now, setNow] = useState(Date.now),
    [uploads, setUploads] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  usePanelBack(
    () => {
      setEdit(null);
      setError("");
    },
    !!edit && uploads === 0,
    10,
  );
  if (!can(member, "website.manage"))
    return <Card>{t("menusPage.noPermission")}</Card>;
  const menus = data.menus || [],
    filtered = menus.filter(
      (m) =>
        m.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()) &&
        (filter === "all" || menuStatus(m, now) === filter),
    );
  const change = (key, value) => setEdit((m) => ({ ...m, [key]: value }));
  const itemChange = (id, key, value) =>
    setEdit((m) => ({
      ...m,
      items: m.items.map((i) => (i.id === id ? { ...i, [key]: value } : i)),
    }));
  async function save(e) {
    e.preventDefault();
    if (uploads) return;
    setError("");
    setSaving(true);
    try {
      const clean = validateMenu(edit, data.products);
      if (
        (await run("menuSave", {
          ...clean,
          expectedVersion: edit.version || 0,
        })) === false
      )
        return;
      try {
        await menuMedia.sync(tenantId, clean);
      } catch {
        setEdit({ ...clean, version: (edit.version || 0) + 1 });
        setError(t("menusPage.saveError"));
        return;
      }
      setEdit(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }
  if (edit)
    return (
      <form onSubmit={save} className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">
              {edit.version ? t("menusPage.editMenu") : t("menusPage.newMenu")}
            </h2>
            <p className="mt-1 text-sm">
              {t("menusPage.siteItemsOnly")}
            </p>
          </div>
          <Button
            type="button"
            secondary
            disabled={uploads > 0}
            onClick={() => {
              setEdit(null);
              setError("");
            }}
          >
            {t("menusPage.backToMenus")}
          </Button>
        </div>
        <Card title={t("menusPage.presentation")}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={t("menusPage.menuName")}
              required
              maxLength={120}
              value={edit.name}
              onChange={(e) => change("name", e.target.value)}
            />
            <Field label={t("menusPage.description")}>
              <textarea
                rows={3}
                maxLength={1200}
                value={edit.description}
                onChange={(e) => change("description", e.target.value)}
              />
            </Field>
            <Field
              label={t("menusPage.publishStart")}
              type="datetime-local"
              value={localTime(edit.startAt)}
              onChange={(e) =>
                change(
                  "startAt",
                  e.target.value ? new Date(e.target.value).toISOString() : "",
                )
              }
            />
            <Field
              label={t("menusPage.publishEnd")}
              type="datetime-local"
              value={localTime(edit.endAt)}
              onChange={(e) =>
                change(
                  "endAt",
                  e.target.value ? new Date(e.target.value).toISOString() : "",
                )
              }
            />
            <Field label={t("menusPage.layout")}>
              <select
                value={edit.layout}
                onChange={(e) => change("layout", e.target.value)}
              >
                <option value="grid">{t("menusPage.gridWithPhotos")}</option>
                <option value="list">{t("menusPage.compactList")}</option>
              </select>
            </Field>
            <Field label={t("menusPage.stockOnSite")}>
              <select
                value={edit.stockDisplay}
                onChange={(e) => change("stockDisplay", e.target.value)}
              >
                <option value="hidden">{t("menusPage.hideStock")}</option>
                <option value="availability">{t("menusPage.showAvailability")}</option>
                <option value="quantity">{t("menusPage.showQuantity")}</option>
              </select>
            </Field>
            <div>
              <Field
                label={t("menusPage.accentColor")}
                type="color"
                value={
                  edit.accentColor || data.settings.accentColor || "#147d64"
                }
                onChange={(e) => change("accentColor", e.target.value)}
              />
              <button
                type="button"
                className="mt-2 text-sm underline"
                onClick={() => change("accentColor", "")}
              >
                {t("menusPage.useStoreColor")}
              </button>
            </div>
            <label className="flex items-center gap-2">
              <input
                className="w-auto"
                type="checkbox"
                checked={edit.active}
                onChange={(e) => change("active", e.target.checked)}
              />
              {t("menusPage.publishMenu")}
            </label>
            <div className="sm:col-span-2">
              <ImageField
                tenantId={tenantId}
                label={t("menusPage.coverImage")}
                id={edit.coverImageId}
                onChange={(id) => change("coverImageId", id)}
                disabled={busy || saving}
                onBusyChange={(value) =>
                  setUploads((n) => n + (value ? 1 : -1))
                }
                onError={setError}
              />
            </div>
          </div>
          <p className="mt-4 text-sm">
            {t("menusPage.dateTimezone", { timezone: Intl.DateTimeFormat().resolvedOptions().timeZone })}
          </p>
        </Card>
        <Card title={t("menusPage.itemsTitle")}>
          <p className="mb-4 text-sm">
            {t("menusPage.itemsPolicy")}
          </p>
          <div className="space-y-5">
            {edit.items.map((item, index) => (
              <details
                key={item.id}
                open={index === edit.items.length - 1}
                className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700"
              >
                <summary className="cursor-pointer font-semibold">
                  {item.name || t("menusPage.newItem", { number: index + 1 })}{" "}
                  <span className="ml-2 text-xs font-normal">
                    {item.active ? t("menusPage.active") : t("menusPage.hidden")} · {t("menusPage.itemDetails")}
                  </span>
                </summary>
                <fieldset className="mt-5 grid gap-4 sm:grid-cols-2">
                  <legend className="px-2 font-semibold">
                    {t("menusPage.itemNumber", { number: index + 1 })}
                  </legend>
                  <Field
                    label={t("menusPage.linkProduct", { number: index + 1 })}
                  >
                    <Autocomplete
                      value={item.productId}
                      options={data.products
                        .filter((p) => !p.archived || p.id === item.productId)
                        .map((p) => ({
                          value: p.id,
                          label: p.name + (p.archived ? ` ${t("menusPage.productArchived")}` : ""),
                          searchText: [p.name, p.sku, p.category].join(" "),
                        }))}
                      onChange={(id) => {
                        const p = data.products.find((p) => p.id === id);
                        setEdit((m) => ({
                          ...m,
                          items: m.items.map((i) =>
                            i.id === item.id
                              ? {
                                  ...i,
                                  productId: id,
                                  ...(p
                                    ? {
                                        name: p.name,
                                        price: p.price,
                                        category: p.category || "",
                                        description: p.description || "",
                                      }
                                    : {}),
                                }
                              : i,
                          ),
                        }));
                      }}
                    />
                  </Field>
                  <div className="flex items-center">
                    <button
                      type="button"
                      className="text-sm underline"
                      onClick={() => itemChange(item.id, "productId", "")}
                    >
                      {t("menusPage.useStandaloneItem")}
                    </button>
                  </div>
                  <Field
                    label={t("menusPage.itemName", { number: index + 1 })}
                    required
                    maxLength={120}
                    value={item.name}
                    onChange={(e) =>
                      itemChange(item.id, "name", e.target.value)
                    }
                  />
                  <Field
                    label={t("menusPage.category", { number: index + 1 })}
                    maxLength={80}
                    placeholder={t("menusPage.categoryPlaceholder")}
                    value={item.category}
                    onChange={(e) =>
                      itemChange(item.id, "category", e.target.value)
                    }
                  />
                  <Field
                    label={t("menusPage.price", { number: index + 1 })}
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.price == null ? "" : item.price / 100}
                    onChange={(e) =>
                      itemChange(
                        item.id,
                        "price",
                        e.target.value === ""
                          ? null
                          : Math.round(Number(e.target.value) * 100),
                      )
                    }
                  />
                  <Field
                    label={t("menusPage.manualQuantity", { number: index + 1 })}
                    type="number"
                    min="0"
                    step="1"
                    disabled={!!item.productId}
                    value={item.stock ?? ""}
                    onChange={(e) =>
                      itemChange(
                        item.id,
                        "stock",
                        e.target.value === "" ? null : Number(e.target.value),
                      )
                    }
                  />
                  <Field label={t("menusPage.itemDescription", { number: index + 1 })}>
                    <textarea
                      maxLength={800}
                      value={item.description}
                      onChange={(e) =>
                        itemChange(item.id, "description", e.target.value)
                      }
                    />
                  </Field>
                  <ImageField
                    tenantId={tenantId}
                    label={t("menusPage.illustration", { number: index + 1 })}
                    id={item.imageId}
                    onChange={(id) => itemChange(item.id, "imageId", id)}
                    disabled={busy || saving}
                    onBusyChange={(value) =>
                      setUploads((n) => n + (value ? 1 : -1))
                    }
                    onError={setError}
                  />
                  <label className="flex items-center gap-2">
                    <input
                      className="w-auto"
                      type="checkbox"
                      checked={item.active}
                      onChange={(e) =>
                        itemChange(item.id, "active", e.target.checked)
                      }
                    />
                    {t("menusPage.showItem")}
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <button
                      type="button"
                      disabled={index === 0}
                      className="text-sm underline"
                      onClick={() => {
                        const items = [...edit.items];
                        [items[index - 1], items[index]] = [
                          items[index],
                          items[index - 1],
                        ];
                        change("items", items);
                      }}
                    >
                      {t("menusPage.moveUp")}
                    </button>
                    <button
                      type="button"
                      className="text-sm underline"
                      onClick={() =>
                        change(
                          "items",
                          edit.items.filter((i) => i.id !== item.id),
                        )
                      }
                    >
                      {t("menusPage.removeItem")}
                    </button>
                  </div>
                </fieldset>
              </details>
            ))}
          </div>
          <Button
            type="button"
            onClick={() => change("items", [...edit.items, newItem()])}
          >
            {t("menusPage.addItem")}
          </Button>
          <p className="mt-3 text-xs">
            {t("menusPage.imageLimit")}
          </p>
        </Card>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">
            {error}
          </p>
        )}
        <div className="flex gap-3">
          <Button disabled={busy || saving || uploads > 0}>
            {saving ? t("menusPage.saving") : t("menusPage.saveMenu")}
          </Button>
          <Button
            type="button"
            secondary
            disabled={saving || uploads > 0}
            onClick={() => setEdit(null)}
          >
            {t("menusPage.cancel")}
          </Button>
        </div>
      </form>
    );
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap justify-between gap-3">
        <p className="text-sm">
          {t("menusPage.createMenus")}
        </p>
        <Button
          onClick={() => {
            setError("");
            setEdit(newMenu());
          }}
        >
          {t("menusPage.newMenu")}
        </Button>
      </div>
      <Card title={t("menusPage.yourMenus")}>
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <Field
            label={t("menusPage.searchMenu")}
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <Field label={t("menusPage.menuStatus")}>
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">{t("menusPage.all")}</option>
              {Object.entries(statusLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.slice((page - 1) * 12, page * 12).map((m) => (
            <article key={m.id} className="rounded-2xl border p-4">
              <p className="text-xs font-semibold text-brand">
                {statusLabels[menuStatus(m, now)]}
              </p>
              <h3 className="mt-2 text-lg font-semibold">{m.name}</h3>
              <p className="mt-2 text-sm">
                {{t("menusPage.itemsCount", { count: m.items.length })} ·{" "}
                {m.stockDisplay === "hidden"
                  ? t("menusPage.stockHidden")
                  : t("menusPage.stockVisible")}
              </p>
              <p className="mt-1 text-xs">
                {m.startAt
                  ? new Date(m.startAt).toLocaleString(locale)
                  : t("menusPage.noStart")}{" "}
                →{" "}
                {m.endAt
                  ? new Date(m.endAt).toLocaleString(locale)
                  : t("menusPage.noEnd")}
              </p>
              <div className="mt-4 flex gap-3">
                <Button
                  secondary
                  onClick={() => {
                    setError("");
                    setEdit(structuredClone(m));
                  }}
                >
                  {t("menusPage.editMenu")}
                </Button>
                <button
                  type="button"
                  className="text-sm underline"
                  disabled={busy}
                  onClick={async () => {
                    if (
                      confirm(
                        t("menusPage.confirmDelete", { name: m.name }),
                      )
                    )
                      await run("menuDelete", {
                        id: m.id,
                        confirmName: m.name,
                        expectedVersion: m.version,
                      });
                  }}
                >
                  Excluir
                </button>
              </div>
            </article>
          ))}
        </div>
        {!filtered.length && (
          <p className="py-8 text-center text-sm">
            {t("menusPage.empty")}
          </p>
        )}
        <div className="mt-5 flex justify-between gap-3">
          <Button
            secondary
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </Button>
          <span className="text-sm">{t("menusPage.menuCount", { count: filtered.length })}</span>
          <Button
            secondary
            disabled={page * 12 >= filtered.length}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      </Card>
    </div>
  );
}
