/** Slugs são identificadores públicos, independentes do nome exibido e do backup da loja. */
export const slug = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "loja";
export const storePath = (tenant) =>
  `/${tenant.accountSlug}/${tenant.storeSlug}/login`;
/** Gera endereços estáveis e únicos também para cadastros antigos com nomes iguais. */
export function ensureStoreRoutes(tenants) {
  const owners = new Map();
  for (const tenant of tenants) {
    if (!owners.has(tenant.member.uid)) {
      const base =
        tenant.accountSlug ||
        slug(tenant.member.email?.split("@")[0] || tenant.member.name);
      let next = base,
        n = 2;
      while ([...owners.values()].includes(next)) next = base + "-" + n++;
      owners.set(tenant.member.uid, next);
    }
    tenant.accountSlug = owners.get(tenant.member.uid);
    if (!tenant.storeSlug) {
      const base = slug(tenant.name);
      let next = base,
        n = 2;
      while (
        tenants.some(
          (t) =>
            t !== tenant &&
            t.accountSlug === tenant.accountSlug &&
            t.storeSlug === next,
        )
      )
        next = base + "-" + n++;
      tenant.storeSlug = next;
    }
  }
}
