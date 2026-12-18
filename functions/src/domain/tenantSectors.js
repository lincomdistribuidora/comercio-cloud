// Empresas antigas podem ter apenas o campo singular `sector`.
export function tenantSectors(settings = {}) {
  if (Array.isArray(settings.sectors) && settings.sectors.length) return settings.sectors;
  const legacy = settings.sector;
  return [legacy === "distributor" ? "distributor" : legacy === "snack" ? "snack_bar" :
    legacy ? "independent_seller" : "distributor"];
}

export function teamModuleEnabled(modules, sectors) {
  const enabled = new Set(modules);
  return enabled.has("team") || (sectors.includes("public_transport") && enabled.has("transport_staff"));
}
