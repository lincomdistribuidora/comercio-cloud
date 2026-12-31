import { isMirror } from "../infrastructure/mirrorSession.js";
import { isFirebase } from "../infrastructure/firebase";
import { InstagramConnection } from "../components/InstagramConnection";
import { LinkInspection } from "../components/LinkInspection";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card, Field, Button } from "../components/ui";
import { validateStorefront, publicUrl } from "../domain/storefront.js";
import { syncPublicLogo } from "../application/publicLogo";
import { can } from "../domain/policy.js";
function previewLink(value) {
  try {
    return publicUrl(value);
  } catch {
    return "";
  }
}
export function WebsiteSettings({ data, member, tenantId, run, busy, onOpenRecruitment }) {
  const { t } = useTranslation();
  const [site, setSite] = useState(() =>
    validateStorefront(data.settings.publicSite || {}),
  ),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false),
    [saved, setSaved] = useState(false);
  const path =
    data.subscription?.storeAccess?.path?.replace(/login$/, "home") || "";

  const storefrontHref = path
    ? `${window.location.origin}/#/${path.replace(/^\/+/, "")}`
    : "";
  if (!can(member, "website.manage"))
    return <Card>Sem permissão para gerenciar o site.</Card>;
  const change = (field, value) => {
    setSaved(false);
    setSite((s) => ({ ...s, [field]: value }));
  };
  const socialChange = (index, field, value) =>
    change(
      "socials",
      site.socials.map((s, i) => (i === index ? { ...s, [field]: value } : s)),
    );
  const postChange = (index, field, value) =>
    change(
      "posts",
      site.posts.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    );
  const newsChange = (index, field, value) =>
    change("news", site.news.map((item, i) => i === index ? { ...item, [field]: value } : item));
  async function save(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const valid = validateStorefront(site);
      if (!isFirebase && !isMirror && valid.enabled && data.settings.logoId)
        await syncPublicLogo(tenantId, data.settings.logoId);
      if ((await run("websiteSettings", valid)) !== false) setSaved(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <form onSubmit={save} className="space-y-6">
      {(isFirebase || isMirror) && data.settings.enabledModules?.includes("recruitment") && can(member, "recruitment.manage") && <Card title={t("nav.recruitment")}>
        <p className="text-sm">Gerencie vagas, candidaturas e destaques do site pelo módulo de recrutamento.</p>
        <Button type="button" secondary onClick={onOpenRecruitment}>Configurar vagas e recrutamento</Button>
      </Card>}
      <Card title={t("websiteSettings.publicAddress")}>
        {storefrontHref && (
          <a
            className="break-all text-brand underline"
            href={storefrontHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            {storefrontHref}
          </a>
        )}
        <p className="mt-2 text-sm">
          Divulgue este endereço após publicar. A página mostra somente as
          informações preenchidas neste módulo.
        </p>
        <label className="mt-4 flex items-center gap-2">
          <input
            className="w-auto"
            type="checkbox"
            checked={site.enabled}
            onChange={(e) => change("enabled", e.target.checked)}
          />
          {t("websiteSettings.publishStore")}
        </label>
      </Card>
      <Card title={t("websiteSettings.presentationContact")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("websiteSettings.headline")}
            value={site.headline}
            maxLength={140}
            onChange={(e) => change("headline", e.target.value)}
          />
          <Field
            label={t("websiteSettings.publicAddressField")}
            value={site.address}
            maxLength={300}
            onChange={(e) => change("address", e.target.value)}
          />
          <Field
            label={t("websiteSettings.googleMaps")}
            type="url"
            value={site.mapsUrl}
            onChange={(e) => change("mapsUrl", e.target.value)}
            placeholder="https://maps.app.goo.gl/..."
          />
          <Field label={t("websiteSettings.aboutStore")}>
            <textarea
              value={site.description}
              maxLength={1600}
              rows={4}
              onChange={(e) => change("description", e.target.value)}
            />
          </Field>
          <div className="space-y-4">
            <Field
              label={t("websiteSettings.phone")}
              placeholder="+55 27 99999-9999"
              value={site.phone}
              onChange={(e) => change("phone", e.target.value)}
            />
            <Field
              label={t("websiteSettings.whatsapp")}
              value={site.whatsapp}
              placeholder="+55 27 99999-9999"
              onChange={(e) => change("whatsapp", e.target.value)}
            />
          </div>
          <Field label={t("websiteSettings.whatsappMessage")}>
            <textarea
              value={site.message}
              maxLength={500}
              onChange={(e) => change("message", e.target.value)}
            />
          </Field>
        </div>
      </Card>
      <InstagramConnection key={tenantId} tenantId={tenantId} />
      <Card title={t("websiteSettings.socialLinks")}>
        <p className="mb-4 text-sm">
          {t("websiteSettings.socialHelp")}
        </p>
        <div className="space-y-4">
          {site.socials.map((s, i) => (
            <fieldset
              key={i}
              className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2"
            >
              <legend className="px-2">{t("websiteSettings.linkNumber", { number: i + 1 })}</legend>
              <Field label={t("websiteSettings.type")}>
                <select
                  value={s.kind}
                  onChange={(e) => socialChange(i, "kind", e.target.value)}
                >
                  {["instagram", "facebook", "whatsapp", "other"].map((k) => (
                    <option key={k} value={k}>
                      {k === "other" ? t("websiteSettings.otherWebsite") : k}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={t("websiteSettings.siteName")}
                value={s.label}
                maxLength={60}
                onChange={(e) => socialChange(i, "label", e.target.value)}
              />
              <Field
                label={t("websiteSettings.publicHttps")}
                type="url"
                required
                value={s.url}
                onChange={(e) => socialChange(i, "url", e.target.value)}
              />
              {previewLink(s.url) && (
                <a
                  className="text-sm underline"
                  href={previewLink(s.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t("websiteSettings.openCheck")}
                </a>
              )}
              <LinkInspection key={s.url} url={s.url} tenantId={tenantId} />
              <label className="flex items-center gap-2">
                <input
                  className="w-auto"
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => socialChange(i, "enabled", e.target.checked)}
                />
                {t("websiteSettings.confirmedLink")}
              </label>
              <button
                type="button"
                className="text-left text-sm underline"
                onClick={() => {
                  change(
                    "socials",
                    site.socials.filter((_, n) => n !== i),
                  );
                  change(
                    "posts",
                    site.posts.filter((p) => p.socialUrl !== s.url),
                  );
                }}
              >
                {t("websiteSettings.removeLink")}
              </button>
            </fieldset>
          ))}
        </div>
        <Button
          type="button"
          disabled={site.socials.length >= 10}
          onClick={() =>
            change("socials", [
              ...site.socials,
              {
                kind: "instagram",
                label: "Instagram",
                url: "",
                enabled: false,
              },
            ])
          }
        >
          {t("websiteSettings.addSocial")}
        </Button>
      </Card>
      <Card title={t("websiteSettings.realEstateNews")}>
        <p className="mb-4 text-sm">Publique comunicados, novidades e conteúdos próprios diretamente no site da imobiliária ou do corretor. Estas notícias não precisam de link em rede social.</p>
        <div className="space-y-4">
          {site.news.map((item, i) => (
            <fieldset key={i} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
              <legend className="px-2">{t("websiteSettings.newsNumber", { number: i + 1 })}</legend>
              <Field label={t("websiteSettings.date")} type="date" value={item.date} onChange={(e) => newsChange(i, "date", e.target.value)} />
              <Field label={t("websiteSettings.title")} value={item.title} maxLength={120} onChange={(e) => newsChange(i, "title", e.target.value)} />
              <Field label={t("websiteSettings.imageHttps")} type="url" value={item.image} onChange={(e) => newsChange(i, "image", e.target.value)} placeholder="https://..." />
              <Field label={t("websiteSettings.newsContent")}><textarea rows={4} value={item.body} maxLength={3000} onChange={(e) => newsChange(i, "body", e.target.value)} /></Field>
              <label className="flex items-center gap-2"><input className="w-auto" type="checkbox" checked={item.enabled} onChange={(e) => newsChange(i, "enabled", e.target.checked)} />{t("websiteSettings.publishOnSite")}</label>
              <button type="button" className="text-left text-sm underline" onClick={() => change("news", site.news.filter((_, n) => n !== i))}>{t("websiteSettings.removeNews")}</button>
            </fieldset>
          ))}
        </div>
        <Button type="button" disabled={site.news.length >= 30} onClick={() => change("news", [...site.news, { title: "", body: "", date: new Date().toLocaleDateString("en-CA"), image: "", enabled: false }])}>{t("websiteSettings.addNews")}</Button>
      </Card>
      <Card title={t("websiteSettings.carouselPosts")}>
        <p className="mb-4 text-sm">
          Selecione publicações por link, data, título e imagem opcional. As
          mais recentes aparecem primeiro, somente das redes habilitadas. A
          busca de conteúdo do Instagram é configurada na seção Conectar
          Instagram da loja acima. Este formulário continua disponível para
          links selecionados manualmente.
        </p>
        <div className="space-y-4">
          {site.posts.map((p, i) => (
            <fieldset
              key={i}
              className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2"
            >
              <legend className="px-2">{t("websiteSettings.publication", { number: i + 1 })}</legend>
              <Field label={t("websiteSettings.sourceNetwork")}>
                <select
                  required
                  value={p.socialUrl}
                  onChange={(e) => postChange(i, "socialUrl", e.target.value)}
                >
                  <option value="">{t("websiteSettings.chooseNetwork")}</option>
                  {site.socials
                    .filter((s) => s.url)
                    .map((s, n) => (
                      <option key={n} value={s.url}>
                        {s.label || s.kind}
                      </option>
                    ))}
                </select>
              </Field>
              <Field
                label={t("websiteSettings.publicationDate")}
                type="date"
                required
                value={p.date}
                onChange={(e) => postChange(i, "date", e.target.value)}
              />
              <Field
                label={t("websiteSettings.title")}
                required
                value={p.title}
                maxLength={120}
                onChange={(e) => postChange(i, "title", e.target.value)}
              />
              <Field
                label={t("websiteSettings.publicationLink")}
                type="url"
                required
                value={p.url}
                onChange={(e) => postChange(i, "url", e.target.value)}
              />
              <Field
                label={t("websiteSettings.imageHttps")}
                type="url"
                value={p.image}
                onChange={(e) => postChange(i, "image", e.target.value)}
              />
              <Field label={t("websiteSettings.summary")}>
                <textarea
                  value={p.summary}
                  maxLength={600}
                  onChange={(e) => postChange(i, "summary", e.target.value)}
                />
              </Field>
              <label className="flex items-center gap-2">
                <input
                  className="w-auto"
                  type="checkbox"
                  checked={p.enabled}
                  onChange={(e) => postChange(i, "enabled", e.target.checked)}
                />
                {t("websiteSettings.carouselDisplay")}
              </label>
              <button
                type="button"
                className="text-left text-sm underline"
                onClick={() =>
                  change(
                    "posts",
                    site.posts.filter((_, n) => n !== i),
                  )
                }
              >
                {t("websiteSettings.removePublication")}
              </button>
            </fieldset>
          ))}
        </div>
        <Button
          type="button"
          disabled={site.posts.length >= 20 || !site.socials.some((s) => s.url)}
          onClick={() =>
            change("posts", [
              ...site.posts,
              {
                title: "",
                summary: "",
                url: "",
                image: "",
                date: new Date().toLocaleDateString("en-CA"),
                socialUrl: site.socials[0]?.url || "",
                enabled: false,
              },
            ])
          }
        >
          {t("websiteSettings.addPublication")}
        </Button>
      </Card>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">
          {error}
        </p>
      )}
      {saved && <p role="status">{t("websiteSettings.saved")}</p>}
      <Button disabled={busy || saving}>
        {saving ? t("websiteSettings.saving") : t("websiteSettings.save")}
      </Button>
    </form>
  );
}
