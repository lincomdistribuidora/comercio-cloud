import { AppearanceFields } from "../components/AppearanceFields";
import { normalizeModulesForIndustries } from "../domain/industryCatalog";
import { Card } from "../components/ui";

/** Aparência da empresa e opções de acessibilidade, separadas das configurações operacionais. */
export function AppearanceAccessibility({ data, member, run, busy, tenantId }) {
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
      appearanceThemes:JSON.parse(form.get("appearanceThemes") || "{}"),
      appearanceThemeId:form.get("appearanceThemeId"),
      appearanceDefaultMode:form.get("appearanceDefaultMode"),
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
    <div>
      <form onSubmit={saveAppearance}>
        <AppearanceFields settings={settings} busy={busy} tenantId={tenantId} />
      </form>
    </div>
  );
}
