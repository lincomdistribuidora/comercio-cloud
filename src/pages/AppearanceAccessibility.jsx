import { useTranslation } from "react-i18next";
import { FontScaleControl } from "../components/FontScale";
import { CollapsibleSection } from "../components/CollapsibleSection";
import { AppearanceFields } from "../components/AppearanceFields";
import { Card } from "../components/ui";

/** Aparência da empresa e opções de acessibilidade, separadas das configurações operacionais. */
export function AppearanceAccessibility({ data, member, run, busy, tenantId }) {
  const { t } = useTranslation();
  const settings = data?.settings || {};
  if (member.role !== "owner") return <Card>Apenas o proprietário pode alterar a aparência da empresa.</Card>;

  const sectors = settings.sectors?.length
    ? settings.sectors
    : settings.sector === "distributor"
      ? ["distributor"]
      : settings.sector === "snack"
        ? ["snack_bar"]
        : ["independent_seller"];
  const storeAccess = data?.subscription?.storeAccess || {};

  async function saveAppearance(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await run("settings", {
      name: settings.name || "Minha empresa",
      accountSlug: storeAccess.accountSlug || "",
      storeSlug: storeAccess.storeSlug || "",
      sectors,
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
      website: settings.website || "",
      salePolicy: settings.salePolicy || "automatic",
      allowNegativeStock: settings.allowNegativeStock === true,
    });
  }

  return (
    <div>
      <form onSubmit={saveAppearance}>
        <AppearanceFields settings={settings} busy={busy} tenantId={tenantId} />
      </form>
      <CollapsibleSection title={t("upgrade.fontSize")} status="optional"><FontScaleControl/></CollapsibleSection>
    </div>
  );
}
