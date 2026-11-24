import { isFirebase } from "../infrastructure/firebase";
import { InstagramConnection } from "../components/InstagramConnection";
import { LinkInspection } from "../components/LinkInspection";
import { useState } from "react";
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
export function WebsiteSettings({ data, member, tenantId, run, busy }) {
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
      if (!isFirebase && valid.enabled && data.settings.logoId)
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
      <Card title="Seu endereço público">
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
          Publicar site da loja
        </label>
      </Card>
      <Card title="Apresentação e contato">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Chamada principal"
            value={site.headline}
            maxLength={140}
            onChange={(e) => change("headline", e.target.value)}
          />
          <Field
            label="Endereço público da loja"
            value={site.address}
            maxLength={300}
            onChange={(e) => change("address", e.target.value)}
          />
          <Field
            label="Link da localização no Google Maps (opcional)"
            type="url"
            value={site.mapsUrl}
            onChange={(e) => change("mapsUrl", e.target.value)}
            placeholder="https://maps.app.goo.gl/..."
          />
          <Field label="Sobre a loja">
            <textarea
              value={site.description}
              maxLength={1600}
              rows={4}
              onChange={(e) => change("description", e.target.value)}
            />
          </Field>
          <div className="space-y-4">
            <Field
              label="Telefone com país e DDD"
              placeholder="+55 27 99999-9999"
              value={site.phone}
              onChange={(e) => change("phone", e.target.value)}
            />
            <Field
              label="WhatsApp com país e DDD"
              value={site.whatsapp}
              placeholder="+55 27 99999-9999"
              onChange={(e) => change("whatsapp", e.target.value)}
            />
          </div>
          <Field label="Mensagem inicial do WhatsApp">
            <textarea
              value={site.message}
              maxLength={500}
              onChange={(e) => change("message", e.target.value)}
            />
          </Field>
        </div>
      </Card>
      <InstagramConnection key={tenantId} tenantId={tenantId} />
      <Card title="Redes sociais e links">
        <p className="mb-4 text-sm">
          Cadastre links públicos. Validamos formato e domínio; a visibilidade
          real e a titularidade não são verificadas automaticamente. Abra o link
          sem login para conferir antes de habilitar.
        </p>
        <div className="space-y-4">
          {site.socials.map((s, i) => (
            <fieldset
              key={i}
              className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2"
            >
              <legend className="px-2">Rede ou link {i + 1}</legend>
              <Field label="Tipo">
                <select
                  value={s.kind}
                  onChange={(e) => socialChange(i, "kind", e.target.value)}
                >
                  {["instagram", "facebook", "whatsapp", "other"].map((k) => (
                    <option key={k} value={k}>
                      {k === "other" ? "Outro site" : k}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Nome no site"
                value={s.label}
                maxLength={60}
                onChange={(e) => socialChange(i, "label", e.target.value)}
              />
              <Field
                label="URL pública HTTPS"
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
                  Abrir para conferir ↗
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
                Conferi o link público e quero exibi-lo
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
                Remover link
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
          Adicionar rede ou link
        </Button>
      </Card>
      <Card title="Notícias da imobiliária">
        <p className="mb-4 text-sm">Publique comunicados, novidades e conteúdos próprios diretamente no site da imobiliária ou do corretor. Estas notícias não precisam de link em rede social.</p>
        <div className="space-y-4">
          {site.news.map((item, i) => (
            <fieldset key={i} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
              <legend className="px-2">Notícia {i + 1}</legend>
              <Field label="Data" type="date" value={item.date} onChange={(e) => newsChange(i, "date", e.target.value)} />
              <Field label="Título" value={item.title} maxLength={120} onChange={(e) => newsChange(i, "title", e.target.value)} />
              <Field label="URL HTTPS da imagem (opcional)" type="url" value={item.image} onChange={(e) => newsChange(i, "image", e.target.value)} placeholder="https://..." />
              <Field label="Conteúdo da notícia"><textarea rows={4} value={item.body} maxLength={3000} onChange={(e) => newsChange(i, "body", e.target.value)} /></Field>
              <label className="flex items-center gap-2"><input className="w-auto" type="checkbox" checked={item.enabled} onChange={(e) => newsChange(i, "enabled", e.target.checked)} />Publicar no site</label>
              <button type="button" className="text-left text-sm underline" onClick={() => change("news", site.news.filter((_, n) => n !== i))}>Remover notícia</button>
            </fieldset>
          ))}
        </div>
        <Button type="button" disabled={site.news.length >= 30} onClick={() => change("news", [...site.news, { title: "", body: "", date: new Date().toLocaleDateString("en-CA"), image: "", enabled: false }])}>Adicionar notícia</Button>
      </Card>
      <Card title="Notícias e publicações do carrossel">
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
              <legend className="px-2">Publicação {i + 1}</legend>
              <Field label="Rede de origem">
                <select
                  required
                  value={p.socialUrl}
                  onChange={(e) => postChange(i, "socialUrl", e.target.value)}
                >
                  <option value="">Escolha a rede</option>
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
                label="Data da publicação"
                type="date"
                required
                value={p.date}
                onChange={(e) => postChange(i, "date", e.target.value)}
              />
              <Field
                label="Título"
                required
                value={p.title}
                maxLength={120}
                onChange={(e) => postChange(i, "title", e.target.value)}
              />
              <Field
                label="Link da publicação"
                type="url"
                required
                value={p.url}
                onChange={(e) => postChange(i, "url", e.target.value)}
              />
              <Field
                label="URL HTTPS da imagem (opcional)"
                type="url"
                value={p.image}
                onChange={(e) => postChange(i, "image", e.target.value)}
              />
              <Field label="Resumo">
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
                Exibir no carrossel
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
                Remover publicação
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
          Adicionar publicação
        </Button>
      </Card>
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">
          {error}
        </p>
      )}
      {saved && <p role="status">Configurações do site salvas.</p>}
      <Button disabled={busy || saving}>
        {saving ? "Salvando…" : "Salvar site da loja"}
      </Button>
    </form>
  );
}
