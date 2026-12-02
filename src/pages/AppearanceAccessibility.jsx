import { AppearanceFields } from "../components/AppearanceFields";
import { normalizeModulesForIndustries } from "../domain/industryCatalog";
import { Card, Button } from "../components/ui";

/** Aparência da empresa e opções de acessibilidade, separadas das configurações operacionais. */
export function AppearanceAccessibility({ data, member, run, busy }) {
  const settings = data?.settings || {};
  if (member.role !== "owner") return <Card>Apenas o proprietário pode alterar a aparência da empresa.</Card>;

  const sectors = settings.sectors?.length
    ? settings.sectors
    : settings.sector === "distributor"
      ? ["distributor"]
      : settings.sector === "snack"
        ? ["snack_bar"]
        : ["independent_seller"];
  const modules = normalizeModulesForIndustries(settings.enabledModules, sectors);
  const storeAccess = data?.subscription?.storeAccess || {};

  async function saveAppearance(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const storePath = storeAccess.path || "";
    await run("settings", {
      name: settings.name || "Minha empresa",
      accountSlug: storeAccess.accountSlug || "",
      storeSlug: storeAccess.storeSlug || "",
      sectors,
      modules,
      currency: settings.currency || "BRL",
      backgroundColor: form.get("backgroundColor") || "",
      accentColor: form.get("accentColor") || "",
      fontFamily: form.get("fontFamily") || "system",
      accessibilityProfile: form.get("accessibilityProfile") || "standard",
      clearBackground: form.get("clearBackground") === "on",
      location: settings.location || "",
      website: (globalThis.location?.origin || "") + storePath.replace(/login$/, "home"),
      salePolicy: settings.salePolicy || "automatic",
      allowNegativeStock: settings.allowNegativeStock === true,
    });
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-brand">Órbita · Preferências da empresa</p>
        <h1 className="mt-2 text-3xl font-bold">Aparência e acessibilidade</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-300">Personalize as cores, a fonte e as opções de acessibilidade do painel e do site público da empresa.</p>
      </header>
      <Card title="Identidade visual e acessibilidade">
        <form onSubmit={saveAppearance} className="space-y-5">
          <AppearanceFields settings={settings} />
          <div className="flex justify-end">
            <Button disabled={busy}>{busy ? "Salvando..." : "Salvar aparência"}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
