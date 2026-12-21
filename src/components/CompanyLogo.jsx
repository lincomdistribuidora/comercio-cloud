import { sellerMediaUrl } from "../domain/sellerApp.js";
import { sharedLocal } from "../infrastructure/localServerRepository";
import { syncPublicLogo } from "../application/publicLogo";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { companyLogo } from "../application/companyLogo";
import { Card, Button } from "./ui";
import { Store } from "lucide-react";

/** Nunca mantém a logo da empresa anterior durante troca ou leitura assíncrona. */
export function CompanyLogo({ tenantId, settings, preview = false, loading = false, compact = false }) {
  const { t } = useTranslation();
  const [image, setImage] = useState(null);
  const id = settings?.logoId;
  useEffect(() => {
    let active = true,
      url = "";
    if (id) {
      const load = async () => {
        // O servidor local compartilha a imagem entre as sessões e os endereços do Chrome.
        if (sharedLocal) {
          const response = await fetch(sellerMediaUrl(tenantId, id, window.location.pathname), {
            credentials: "same-origin", cache: "no-store",
          }).catch(() => null);
          if (response?.ok && response.headers.get("content-type")?.startsWith("image/")) {
            const blob = await response.blob();
            if (active) {
              url = URL.createObjectURL(blob);
              setImage({ tenantId, id, url });
            }
            return;
          }
        }
        const blob = await companyLogo.read(tenantId, id);
        if (active && blob) {
          url = URL.createObjectURL(blob);
          setImage({ tenantId, id, url });
        }
      };
      void load().catch(() => {});
    }
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [tenantId, id]);
  const current =
    image?.tenantId === tenantId && image.id === id ? image.url : "";
  if (compact) return current
    ? <img src={current} alt="" className="h-10 w-10 shrink-0 rounded-xl border border-slate-300 bg-white object-contain dark:border-slate-700" onError={() => setImage(null)}/>
    : <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand"><Store size={21}/></span>;
  return current ? (
    <img
      src={current}
      alt={`Logo de ${settings?.name || "sua empresa"}`}
      className={loading ? "h-16 w-16 object-contain" : "mx-auto h-20 max-w-full object-contain"}
      onError={() => setImage(null)}
    />
  ) : loading ? (
    <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 text-4xl font-bold text-slate-950 shadow-lg shadow-cyan-500/20">◉</span>
  ) : (
    <span className="block text-brand">
      {preview
        ? id
          ? "Logo indisponível neste navegador"
          : "Nenhuma logo cadastrada"
        : `◉ ${t("brand")}`}
    </span>
  );
}

/** Exclusivo do proprietário; a alteração da logo não envia o formulário geral. */
export function CompanyLogoSettings({ tenantId, settings, run, busy }) {
  const [uploading, setUploading] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  useEffect(() => {
    // Recupera a mídia antiga deste navegador para o servidor compartilhado.
    if (settings?.logoId) void syncPublicLogo(tenantId, settings.logoId).catch(() => {});
  }, [tenantId, settings?.logoId]);
  async function upload(e) {
    const input = e.currentTarget,
      file = input.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    setNotice("");
    let stored;
    try {
      stored = await companyLogo.upload(tenantId, file);
      const result = await run("companyLogo", { logoId: stored.id });
      if (result === false) {
        await companyLogo.discard(tenantId, stored.id);
        return;
      }
      await syncPublicLogo(tenantId, stored.id);
      setNotice("Logo atualizada. Ela já aparece no menu desta empresa.");
    } catch (e) {
      setError(e.message);
    } finally {
      setUploading(false);
      input.value = "";
    }
  }
  return (
    <Card title="Logo da empresa">
      <div className="flex flex-wrap items-center gap-6">
        <div className="w-52 rounded-xl border border-slate-200 bg-white p-4 text-center text-sm dark:border-slate-700">
          <CompanyLogo
            key={tenantId + ":" + settings.logoId}
            tenantId={tenantId}
            settings={settings}
            preview
          />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-sm">
            Personalize a identificação desta loja. Ao selecionar outra empresa,
            o menu mostra a logo correspondente.
          </p>
          <label className="block text-sm font-medium">
            {settings.logoId ? "Trocar logo" : "Adicionar logo"}
            <input
              className="mt-2 block w-full text-sm"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={busy || uploading}
              onChange={upload}
            />
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            PNG, JPEG ou WebP, até 5 MB. Prefira fundo transparente. As imagens ficam vinculadas à empresa no armazenamento configurado.
          </p>
          {settings.logoId && (
            <Button
              type="button"
              disabled={busy || uploading}
              onClick={async () => {
                setError("");
                setNotice("");
                if ((await run("companyLogo", { logoId: "" })) !== false)
                  setNotice("Logo removida do menu desta empresa.");
              }}
            >
              Remover logo
            </Button>
          )}
          {uploading && (
            <p role="status" className="text-sm">
              Salvando logo…
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-brand">
              {notice}
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

