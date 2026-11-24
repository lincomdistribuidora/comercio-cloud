import { test } from "node:test";
import assert from "node:assert/strict";
import { createDemoRepository } from "../src/infrastructure/demoRepository.js";
import {
  validateStorefront,
  storefrontLinks,
  storefrontRoute,
  publicStoreProjection,
} from "../src/domain/storefront.js";
import {
  companyAppearance,
  contrastRatio,
} from "../src/domain/companyAppearance.js";
const site = {
  enabled: true,
  headline: "Bem-vindo",
  description: "Bebidas e conveniência",
  address: "Rua Um, 10",
  phone: "+55 27 99999-9999",
  whatsapp: "+55 27 98888-8888",
  message: "Olá, loja! & novidades?",
  socials: [
    {
      kind: "instagram",
      url: "https://www.instagram.com/play/",
      label: "Instagram",
      enabled: true,
    },
  ],
  posts: [
    {
      title: "Novidade",
      summary: "Novo produto",
      url: "https://www.instagram.com/p/abc/",
      date: "2026-11-03",
      socialUrl: "https://www.instagram.com/play/",
      enabled: true,
    },
  ],
};
test("site é publicado por unidade, sem dados privados; gerente precisa de capacidade explícita", async () => {
  let encoded = null;
  const repo = createDemoRepository({
    getItem: () => encoded,
    setItem: (_, v) => (encoded = v),
  });
  await repo.registerOwner({
    name: "Lincoln",
    email: "site@teste.com",
    password: "SiteTeste123!",
    companyName: "Play Bebidas",
  });
  const tid = (await repo.memberships())[0].id;
  const login = (await repo.publicTenants()).find((t) => t.id === tid).path,
    home = login.replace(/login$/, "home");
  assert.equal(await repo.publicStore(home), null);
  await repo.command(tid, "websiteSettings", site);
  await repo.command(tid, "employee", {
    name: "Gerente",
    username: "gerente",
    role: "seller",
    permissions: ["sales.create"],
    active: true,
    password: "TesteGerente123!",
  });
  await repo.logout();
  const pub = await repo.publicStore(home);
  assert.equal(pub.name, "Play Bebidas");
  assert.equal(pub.site.phone, "5527999999999");
  assert.equal(pub.site.posts.length, 1);
  const publicText = JSON.stringify(pub);
  for (const secret of [
    "site@teste.com",
    "password",
    "credentials",
    "sales",
    "employees",
    "customerLedger",
    "subscriptions",
  ])
    assert.ok(!publicText.includes(secret));
  await assert.rejects(() =>
    repo.command(tid, "websiteSettings", { enabled: false }),
  );
  await repo.login("gerente", "TesteGerente123!", {
    tenantId: tid,
    method: "username",
  });
  await assert.rejects(() => repo.command(tid, "websiteSettings", site));
  await repo.logout();
  await repo.login("site@teste.com", "SiteTeste123!");
  await repo.command(tid, "websiteSettings", {
    ...site,
    socials: site.socials.map((s) => ({ ...s, enabled: false })),
  });
  assert.equal((await repo.publicStore(home)).site.posts.length, 0);
  await repo.command(tid, "websiteSettings", { enabled: false });
  assert.equal(await repo.publicStore(home), null);
});
test("notícias podem permanecer como rascunho, mas publicação exige título e conteúdo", () => {
  assert.doesNotThrow(() => validateStorefront({ news: [{ title: "", body: "", date: "", enabled: false }] }));
  assert.throws(() => validateStorefront({ news: [{ title: "", body: "", date: "2026-11-08", enabled: true }] }));
});

test("URLs perigosas, rede divergente e telefone inválido não viram links públicos", () => {
  for (const url of [
    "javascript:alert(1)",
    "http://instagram.com/play",
    "https://user:pass@instagram.com/p",
    "https://instagram.com.evil.test/p",
  ])
    assert.throws(() =>
      validateStorefront({ ...site, socials: [{ kind: "instagram", url }] }),
    );
  assert.throws(() => validateStorefront({ ...site, phone: "123" }));
  const links = storefrontLinks(validateStorefront(site));
  assert.match(links.phone, /^tel:\+55/);
  assert.ok(links.whatsapp.includes(encodeURIComponent(site.message)));
  assert.ok(links.maps.includes(encodeURIComponent(site.address)));
  assert.equal(
    storefrontRoute({ pathname: "/play/loja/home", hash: "#contato" }),
    "/play/loja/home",
  );
});
test("tema mantém contraste mínimo no fundo e superfície mesmo com destaque ilegível", () => {
  for (const bg of ["#bb39c7", "#ffffff", "#000000", "#777777", "#10b981"]) {
    const style = companyAppearance(bg, bg, "classic");
    const surface =
      "#" +
      style["--surface"]
        .split(" ")
        .map((v) => Number(v).toString(16).padStart(2, "0"))
        .join("");
    assert.ok(contrastRatio(bg, style.color) >= 4.5);
    assert.ok(contrastRatio(surface, style.color) >= 4.5);
    assert.match(style.fontFamily, /Georgia/);
  }
});

test("site imobiliário publica apenas imóveis disponíveis autorizados e notícias habilitadas", () => {
  const publicSite = validateStorefront({
    enabled: true,
    news: [{ title: "Feirão de imóveis", body: "Condições especiais neste mês.", date: "2026-11-08", enabled: true }],
  });
  const result = publicStoreProjection(
    { id: "tenant-1", accountSlug: "conta", storeSlug: "imobiliaria" },
    { name: "Imobiliária Teste", sectors: ["real_estate"], enabledModules: ["property_management"], publicSite },
    { properties: [
      { id: "p1", title: "Apartamento", status: "available", published: true, archived: false, city: "Vitória", brokerUid: "private-uid" },
      { id: "p2", title: "Rascunho", status: "available", published: false, archived: false },
      { id: "p3", title: "Vendido", status: "sold", published: true, archived: false },
    ] },
  );
  assert.equal(result.industry, "real_estate");
  assert.equal(result.menus.length, 0);
  assert.deepEqual(result.properties.map((item) => item.id), ["p1"]);
  assert.equal("brokerUid" in result.properties[0], false);
  assert.equal(result.site.news.length, 1);
  assert.equal(result.site.news[0].title, "Feirão de imóveis");
});
