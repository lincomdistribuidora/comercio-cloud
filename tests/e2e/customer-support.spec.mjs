import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { accounts, seed, adminServices, tenant, otherTenant, ticket } from "./fixture.mjs";
import { exerciseProductVoiceWindow } from "./productVoiceWindow.mjs";
import { googleFixtureKey } from "./googleIdentity.mjs";

const url="/#/suporte?tenantId="+tenant;
async function login(page,account,path=url,employeeForm=false) {
  await page.goto(path);
  const google=page.getByRole("button",{name:"Continuar com Google",exact:true});
  await expect(google).toBeVisible({timeout:60000});
  if (!employeeForm) await expect(page.locator('input[name="email"]')).toHaveCount(0);
  // The Auth Emulator accepts mock Google ID tokens. The actual public button,
  // Firebase SDK sign-in, persistence, UID and authorization still run; only
  // the external OAuth popup handshake is replaced in the E2E build.
  await page.evaluate(({key,account})=>sessionStorage.setItem(key,JSON.stringify(account)),{key:googleFixtureKey,account});
  const [response]=await Promise.all([
    page.waitForResponse(response=>{
      const address=new URL(response.url());
      return ["127.0.0.1","localhost"].includes(address.hostname) &&
        address.port==="9099" && address.pathname.endsWith("/accounts:signInWithIdp") &&
        response.request().method()==="POST";
    }),
    google.click(),
  ]);
  expect(response.ok(), "Google credential must be accepted by Auth Emulator").toBe(true);
  expect((await response.json()).localId).toBe(account.uid);
  await expect(google).toHaveCount(0,{timeout:30000});
}
async function browserSession(browser,account,path=url,viewport={width:1440,height:900},serviceWorkers="block",initScript) {
  const context=await browser.newContext({baseURL:"http://127.0.0.1:4178",locale:"pt-BR",serviceWorkers,viewport});
  // Tests may never send traffic to a non-local server, even if future code
  // introduces a production integration. Emulated Auth/Firestore/Functions only.
  await context.route("**/*", route=>{
    const address=new URL(route.request().url());
    return ["127.0.0.1","localhost"].includes(address.hostname) ? route.continue() : route.abort();
  });
  if (initScript) await context.addInitScript(initScript);
  context.setDefaultTimeout(25000);
  context.setDefaultNavigationTimeout(60000);
  const page=await context.newPage();
  const errors=[];
  const record = message => { if (errors.length < 30) errors.push(message.slice(0,1000)); };
  page.on("pageerror",error=>record("pageerror: "+error.message));
  page.on("console",message=>{
    if (message.type()==="error") record("console: "+message.text());
  });
  page.on("requestfailed",request=>{
    const address=new URL(request.url());
    if (["localhost","127.0.0.1"].includes(address.hostname))
      record("requestfailed: "+request.method()+" "+address.origin+address.pathname+" "+request.failure()?.errorText);
  });
  await test.step("Login emulado: "+account.uid+" ("+path+")",async()=>{
    try {
      await login(page,account,path);
    } catch (error) {
      const details=["URL: "+page.url(),"Título: "+await page.title().catch(()=>"indisponível"),
        "Erros do navegador:",...errors,"Texto da tela:",await page.locator("body").innerText({timeout:2000}).catch(()=>"indisponível")].join("\n");
      await test.info().attach("diagnostico-login-"+account.uid,{body:details,contentType:"text/plain"});
      console.error(details.slice(0,8000));
      await context.close();
      throw error;
    }
  });
  return {page,context};
}
const ticketArticle = page => page.locator("article").filter({has:page.getByRole("heading",{name:"Sincronização E2E"})});
const support = page => ticketArticle(page).getByText("Suporte assistido",{exact:true});
const refreshSupport = page => ticketArticle(page).getByRole("button",{name:"Atualizar",exact:true});
const panel = page => page.getByRole("region",{name:"Simular empresa do cliente"});
async function openSupport(page) { await support(page).click(); }
async function authorize(page) {
  await page.getByLabel("Simulação com dados do Firebase (sem alterar a empresa)",{exact:true}).check();
  await page.getByRole("checkbox",{name:"Produtos",exact:true}).check();
  await page.getByRole("checkbox",{name:"Vendas",exact:true}).check();
  await page.getByRole("checkbox",{name:/Autorizo exclusivamente/}).check();
  await page.getByRole("button",{name:"Autorizar suporte",exact:true}).click();
  await expect(page.getByText("Autorização ativa",{exact:true})).toBeVisible();
}
async function confirmDiscard(page,button,accept=true) {
  // Playwright dismisses native dialogs by default. Await precisely this
  // confirmation and verify its text instead of bypassing the UI guard.
  await Promise.all([
    page.waitForEvent("dialog").then(async dialog=>{
      const type=dialog.type(), message=dialog.message();
      if(accept)await dialog.accept();else await dialog.dismiss();
      expect(type).toBe("confirm");
      expect(message).toContain("Descartar todas as alterações desta cópia?");
    }),
    button.click(),
  ]);
}
async function loadSimulation(page,screen,profile,{discard=false}={}) {
  await ticketArticle(page).getByRole("combobox",{name:"Tela",exact:true}).selectOption(screen);
  const box=panel(page);
  const queryProfiles=box.getByRole("button",{name:"Consultar perfis autorizados"});
  if(discard)await confirmDiscard(page,queryProfiles);
  else await queryProfiles.click();
  await box.getByRole("combobox",{name:"Perfil a simular",exact:true}).selectOption(profile.uid);
  await box.getByRole("button",{name:"Carregar dados do Firebase"}).click();
  await expect(box.getByTestId("simulation-count-total")).toHaveText("24");
  return box;
}

test.beforeAll(seed);
test("autorização real, escopo, catálogo do proprietário e PDV do vendedor sem gravações", async ({browser})=>{
  const {db}=await adminServices();
  const owner=await browserSession(browser,accounts.owner);
  const admin=await browserSession(browser,accounts.admin);
  try {
    await openSupport(admin.page);
    await expect(admin.page.getByText("Sem autorização ativa",{exact:true})).toBeVisible();
    await expect(panel(admin.page)).toHaveCount(0);
    await openSupport(owner.page);
    await authorize(owner.page);
    await refreshSupport(admin.page).click();
    await expect(panel(admin.page)).toBeVisible();
    const products = await loadSimulation(admin.page,"products",accounts.owner);
    await expect(products.getByTestId("simulation-count-active")).toHaveText("22");
    await expect(products.getByTestId("simulation-count-archived")).toHaveText("2");
    await expect(products.getByTestId("simulation-count-inStock")).toHaveText("18");
    await expect(products.getByText("Produto confidencial da outra empresa",{exact:true})).toHaveCount(0);
    await products.getByRole("button",{name:"Adicionar produto simulado"}).click();
    await products.getByRole("textbox",{name:"Nome",exact:true}).fill("Produto somente local");
    await products.getByRole("button",{name:"Salvar na cópia"}).click();
    await expect(products.getByText("Produto somente local",{exact:true})).toBeVisible();
    expect((await db.collection("tenants/"+tenant+"/products").get()).size).toBe(24);
    const local = products.locator("tr").filter({hasText:"Produto somente local"});
    await local.getByRole("button",{name:"Editar na cópia"}).click();
    await products.getByRole("textbox",{name:"Nome",exact:true}).fill("Produto local editado");
    await products.getByRole("button",{name:"Salvar na cópia"}).click();
    expect((await db.collection("tenants/"+tenant+"/products").get()).size).toBe(24);
    const edited=products.locator("tr").filter({hasText:"Produto local editado"});
    await edited.getByRole("button",{name:"Excluir da cópia"}).click();
    await edited.getByRole("button",{name:"Confirmar exclusão local"}).click();
    await expect(edited).toHaveCount(0);

    const pos=await loadSimulation(admin.page,"sales",accounts.seller);
    await expect(pos.getByTestId("simulation-count-sellerCatalog")).toHaveText("22");
    await pos.getByRole("button",{name:"Pesquisar produtos",exact:true}).click();
    await pos.getByRole("searchbox",{name:"Pesquisar produtos"}).fill("Produto 22");
    await expect(pos.getByRole("button",{name:"Adicionar Produto 22",exact:true})).toBeVisible();
    await pos.getByRole("searchbox",{name:"Pesquisar produtos"}).fill("Produto 01");
    await pos.getByLabel("Somente em estoque").check();
    await expect(pos.getByRole("button",{name:"Adicionar Produto 01",exact:true})).toHaveCount(0);
    await pos.getByRole("searchbox",{name:"Pesquisar produtos"}).fill("Produto 22");
    await pos.getByRole("button",{name:"Abrir calculadora",exact:true}).click();
    const calculator=admin.page.getByRole("dialog",{name:"Calculadora"});
    await calculator.getByRole("button",{name:"2",exact:true}).click();
    await calculator.getByRole("button",{name:"Multiplicar",exact:true}).click();
    await calculator.getByRole("button",{name:"6",exact:true}).click();
    await calculator.getByRole("button",{name:"Igual",exact:true}).click();
    await expect(calculator.locator("output")).toHaveText("12");
    await calculator.getByRole("button",{name:"Fechar calculadora"}).click();
    await calculator.getByRole("button",{name:"Fechar e manter valores"}).click();
    await pos.getByRole("button",{name:"Abrir calculadora",exact:true}).click();
    await expect(calculator.locator("output")).toHaveText("12");
    await calculator.getByRole("button",{name:"Fechar calculadora"}).click();
    await calculator.getByRole("button",{name:"Descartar e fechar"}).click();
    await pos.getByRole("button",{name:"Adicionar Produto 22",exact:true}).click();
    await pos.getByRole("button",{name:/Preencher valor restante/}).click();
    await pos.getByRole("button",{name:"Adicionar pagamento",exact:true}).click();
    await pos.getByRole("button",{name:"Confirmar e registrar venda",exact:true}).click();
    await pos.getByRole("dialog").getByRole("button",{name:"Confirmar e registrar venda",exact:true}).click();
    await expect(pos.getByText("Venda simulada concluída.",{exact:false})).toBeVisible();
    const live=await db.doc("tenants/"+tenant+"/products/p22").get();
    expect(live.data().stock).toBe(10);
    expect((await db.collection("tenants/"+tenant+"/products").get()).size).toBe(24);
    expect((await db.collection("tenants/"+tenant+"/sales").get()).size).toBe(0);
    // No simulated commercial data or drafts are persisted in browser storage.
    expect(await admin.page.evaluate(()=>Object.keys(sessionStorage).filter(key=>key.includes("orbita-sale-draft")))).toEqual([]);
    // Remaining on the same page keeps the current copy. Verify that declining
    // its discard preserves the simulation, then explicitly confirm a new copy
    // before choosing the blocked profile.
    await confirmDiscard(admin.page,pos.getByRole("button",{name:"Consultar perfis autorizados"}),false);
    await expect(pos.getByTestId("customer-simulation-snapshot")).toBeVisible();
    await expect(pos.getByRole("button",{name:"Atualizar cópia do Firebase"})).toBeVisible();
    // A profile whose real permission was removed must not render the POS.
    await loadSimulation(admin.page,"sales",accounts.blocked,{discard:true});
    await expect(panel(admin.page).getByText(/O perfil ou módulo não permite/)).toBeVisible();
    await expect(panel(admin.page).getByRole("button",{name:"Adicionar Produto 22"})).toHaveCount(0);
    // Revocation hides data when the admin checks again.
    await owner.page.getByRole("button",{name:"Revogar acesso",exact:true}).click();
    await expect(owner.page.getByText("Sem autorização ativa",{exact:true})).toBeVisible();
    await refreshSupport(admin.page).click();
    await expect(panel(admin.page)).toHaveCount(0);
    expect((await db.doc("supportTickets/"+ticket+"/assistance/current").get()).data().status).toBe("revoked");
  } finally { await owner.context.close(); await admin.context.close(); }
});

test("admin: simulação interna por ID sem chamado, atualização da cópia e encerramento auditado",async({browser})=>{
  const {db}=await adminServices();
  // The public route /#/app does not present the login form to an anonymous
  // visitor. Use the same authenticated entry as the other admin scenarios.
  const admin=await browserSession(browser,accounts.admin);
  const {page,context}=admin;
  const sessions=db.collection("platformSimulationSessions").where("actorUid","==",accounts.admin.uid).where("tenantId","==",tenant);
  const known=new Set((await sessions.get()).docs.map(doc=>doc.id));
  const ticketsBefore=(await db.collection("supportTickets").get()).docs.map(doc=>doc.id).sort();
  const original=db.doc("tenants/"+tenant+"/products/p05");
  const originalStock=(await original.get()).data().stock;
  const company=db.doc("tenants/"+tenant),originalCompany=(await company.get()).data();
  await company.update({enabledModules:[...originalCompany.enabledModules,"website"],publicSite:{enabled:false,headline:"Site original E2E"}});
  try{
    await page.goto("/#/app");
    const sidebar=page.locator("#platform-sidebar");
    await expect(sidebar).toBeVisible({timeout:60000});
    await sidebar.getByRole("button",{name:"Minhas empresas de teste",exact:true}).click();
    const office=page.getByTestId("client-simulation-office");
    await expect(office).toBeVisible();
    await office.getByRole("textbox",{name:/ID do estabelecimento/}).fill(tenant);
    await office.getByRole("button",{name:"Consultar empresa",exact:true}).click();
    const lab=office.getByTestId("direct-simulation-lab");
    await lab.getByRole("button",{name:"Iniciar simulação interna",exact:true}).click();
    const box=lab.getByRole("region",{name:"Simular empresa do cliente"});
    await box.getByRole("button",{name:"Consultar perfis de teste",exact:true}).click();
    const profiles=box.getByRole("combobox",{name:"Perfil a simular",exact:true});
    await expect(profiles.getByRole("option",{name:"Perfil 1 (Proprietário)",exact:true})).toHaveCount(1);
    await expect(profiles).not.toContainText(accounts.owner.name);
    await box.getByRole("button",{name:"Carregar dados do Firebase"}).click();
    await expect(box.getByTestId("simulation-count-total")).toHaveText("24");
    await expect(box.getByText("Produto confidencial da outra empresa",{exact:true})).toHaveCount(0);
    await box.getByRole("button",{name:"Adicionar produto simulado"}).click();
    await box.getByRole("textbox",{name:"Nome",exact:true}).fill("Produto interno somente local");
    await box.getByRole("button",{name:"Salvar na cópia"}).click();
    await expect(box.getByText("Produto interno somente local",{exact:true})).toBeVisible();
    expect((await db.collection("tenants/"+tenant+"/products").get()).size).toBe(24);
    // Change only the dedicated emulator fixture to prove refresh is from the
    // source, never a reuse of the prior snapshot or an update of live records.
    await original.update({stock:originalStock+3});
    const refresh=box.getByRole("button",{name:"Atualizar cópia do Firebase"});
    await confirmDiscard(page,refresh,false);
    await expect(box.getByText("Produto interno somente local",{exact:true})).toBeVisible();
    await confirmDiscard(page,refresh,true);
    const row=box.locator("tr").filter({hasText:"Produto 05"});
    await expect(row.getByRole("cell").nth(3)).toHaveText(String(originalStock+3));
    await expect(box.getByText("Produto interno somente local",{exact:true})).toHaveCount(0);
    const created=(await sessions.get()).docs.filter(doc=>!known.has(doc.id));
    expect(created).toHaveLength(1);
    const session=created[0];
    expect(session.data().status).toBe("active");
    const events=(await session.ref.collection("events").get()).docs.map(doc=>doc.data());
    expect(events.filter(event=>event.action==="simulationDirectProfiles")).toHaveLength(1);
    expect(events.filter(event=>event.action==="simulationDirectLoad")).toHaveLength(2);
    await lab.getByRole("button",{name:"Abrir espelho operacional",exact:true}).click();
    const mirror=page.getByTestId("client-workspace-mirror");
    await expect(mirror).toBeVisible();
    await mirror.getByRole("button",{name:"Consultar perfis",exact:true}).click();
    await mirror.getByRole("button",{name:"Carregar espelho do Firebase",exact:true}).click();
    const frame=mirror.frameLocator("iframe");
    const salesNav=frame.getByRole("button",{name:"Vendas",exact:true}).first();
    await expect(salesNav).toBeVisible({timeout:60000});
    await expect(frame.getByRole("button",{name:"Configurações",exact:true}).first()).toBeVisible();
    await frame.getByRole("button",{name:"Site da loja",exact:true}).first().click();
    await frame.locator("summary").filter({hasText:"Apresentação e contato"}).click();
    const headline=frame.getByLabel("Chamada principal",{exact:true});
    await expect(headline).toHaveValue("Site original E2E");
    await headline.fill("Site alterado somente no espelho");
    await frame.getByRole("button",{name:"Salvar site da loja",exact:true}).click();
    await expect(frame.getByText("Configurações do site salvas.",{exact:true})).toBeVisible();
    expect((await company.get()).data().publicSite.headline).toBe("Site original E2E");
    await salesNav.click();
    await frame.getByRole("button",{name:"Abrir painel de venda (PDV)",exact:true}).click();
    await expect(frame.getByText("Produtos para venda",{exact:true})).toBeVisible();
    expect((await db.collection("tenants/"+tenant+"/products").get()).size).toBe(24);
    await confirmDiscard(page,mirror.getByRole("button",{name:"Sair do espelho",exact:true}));
    await expect(mirror).toHaveCount(0);
    await confirmDiscard(page,lab.getByRole("button",{name:"Encerrar sessão",exact:true}));
    await expect(box).toHaveCount(0);
    await expect(lab.getByRole("button",{name:"Iniciar simulação interna",exact:true})).toBeVisible();
    await expect.poll(async()=> (await session.ref.get()).data().status).toBe("closed");
    expect((await db.collection("supportTickets").get()).docs.map(doc=>doc.id).sort()).toEqual(ticketsBefore);
    expect((await db.collection("tenants/"+tenant+"/products").get()).size).toBe(24);
    expect((await original.get()).data().stock).toBe(originalStock+3);
  }finally{
    await context.close();
    await original.update({stock:originalStock});
    await company.set(originalCompany);
  }
});

test("vendedor real: consulta, busca além dos quatro itens e filtro de estoque", async ({browser})=>{
  const {db}=await adminServices();
  const seller=await browserSession(browser,accounts.seller,"/#/login");
  try {
    const page=seller.page;
    await expect(page).toHaveURL(/#\/app$/,{timeout:60000});
    await expect(page.getByText("Produtos para venda",{exact:true})).toBeVisible({timeout:60000});
    await page.getByRole("button",{name:"Pesquisar produtos",exact:true}).click();
    await page.getByRole("searchbox",{name:"Pesquisar produtos"}).fill("Produto 22");
    await expect(page.getByRole("button",{name:"Adicionar Produto 22",exact:true})).toBeVisible();
    await page.getByRole("searchbox",{name:"Pesquisar produtos"}).fill("Produto 01");
    await page.getByLabel("Somente em estoque").check();
    await expect(page.getByRole("button",{name:"Adicionar Produto 01",exact:true})).toHaveCount(0);
    await db.doc("tenants/"+tenant+"/products/new_test").set({name:"Produto sincronizado E2E",category:"Bebidas",price:1200,stock:10,unit:"un",packSize:1,createdAt:new Date()});
    await db.doc("tenants/"+tenant).update({workspaceRevision:13});
    await page.locator("summary").filter({hasText:/^Online$/}).click();
    await page.getByRole("button",{name:"Forçar consulta dos produtos no banco de dados"}).click();
    await expect(page.getByRole("region",{name:"Sincronização de produtos"}).getByRole("status")).toBeVisible();
    await page.locator("summary").filter({hasText:/^Online$/}).click();
    await page.getByRole("searchbox",{name:"Pesquisar produtos"}).fill("Produto sincronizado E2E");
    await expect(page.getByRole("button",{name:"Adicionar Produto sincronizado E2E",exact:true})).toBeVisible();
  } finally {await db.doc("tenants/"+tenant+"/products/new_test").delete();await db.doc("tenants/"+tenant).update({workspaceRevision:12});await seller.context.close();}
});


test("PDV móvel: navegação compacta, catálogo, itens e pagamentos sem gravar venda", async ({browser})=>{
  const seller=await browserSession(browser,accounts.seller,"/#/login",{width:360,height:800});
  try {
    const page=seller.page;
    await expect(page).toHaveURL(/#\/app$/,{timeout:60000});
    const bar=page.locator(".orbita-mobile-workspace-bar");
    const fullHeader=page.locator(".orbita-workspace-header");
    const nav=page.getByRole("navigation",{name:"Etapas da venda"});
    await expect(bar).toBeVisible();
    await expect(nav).toBeVisible();
    await expect(page.getByRole("button",{name:"Pesquisar produtos",exact:true})).toBeVisible({timeout:60000});
    await nav.getByRole("button",{name:"Produtos",exact:true}).click();
    await page.evaluate(()=>window.scrollBy(0,400));
    await expect.poll(()=>fullHeader.evaluate(el=>el.getBoundingClientRect().bottom)).toBeLessThanOrEqual(54);
    await expect.poll(()=>bar.evaluate(el=>Math.round(el.getBoundingClientRect().top))).toBe(0);
    await page.getByRole("button",{name:"Pesquisar produtos",exact:true}).click();
    await page.getByRole("searchbox",{name:"Pesquisar produtos"}).fill("Produto 22");
    await page.getByRole("button",{name:"Adicionar Produto 22",exact:true}).click();
    await nav.getByRole("button",{name:"Itens (1)",exact:true}).click();
    await expect(page.locator('[data-pos-card="items"]').getByRole("button",{name:"Produto 22",exact:true})).toBeVisible();
    await nav.getByRole("button",{name:"Pagamentos (0)",exact:true}).click();
    await expect(page.locator('[data-pos-card="payments"]')).toBeInViewport();
    await expect(page.getByRole("button",{name:"Confirmar e registrar venda",exact:true})).toBeDisabled();
    await bar.getByRole("button",{name:"Voltar ao topo"}).click();
    await expect.poll(()=>page.evaluate(()=>window.scrollY)).toBe(0);
    await expect(fullHeader).toBeInViewport();
    await nav.getByRole("button",{name:"Produtos",exact:true}).click();
    await page.getByRole("button",{name:"Lista",exact:true}).click();
    await expect(page.getByRole("button",{name:"Adicionar Produto 22",exact:true})).toBeVisible();
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.setViewportSize({width:320,height:720});
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await bar.getByRole("button",{name:"Menu do vendedor",exact:true}).click();
    await expect(page.getByRole("dialog",{name:"Menu do vendedor"})).toBeVisible();
  } finally { await seller.context.close(); }
});

test("Órbit móvel: card compacto, escuta e sugestões preservadas ao minimizar e mover", async ({browser})=>{
  const {db}=await adminServices();
  const owner=await browserSession(browser,accounts.owner,"/#/login",{width:390,height:844});
  try {
    const page=owner.page;
    const before=await db.collection("tenants/"+tenant+"/products").get();
    await expect(page).toHaveURL(/#\/app$/,{timeout:60000});
    await page.getByRole("button",{name:"Abrir menu",exact:true}).click();
    await page.locator("aside").getByRole("button",{name:"Produtos",exact:true}).click();
    await exerciseProductVoiceWindow(page);
    const after=await db.collection("tenants/"+tenant+"/products").get();
    expect(after.docs.map(doc=>[doc.id,doc.data()])).toEqual(before.docs.map(doc=>[doc.id,doc.data()]));
  } finally { await owner.context.close(); }
});

test("backup manual do proprietário: download, módulos especializados e prévia sem alterar Firebase", async ({browser})=>{
  const {db}=await adminServices();
  const base="tenants/"+tenant+"/", paths=[
    "private/recruitment","private/recruitment/jobs/j1/applications/a1","private/recruitment/jobs/j1/applications/a1/resume/0",
    "private/recruitment/people/p1","private/recruitment/people/p1/development/f1",
    "transportData/scaleModels/records/m1","transportData/scaleModels/records/m1/tables/t1","transportData/scaleModels/records/m1/tables/t1/history/1",
    "quality/managementSystem","communicationThreads/direct_e1/messages/m1",
  ];
  const batch=db.batch();
  for(const path of paths) batch.set(db.doc(base+path),{name:"Registro de backup fictício",...(path.endsWith("resume/0")?{bytes:Buffer.from("%PDF-")}:{})});
  batch.set(db.doc(base+"private/recruitment/limits/rate"),{test:"EXCLUIR LIMITE"});
  batch.set(db.doc("tenants/"+otherTenant+"/private/recruitment"),{test:"EMPRESA ALHEIA"});
  await batch.commit();
  const owner=await browserSession(browser,accounts.owner,"/#/login");
  try {
    const page=owner.page;
    await expect(page).toHaveURL(/#\/app$/,{timeout:60000});
    await page.getByRole("button",{name:"Buscar no menu",exact:true}).click();
    await page.getByRole("dialog",{name:"Encontrar uma tela"}).getByRole("textbox").fill("Backup");
    await page.getByRole("dialog",{name:"Encontrar uma tela"}).getByRole("button",{name:"Backup e restauração",exact:true}).click();
    const format=page.getByLabel("Formato do download",{exact:true});
    await expect(page.locator("summary").filter({hasText:"Conteúdo do backup"})).toBeVisible();
    if (!(await format.isVisible())) await page.locator("summary").filter({hasText:"Conteúdo do backup"}).click();
    await format.selectOption("json");
    const pending=page.waitForEvent("download",{timeout:90000});
    await page.getByRole("button",{name:"Baixar backup",exact:true}).click();
    const download=await pending;
    const path=await download.path();
    const raw=await readFile(path,"utf8"), backup=JSON.parse(raw);
    expect(backup.source.scope).toBe("firebase-manual");
    expect(backup.data.products).toHaveLength(24);
    expect(backup.data.specializedGroups.flatMap(g=>g.records.map(r=>r.path)).sort()).toEqual([...paths].sort());
    expect(backup.data.specializedGroups[0].records.find(r=>r.path.endsWith("resume/0")).data.bytes.base64).toBe("JVBERi0=");
    expect(raw).not.toContain("EXCLUIR LIMITE");
    expect(raw).not.toContain("EMPRESA ALHEIA");
    expect(backup.data.settings.ownerUid).toBeUndefined();
    await page.getByRole("button",{name:"Restaurar backup",exact:true}).click();
    const file=page.getByLabel("Arquivo de backup (.json ou .zip)",{exact:true});
    await expect(page.locator("summary").filter({hasText:"Conferir restauração"})).toBeVisible();
    if (!(await file.isVisible())) await page.locator("summary").filter({hasText:"Conferir restauração"}).click();
    await expect(file).toBeVisible();
    await file.setInputFiles({name:"orbita-backup.json",mimeType:"application/json",buffer:Buffer.from(raw)});
    await expect(page.getByRole("cell",{name:"RH e recrutamento",exact:true})).toBeVisible({timeout:60000});
    await expect(page.getByRole("cell",{name:"Transporte",exact:true})).toBeVisible();
    await expect(page.getByRole("button",{name:"Confirmar e substituir dados",exact:true})).toBeDisabled();
    expect((await db.collection(base+"products").get()).size).toBe(24);
    expect((await db.doc(base+"private/recruitment/people/p1").get()).exists).toBe(true);
  } finally {
    await owner.context.close();
    const clean=db.batch();
    for(const path of paths) clean.delete(db.doc(base+path));
    clean.delete(db.doc(base+"private/recruitment/limits/rate"));
    clean.delete(db.doc("tenants/"+otherTenant+"/private/recruitment"));
    await clean.commit();
  }
});


test("admin: menu lateral, roteiro por cenas em duas direções e suporte integrado", async ({browser})=>{
  const admin=await browserSession(browser,accounts.admin);
  const {page,context}=admin;
  try {
    await page.goto("/#/app");
    const sidebar=page.locator("#platform-sidebar");
    await expect(sidebar).toBeVisible({timeout:60000});
    const collapse=page.getByRole("button",{name:"Recolher menu lateral",exact:true});
    const openWidth=(await sidebar.boundingBox()).width;
    // Reproduz o menu rolado, como em telas com muitos módulos.
    await sidebar.evaluate(node=>{node.scrollTop=node.scrollHeight;});
    await expect(collapse).toBeInViewport();
    await collapse.click();
    await expect(page.getByRole("button",{name:"Expandir menu lateral",exact:true})).toHaveAttribute("aria-expanded","false");
    await expect.poll(async()=> (await sidebar.boundingBox()).width).toBeLessThan(openWidth);
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    const panel=page.getByRole("region",{name:"Roteiro por cenas",exact:true});
    await panel.getByRole("button",{name:"Expandir roteiro por cenas verticalmente",exact:true}).click();
    const scene=panel.getByRole("button",{name:/2\. O proprietário entra em cena/});
    await scene.click();
    await expect(scene).toHaveAttribute("aria-current","step");
    const expandedWidth=(await panel.boundingBox()).width;
    const direction=page.locator(".studio-editor-grid > div").last();
    const directionBefore=(await direction.boundingBox()).width;
    await panel.getByRole("button",{name:"Recolher roteiro por cenas horizontalmente",exact:true}).click();
    await expect(panel.getByRole("button",{name:"Expandir roteiro por cenas horizontalmente",exact:true})).toHaveAttribute("aria-expanded","false");
    await expect(scene).toBeHidden();
    await expect.poll(async()=> (await panel.boundingBox()).width).toBeLessThan(expandedWidth);
    await expect.poll(async()=> (await direction.boundingBox()).width).toBeGreaterThan(directionBefore);
    const miniScene=panel.getByRole("button",{name:"Cena 3: Cadastro da empresa",exact:true});
    await expect(miniScene).toBeVisible();
    await miniScene.click();
    await expect(miniScene).toHaveAttribute("aria-current","step");
    await expect(page.getByText("Cena 3 · direção",{exact:true})).toBeVisible();
    await panel.getByRole("button",{name:"Desmarcar todas as cenas",exact:true}).click();
    await panel.getByRole("checkbox",{name:"Incluir cena 3 na seleção",exact:true}).check();
    await expect(panel.getByRole("button",{name:"Excluir cenas selecionadas (1)",exact:true})).toBeEnabled();
    await panel.getByRole("button",{name:"Selecionar todas as cenas",exact:true}).click();
    await panel.getByRole("button",{name:"Expandir roteiro por cenas horizontalmente",exact:true}).click();
    const thirdScene=panel.getByRole("button",{name:/3\. Cadastro da empresa/});
    await expect(thirdScene).toBeVisible();
    await expect(thirdScene).toHaveAttribute("aria-current","step");
    await panel.getByRole("button",{name:"Recolher roteiro por cenas verticalmente",exact:true}).click();
    await expect(thirdScene).toBeHidden();
    await panel.getByRole("button",{name:"Recolher roteiro por cenas horizontalmente",exact:true}).click();
    await expect.poll(()=>page.evaluate(key=>localStorage.getItem(key),"orbita:studio-scene-panel-collapsed:"+accounts.admin.uid)).toBe("true");
    await page.reload();
    await expect(page.getByRole("button",{name:"Expandir menu lateral",exact:true})).toBeVisible({timeout:60000});
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    await expect(panel.getByRole("button",{name:"Expandir roteiro por cenas horizontalmente",exact:true})).toBeVisible();
    await expect(miniScene).toBeVisible();
    await panel.getByRole("button",{name:"Expandir roteiro por cenas horizontalmente",exact:true}).click();
    await panel.getByRole("button",{name:"Expandir roteiro por cenas verticalmente",exact:true}).click();
    await panel.getByRole("button",{name:"Nenhuma",exact:true}).click();
    await panel.getByRole("checkbox",{name:"Incluir Apresentação na exportação",exact:true}).check();
    await panel.getByRole("checkbox",{name:"Incluir O proprietário entra em cena na exportação",exact:true}).check();
    const deleteTwo=panel.getByRole("button",{name:"Excluir selecionadas (2)",exact:true});
    page.once("dialog",dialog=>dialog.dismiss());
    await deleteTwo.click();
    await expect(scene).toBeVisible();
    page.once("dialog",dialog=>dialog.accept());
    await deleteTwo.click();
    await expect(scene).toHaveCount(0);
    await expect(panel.getByRole("button",{name:/1\. Cadastro da empresa/})).toHaveAttribute("aria-current","step");
    page.once("dialog",dialog=>dialog.accept());
    await panel.getByRole("button",{name:"Excluir cena 1: Cadastro da empresa",exact:true}).click();
    await expect(panel.getByRole("button",{name:/1\. Produtos e estoque/})).toHaveAttribute("aria-current","step");
    page.once("dialog",dialog=>dialog.accept());
    await panel.getByRole("button",{name:"Limpar roteiro",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Seu roteiro está vazio",exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Salvar no dispositivo",exact:true}).click();
    await expect(page.getByText("Projeto, capturas e áudios salvos neste navegador.",{exact:true})).toBeVisible();
    await page.reload();
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Seu roteiro está vazio",exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Criar primeira cena",exact:true}).click();
    await expect(page.getByText("Cena 1 · direção",{exact:true})).toBeVisible();
    await panel.getByRole("button",{name:"Expandir roteiro por cenas verticalmente",exact:true}).click();
    await expect(panel.getByRole("button",{name:/1\. Cena personalizada/})).toHaveAttribute("aria-current","step");
    page.once("dialog",dialog=>dialog.accept());
    await panel.getByRole("button",{name:"Excluir cena 1: Cena personalizada",exact:true}).click();
    await expect(page.getByRole("heading",{name:"Seu roteiro está vazio",exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Expandir menu lateral",exact:true}).click();
    await sidebar.getByRole("button",{name:"Central de suporte",exact:true}).click();
    await page.getByRole("dialog",{name:"Salvar antes de continuar?"}).getByRole("button",{name:"Descartar e continuar",exact:true}).click();
    const content=page.locator("#platform-content");
    await expect(content.getByRole("heading",{level:1,name:"Central de suporte",exact:true})).toBeVisible();
    await expect(content.getByRole("button",{name:"Atualizar fila",exact:true})).toBeVisible();
    await expect(ticketArticle(page)).toBeVisible();
    await expect(content.getByText("Abrir novo chamado",{exact:true})).toHaveCount(0);
    await expect(sidebar).toBeVisible();
  } finally {await context.close();}
});

test("admin: demonstração gerada usa ações locais, legendas e exportação sem captura", async ({browser})=>{
  const admin=await browserSession(browser,accounts.admin);
  const {page,context}=admin;
  try {
    await page.goto("/#/app");
    const sidebar=page.locator("#platform-sidebar");
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    const panel=page.getByRole("region",{name:"Roteiro por cenas",exact:true});
    await panel.getByRole("button",{name:"Cena gerada",exact:true}).click();
    await expect(page.getByText("Cena 9 · direção",{exact:true})).toBeVisible();
    const demo=page.locator("details").filter({has:page.getByText("Demonstração gerada · ações na tela",{exact:true})});
    await expect(demo.getByLabel("Modelo de demonstração",{exact:true})).toBeVisible();
    await demo.getByLabel("Modelo de demonstração",{exact:true}).selectOption("sale");
    page.once("dialog",dialog=>dialog.accept());
    await demo.getByRole("button",{name:"Aplicar modelo de ações",exact:true}).click();
    await demo.getByLabel("Nome do produto fictício",{exact:true}).fill("Água de teste");
    await demo.getByLabel("Quantidade na venda fictícia",{exact:true}).fill("5");
    await expect(demo.getByText("5/24 ações · 28s / 180s",{exact:true})).toBeVisible();
    const canvas=page.getByLabel("Prévia da composição da cena e da tela demonstrada",{exact:true});
    await demo.getByRole("button",{name:"Ver quadro da ação 1",exact:true}).click();
    const before=await canvas.evaluate(element=>element.toDataURL());
    await demo.getByRole("button",{name:"Ver quadro da ação 2",exact:true}).click();
    await expect.poll(()=>canvas.evaluate(element=>element.toDataURL())).not.toBe(before);
    await demo.getByRole("button",{name:"Copiar textos e horários para as legendas",exact:true}).click();
    const timeline=page.locator("details").filter({has:page.getByText("Linha do tempo · edição não destrutiva",{exact:true})});
    if(!(await timeline.getByLabel("Texto da legenda",{exact:true}).first().isVisible()))await timeline.locator("summary").click();
    await expect(timeline.getByLabel("Texto da legenda",{exact:true})).toHaveCount(5);
    await page.getByRole("button",{name:"Salvar no dispositivo",exact:true}).click();
    await expect(page.getByText("Projeto, capturas e áudios salvos neste navegador.",{exact:true})).toBeVisible();
    await page.reload();
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    await panel.getByRole("button",{name:"Expandir roteiro por cenas verticalmente",exact:true}).click();
    await panel.getByRole("button",{name:/9\. Demonstração gerada/}).click();
    await expect(demo.getByLabel("Nome do produto fictício",{exact:true})).toHaveValue("Água de teste");
    await expect(demo.getByLabel("Quantidade na venda fictícia",{exact:true})).toHaveValue("5");
    // Export a short generated-only scene without a media source or synthetic voice.
    for(let index=5;index>=2;index--)await demo.getByRole("button",{name:"Excluir ação "+index,exact:true}).click();
    await demo.getByLabel("Duração 1 (s)",{exact:true}).fill("2");
    page.once("dialog",dialog=>dialog.accept());
    await demo.getByRole("button",{name:"Copiar textos e horários para as legendas",exact:true}).click();
    // The screen capture API would fail the test if the export attempted to use it.
    await page.evaluate(()=>{navigator.mediaDevices.getDisplayMedia=()=>{throw Error("Captura manual não permitida neste teste.");};});
    const exportCard=page.locator("details").filter({has:page.getByText("Exportação do filme",{exact:true})});
    await exportCard.locator("summary").click();
    const exportError=exportCard.getByRole("alert");
    // Fail immediately with the actual Studio diagnostic, instead of a generic
    // download timeout if the browser rejects an incomplete recording.
    const outcome=Promise.race([
      page.waitForEvent("download",{timeout:45000}),
      exportError.waitFor({state:"visible",timeout:45000}).then(async()=>{
        throw new Error("Falha na exportação: "+await exportError.innerText());
      }),
    ]);
    // Attach a rejection handler even if the click itself fails first.
    outcome.catch(()=>{});
    await exportCard.getByRole("button",{name:"Exportar cena em edição",exact:true}).click();
    const download=await outcome;
    await expect(exportCard.getByText(/Vídeo WEBM gerado: orbita-cena\.webm/)).toBeVisible();
    expect(download.suggestedFilename()).toBe("orbita-cena.webm");
    const bytes=await readFile(await download.path());
    expect([...bytes.subarray(0,4)]).toEqual([0x1a,0x45,0xdf,0xa3]);
  } finally {await context.close();}
});

test("cliente anexa CSV original ao chamado e administração baixa os mesmos bytes com nome original ou escolhido", async ({browser})=>{
  const csv=Buffer.from("\uFEFFproduto;estado\r\nBebida;pendente\r\n","utf8");
  const owner=await browserSession(browser,accounts.owner);
  const admin=await browserSession(browser,accounts.admin);
  try {
    const article=ticketArticle(owner.page);
    await article.getByLabel("Adicionar anexos a este chamado",{exact:true}).setInputFiles({
      name:"relatorio-sincronizacao.csv",mimeType:"text/csv",buffer:csv,
    });
    await expect(article.getByText("relatorio-sincronizacao.csv",{exact:true})).toBeVisible({timeout:60000});
    await admin.page.getByRole("button",{name:"Atualizar fila",exact:true}).click();
    const target=ticketArticle(admin.page);
    await expect(target.getByText("relatorio-sincronizacao.csv",{exact:true})).toBeVisible();
    const [first]=await Promise.all([admin.page.waitForEvent("download"),target.getByRole("button",{name:"Baixar",exact:true}).click()]);
    expect(first.suggestedFilename()).toBe("relatorio-sincronizacao.csv");
    expect(await readFile(await first.path())).toEqual(csv);
    admin.page.once("dialog",dialog=>dialog.accept("relatorio-recuperado.csv"));
    const [second]=await Promise.all([admin.page.waitForEvent("download"),target.getByRole("button",{name:"Baixar como…",exact:true}).click()]);
    expect(second.suggestedFilename()).toBe("relatorio-recuperado.csv");
    expect(await readFile(await second.path())).toEqual(csv);
  } finally {await owner.context.close();await admin.context.close();}
});

test("proprietário recupera cadastro legado ausente e contagem pela fila real do emulador",async({browser})=>{
  const {db}=await adminServices();
  const owner=await browserSession(browser,accounts.outsider);
  const id="legacy-recovery-e2e",countId="legacy-count-e2e";
  const commandIds=["80ad1328-d570-405b-b98f-6012d0f37f90","80ad1328-d570-405b-b98f-6012d0f37f91"];
  const productPath="tenants/"+otherTenant+"/products/"+id;
  const movementPath="tenants/"+otherTenant+"/movements/"+countId;
  try {
    await owner.page.evaluate(async({uid,tenantId,id,countId,commandIds})=>{
      const db=await new Promise((resolve,reject)=>{
        const request=indexedDB.open("orbita-sync-v1",1);
        request.onupgradeneeded=()=>{request.result.createObjectStore("queue",{keyPath:"seq",autoIncrement:true});request.result.createObjectStore("meta",{keyPath:"key"});};
        request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
      });
      await new Promise((resolve,reject)=>{
        const tx=db.transaction("queue","readwrite"),store=tx.objectStore("queue");
        const common={uid,tenantId,scope:uid+":"+tenantId,createdAt:new Date().toISOString(),baseRevision:1};
        store.add({...common,commandId:commandIds[0],action:"product",payload:{id,name:"Produto recuperado E2E",sku:"REC-E2E",unit:"un",packSize:1,price:350,cost:100},status:"failed",errorCode:"functions/failed-precondition",
          error:"A empresa mudou desde a edição. Atualize os dados e revise o cadastro antes de reenviar."});
        store.add({...common,commandId:commandIds[1],action:"inventoryCount",payload:{productId:id,requestId:countId,expectedStock:0,counted:7,kind:"opening",reason:"Contagem E2E"},status:"pending"});
        tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
      });db.close();
    },{uid:accounts.outsider.uid,tenantId:otherTenant,id,countId,commandIds});
    const page=owner.page;
    await page.goto("/#/app");
    await page.getByRole("button",{name:"Buscar no menu",exact:true}).click();
    const search=page.getByRole("dialog",{name:"Encontrar uma tela"});
    await search.getByRole("textbox").fill("Backup");await search.getByRole("button",{name:"Backup e restauração",exact:true}).click();
    const recover=page.getByRole("button",{name:"Revisar cadastros ausentes no Firebase",exact:true});
    const summary=page.locator("summary").filter({hasText:"Sincronização e dados offline"});
    await expect(summary).toBeVisible();
    if(!(await recover.isVisible()))await summary.click();
    await recover.click();
    await expect(page.getByText(/Produto recuperado E2E.*legacy-recovery-e2e/)).toBeVisible();
    expect((await db.doc(productPath).get()).exists).toBe(false);
    await page.getByRole("button",{name:"Selecionar todos sem conflito de código",exact:true}).click();
    page.once("dialog",dialog=>dialog.accept());
    await page.getByRole("button",{name:"Confirmar e enviar 1 cadastro(s)",exact:true}).click();
    await expect.poll(async()=> (await db.doc(productPath).get()).data()?.stock,{timeout:60000}).toBe(7);
    await expect(page.getByText("Nenhuma operação pendente neste dispositivo.",{exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Enviar pendências ao Firebase",exact:true}).click();
    expect((await db.doc(movementPath).get()).data().stockAfter).toBe(7);
    expect((await db.doc("tenants/"+otherTenant+"/products/private").get()).data().stock).toBe(3);
  }finally{
    await owner.context.close();
    const clean=db.batch();
    clean.delete(db.doc(productPath));clean.delete(db.doc(movementPath));
    for(const commandId of commandIds)clean.delete(db.doc("tenants/"+otherTenant+"/commandReceipts/"+commandId));
    await clean.commit();
  }
});

test("admin: alerta de suporte protege gravação, backup completo restaura captura e roteiro",async({browser})=>{
  const {page,context}=await browserSession(browser,accounts.admin);
  try{
    await page.goto("/#/app");
    const sidebar=page.locator("#platform-sidebar");
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    const all=page.getByLabel("Linha do tempo de todas as cenas",{exact:true});
    await all.getByRole("button",{name:"Dirigir cena 3: Cadastro da empresa",exact:true}).click();
    await expect(page.getByText("Cena 3 · direção",{exact:true})).toBeVisible();
    const direction=page.locator("details").filter({has:page.getByText("Cena 3 · direção",{exact:true})});
    if(!await direction.getByLabel("Título da cena",{exact:true}).isVisible())await direction.locator("summary").click();
    await direction.getByLabel("Título da cena",{exact:true}).fill("Captura para recuperação");
    const scenePanel=page.getByRole("region",{name:"Roteiro por cenas",exact:true});
    await page.locator(".studio-editor-grid").evaluate(grid=>window.scrollTo(0,grid.getBoundingClientRect().top+window.scrollY+180));
    await expect.poll(async()=>{
      const panelBox=await scenePanel.boundingBox(),header=await page.locator(".orbita-workspace-header").boundingBox();
      return panelBox.y>=header.y+header.height-1&&panelBox.y<=header.y+header.height+24;
    }).toBe(true);
    const real=page.locator("details").filter({has:page.getByText("Tela real do Órbita",{exact:true})});
    if(!await real.getByRole("button",{name:"Gravar tela / aba",exact:true}).isVisible())await real.locator("summary").click();
    await expect(real.getByRole("button",{name:"Gravar tela / aba",exact:true})).toBeVisible();
    // A real MediaRecorder receives a synthetic canvas stream so CI never
    // needs permission to capture the display or microphone of a person.
    await page.evaluate(()=>{
      navigator.mediaDevices.getDisplayMedia=async({audio}={})=>{
        const canvas=document.createElement("canvas");canvas.width=320;canvas.height=180;
        const ctx=canvas.getContext("2d");let frame=0;
        const draw=()=>{ctx.fillStyle=frame++%2?"#147d64":"#123456";ctx.fillRect(0,0,320,180);};
        draw();const stream=canvas.captureStream(24);const timer=setInterval(draw,40);
        const track=stream.getVideoTracks()[0];const stop=track.stop.bind(track);
        track.stop=()=>{clearInterval(timer);stop();};
        if(audio){
          const audioContext=new AudioContext();await audioContext.resume();
          const destination=audioContext.createMediaStreamDestination();
          // Feed real samples into the synthetic audio stream. An unconnected
          // destination can yield no audio packets and stall the WebM muxer.
          const tone=audioContext.createOscillator(),gain=audioContext.createGain();
          tone.frequency.value=440;gain.gain.value=.02;tone.connect(gain).connect(destination);tone.start();
          const audioTrack=destination.stream.getAudioTracks()[0],stopAudio=audioTrack.stop.bind(audioTrack);
          audioTrack.stop=()=>{stopAudio();if(audioContext.state!=="closed"){tone.stop();void audioContext.close();}};
          stream.addTrack(audioTrack);
        }
        return stream;
      };
    });
    await real.getByRole("checkbox",{name:"Microfone",exact:true}).uncheck();
    await real.getByRole("checkbox",{name:/Áudio da janela/}).check();
    await real.getByRole("button",{name:"Gravar tela / aba",exact:true}).click();
    await expect(real.getByRole("button",{name:"Finalizar captura",exact:true})).toBeVisible();
    await page.waitForTimeout(1500);
    await real.getByRole("button",{name:"Pausar gravação",exact:true}).click();
    await expect(real.getByText("Gravação pausada",{exact:true})).toBeVisible();
    const frozenTime=await real.getByLabel("Tempo gravado",{exact:true}).textContent();
    await page.waitForTimeout(3500);
    await expect(real.getByLabel("Tempo gravado",{exact:true})).toHaveText(frozenTime);
    await real.getByRole("button",{name:"Retomar gravação",exact:true}).click();
    await page.waitForTimeout(1500);
    await real.getByRole("button",{name:"Pausar gravação",exact:true}).click();
    const support=page.getByRole("button",{name:/^Abrir suporte/});
    await expect(support).toBeVisible();
    await support.click();
    const guard=page.getByRole("dialog",{name:"Salvar antes de continuar?"});
    await expect(guard.getByRole("button",{name:"Finalizar, salvar e continuar",exact:true})).toBeVisible();
    await guard.getByRole("button",{name:"Continuar editando",exact:true}).click();
    await expect(real.getByRole("button",{name:"Finalizar captura",exact:true})).toBeVisible();
    await expect(real.getByRole("button",{name:"Retomar gravação",exact:true})).toBeVisible();
    await page.waitForTimeout(1100);
    await support.click();
    await guard.getByRole("button",{name:"Finalizar, salvar e continuar",exact:true}).click();
    await expect(guard).not.toBeVisible({timeout:20000});
    await expect(page).toHaveURL(/#\/suporte/, {timeout:60000});
    await page.goto("/#/app");
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    await all.getByRole("button",{name:"Dirigir cena 3: Captura para recuperação",exact:true}).click();
    // Cut a middle interval of the actual recorded clip and retain its source.
    const timeline=page.locator("details").filter({has:page.getByText("Linha do tempo · edição não destrutiva",{exact:true})});
    if(!await timeline.getByRole("button",{name:"Adicionar legenda no cursor",exact:true}).isVisible())await timeline.locator("summary").click();
    await timeline.getByRole("button",{name:"Adicionar legenda no cursor",exact:true}).click();
    await timeline.getByLabel("Início 1 (s)",{exact:true}).fill("1.6");
    await timeline.getByLabel("Fim (s)",{exact:true}).fill("2.4");
    await timeline.getByLabel("Texto da legenda",{exact:true}).fill("Após o trecho removido");
    const cuts=timeline.getByRole("region",{name:"Recortar trechos do vídeo",exact:true});
    await cuts.getByLabel("Início do trecho (s)",{exact:true}).fill("0.5");
    await cuts.getByLabel("Fim do trecho (s)",{exact:true}).fill("1.2");
    await cuts.getByRole("button",{name:/^Remover trecho/}).click();
    await expect(cuts.getByText("0.5 – 1.2 s (0.7 s)",{exact:true})).toBeVisible();
    await expect.poll(async()=>Number(await timeline.getByLabel("Início 1 (s)",{exact:true}).inputValue())).toBeCloseTo(.9,5);
    // Undo restores the previous caption, then apply the same edit for backup.
    await cuts.getByRole("button",{name:"Desfazer último corte",exact:true}).click();
    await expect(timeline.getByLabel("Início 1 (s)",{exact:true})).toHaveValue("1.6");
    await cuts.getByLabel("Início do trecho (s)",{exact:true}).fill("0.5");
    await cuts.getByLabel("Fim do trecho (s)",{exact:true}).fill("1.2");
    await cuts.getByRole("button",{name:/^Remover trecho/}).click();
    if(!await direction.getByLabel("Posição da prévia",{exact:true}).isVisible())await direction.locator("summary").click();
    const slider=direction.getByLabel("Posição da prévia",{exact:true});
    await slider.fill("0.4");
    await expect(timeline.getByLabel("Posição na linha do tempo",{exact:true})).toHaveValue("0.4");
    await direction.getByRole("button",{name:"Prévia animada",exact:true}).click();
    await expect(direction.getByRole("button",{name:"Pausar prévia",exact:true})).toBeVisible({timeout:15000});
    await direction.getByRole("button",{name:"Pausar prévia",exact:true}).click();
    await slider.fill("1.1");
    await expect(slider).toHaveValue("1.1");
    await direction.getByRole("button",{name:"Retomar prévia",exact:true}).click();
    await expect.poll(async()=>Number(await slider.inputValue())).toBeGreaterThan(1.2);
    await direction.getByRole("button",{name:"Parar",exact:true}).click();
    // Export the cut clip through the actual renderer with its original audio.
    const exportCard=page.locator("details").filter({has:page.getByText("Exportação do filme",{exact:true})});
    if(!await exportCard.getByRole("button",{name:"Exportar cena em edição",exact:true}).isVisible())await exportCard.locator("summary").click();
    const exportOutcome=Promise.race([
      page.waitForEvent("download",{timeout:45000}),
      exportCard.getByRole("alert").waitFor({state:"visible",timeout:45000}).then(async()=>{throw new Error("Falha na exportação: "+await exportCard.getByRole("alert").innerText());}),
    ]);exportOutcome.catch(()=>{});
    await exportCard.getByRole("button",{name:"Exportar cena em edição",exact:true}).click();
    const edited=await exportOutcome;
    expect(edited.suggestedFilename()).toBe("orbita-cena.webm");
    expect([...(await readFile(await edited.path())).subarray(0,4)]).toEqual([0x1a,0x45,0xdf,0xa3]);
    // A second scene uses a single screen frame, retaining its own captions.
    await all.getByRole("button",{name:"Dirigir cena 4: Produtos e estoque",exact:true}).click();
    if(!await timeline.getByRole("button",{name:"Adicionar legenda no cursor",exact:true}).isVisible())await timeline.locator("summary").click();
    await timeline.getByRole("button",{name:"Adicionar legenda no cursor",exact:true}).click();
    await timeline.getByLabel("Texto da legenda",{exact:true}).fill("Legenda da foto");
    await page.evaluate(()=>{
      navigator.mediaDevices.getDisplayMedia=async options=>{
        if(options.audio!==false)throw new Error("A foto não pode solicitar áudio");
        const canvas=document.createElement("canvas");canvas.width=320;canvas.height=180;
        const ctx=canvas.getContext("2d"),stream=canvas.captureStream(24);
        const draw=()=>{ctx.fillStyle="#147d64";ctx.fillRect(0,0,320,180);};
        draw();const timer=setInterval(draw,40);
        const track=stream.getVideoTracks()[0],stop=track.stop.bind(track);
        track.stop=()=>{clearInterval(timer);stop();};
        window.studioPhotoTrack=track;
        return stream;
      };
    });
    if(!await real.getByRole("button",{name:"Capturar foto da tela",exact:true}).isVisible())await real.locator("summary").click();
    await real.getByRole("button",{name:"Capturar foto da tela",exact:true}).click();
    await expect(page.getByText(/Foto vinculada à cena. Revise/)).toBeVisible();
    await expect(real.getByText(/foto-tela-orbita.png · Imagem/)).toBeVisible();
    await expect(timeline.getByLabel("Texto da legenda",{exact:true})).toHaveValue("Legenda da foto");
    expect(await page.evaluate(()=>window.studioPhotoTrack.readyState)).toBe("ended");
    const [backup]=await Promise.all([page.waitForEvent("download"),page.getByRole("button",{name:"Exportar backup completo",exact:true}).click()]);
    expect(backup.suggestedFilename()).toMatch(/\.orbita-studio$/);
    const backupPath=await backup.path();
    const project=page.locator("details").filter({has:page.getByText("Projeto",{exact:true})});
    if(!await project.getByLabel("Título do vídeo",{exact:true}).isVisible())await project.locator("summary").click();
    await project.getByLabel("Título do vídeo",{exact:true}).fill("Alteração que vai ser descartada");
    await expect(page.getByText(/Rascunho protegido neste navegador/)).toBeVisible();
    // A reload should restore the recovery draft even if the user forced exit.
    page.once("dialog",dialog=>dialog.accept());
    await page.reload();
    await sidebar.getByRole("button",{name:"Estúdio do Órbit",exact:true}).click();
    await expect(page.getByText(/Rascunho recuperado automaticamente/)).toBeVisible();
    if(!await project.getByLabel("Título do vídeo",{exact:true}).isVisible())await project.locator("summary").click();
    await expect(project.getByLabel("Título do vídeo",{exact:true})).toHaveValue("Alteração que vai ser descartada");
    await project.getByLabel("Importar backup ou roteiro",{exact:true}).setInputFiles({name:backup.suggestedFilename(),mimeType:"application/octet-stream",buffer:await readFile(backupPath)});
    await guard.getByRole("button",{name:"Descartar e continuar",exact:true}).click();
    await expect(page.getByText("Backup completo restaurado, incluindo capturas e áudios.",{exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Salvar no dispositivo",exact:true}).click();
    await expect(page.getByText("Projeto, capturas e áudios salvos neste navegador.",{exact:true})).toBeVisible();
    const recovered=await page.evaluate(async uid=>{
      const db=await new Promise((resolve,reject)=>{const r=indexedDB.open("orbita-director-studio-v1",2);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      const value=await new Promise((resolve,reject)=>{const r=db.transaction("projects").objectStore("projects").get(uid);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
      db.close();
      const video=value.scenes[2],media=video.media,photo=value.scenes[3];
      return {name:value.name,title:video.title,size:media.size,seconds:video.mediaSeconds,originalAudio:video.timeline.originalAudio,cuts:video.timeline.videoCuts,cutCaption:video.timeline.cues[0],magic:[...new Uint8Array(await media.slice(0,4).arrayBuffer())],photoType:photo.mediaType,photoMagic:[...new Uint8Array(await photo.media.slice(0,8).arrayBuffer())],caption:photo.timeline.cues[0].text,duration:photo.duration};
    },accounts.admin.uid);
    expect(recovered.name).not.toBe("Alteração que vai ser descartada");
    expect(recovered.title).toBe("Captura para recuperação");
    expect(recovered.size).toBeGreaterThan(0);
    expect(recovered.magic).toEqual([0x1a,0x45,0xdf,0xa3]);
    expect(recovered.originalAudio).toBe(true);
    expect(recovered.cuts).toEqual([{start:0.5,end:1.2}]);
    expect(recovered.cutCaption.start).toBeCloseTo(.9,5);
    expect(recovered.cutCaption.text).toBe("Após o trecho removido");
    expect(recovered.seconds).toBeGreaterThan(1);
    expect(recovered.seconds).toBeLessThan(6);
    expect(recovered.photoType).toBe("image");
    expect(recovered.photoMagic).toEqual([137,80,78,71,13,10,26,10]);
    expect(recovered.caption).toBe("Legenda da foto");
    expect(recovered.duration).toBe(12);
  }finally{await context.close();}
});


test("entrada pública Google e workspace DEV isolado do comercial", async ({browser})=>{
  const {page,context}=await browserSession(browser,accounts.developer,"/#/desenvolvedores/portal");
  try {
    await expect(page.getByRole("heading",{name:"Sua jornada de desenvolvimento"})).toBeVisible();
    const sidebar=page.getByRole("complementary",{name:"Desenvolvedor"});
    await expect(sidebar.getByText("Meus projetos e templates",{exact:true})).toBeVisible();
    await expect(sidebar.getByText("Manual · Desenvolvimento e deploy",{exact:true})).toHaveCount(0);
    await sidebar.getByText("Meus projetos e templates",{exact:true}).click();
    await expect(page.getByRole("heading",{name:"Meus projetos e templates",level:2})).toBeVisible();
    await page.getByLabel("Nome do projeto",{exact:true}).fill("Template E2E");
    await page.getByLabel("Segmento",{exact:true}).fill("Comércio");
    await page.getByLabel("Descrição",{exact:true}).fill("Template exclusivamente fictício.");
    await page.getByRole("button",{name:"Salvar projeto",exact:true}).click();
    await expect(page.getByText("Projeto salvo.",{exact:true})).toBeVisible();
    await page.goto("/#/parceiros/portal");
    await expect(page.getByRole("button",{name:"Ativar este perfil",exact:true})).toBeVisible();
    const {db}=await adminServices();
    assertProfiles(await db.doc("partners/"+accounts.developer.uid).get());
  } finally {await context.close();}
});
function assertProfiles(snapshot) {
  expect(snapshot.get("profiles")).toEqual({commercial:false,developer:true});
}

test("Órbit DEV: autorização, sessão compacta, sugestão e documentação", async ({browser})=>{
  const {db}=await adminServices();
  const ref=db.doc("developerContributors/"+accounts.developer.uid);
  await ref.set({status:"pending",githubUsername:"developer-e2e",branchName:"dev-orbita-developer-e2e",githubAccessStatus:"simulated"});
  const {page,context}=await browserSession(browser,accounts.developer,"/#/desenvolvedores/portal",{width:390,height:844});
  try {
    const trigger=page.getByRole("button",{name:"Órbit por voz · DEV",exact:true});
    await expect(page.getByText("Solicitação pendente de aprovação", {exact:true})).toBeVisible();
    await expect(trigger).toHaveCount(0);
    await ref.update({status:"active"});
    await page.getByRole("button",{name:"Atualizar situação",exact:true}).click();
    await expect(trigger).toBeVisible();
    await page.evaluate(()=>{
      window.__developerVoice={starts:0,current:null};
      window.SpeechRecognition=class {
        start(){window.__developerVoice.starts++;window.__developerVoice.current=this;}
        stop(){queueMicrotask(()=>this.onend?.());}
        abort(){queueMicrotask(()=>this.onend?.());}
      };
    });
    await trigger.click();
    const compact=page.getByRole("region",{name:"Órbit DEV compacto"});
    await expect(compact).toBeVisible();
    await expect(compact.getByText(/Simulação local/)).toBeVisible();
    await compact.getByRole("button",{name:"Ativar microfone"}).click();
    await expect.poll(()=>page.evaluate(()=>window.__developerVoice.starts)).toBe(1);
    await page.evaluate(()=>{
      const result=Object.assign([{transcript:"corrigir erro no estoque"}],{isFinal:true});
      window.__developerVoice.current.onresult({results:[result],resultIndex:0});
    });
    await expect(compact.getByText("corrigir erro no estoque",{exact:true})).toBeVisible();
    await compact.getByRole("button",{name:"Expandir Órbit"}).click();
    const expanded=page.getByRole("dialog",{name:"Órbit — Desenvolvimento"});
    await expect(expanded.getByRole("button",{name:"Parar microfone"})).toBeVisible();
    await expanded.getByRole("button",{name:"Aceitar fala"}).click();
    await expect(expanded.getByLabel("Solicitação de desenvolvimento")).toHaveValue("corrigir erro no estoque");
    await expanded.getByLabel("Critérios de aceite").fill("Reproduzir e validar estoque no emulador");
    await expanded.getByRole("button",{name:"Voltar ao card compacto"}).click();
    await compact.getByRole("button",{name:"Abrir documentação"}).click();
    const minimized=page.getByRole("region",{name:"Órbit DEV recolhido"});
    await expect(minimized).toBeVisible();
    await expect(minimized.getByRole("status")).toContainText("Microfone ativo");
    await expect(page.getByRole("heading",{name:"Documentação do desenvolvedor Órbita"})).toBeVisible();
    await minimized.getByRole("button",{name:"Reabrir Órbit DEV"}).click();
    await compact.getByRole("button",{name:"Expandir Órbit"}).click();
    await expect(expanded.getByLabel("Critérios de aceite")).toHaveValue("Reproduzir e validar estoque no emulador");
    await expect(expanded.getByRole("button",{name:"Copiar resumo para revisão do PR"})).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>window.__developerVoice.starts)).toBe(1);
    await ref.update({status:"inactive"});
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect(trigger).toHaveCount(0);
    await expect(expanded).toHaveCount(0);
  } finally {await context.close();await ref.delete();}
});

test("ADM e VENDAS: troca de conta, cabeçalho compacto e sessões separadas por perfil", async ({browser})=>{
  const owner = await browserSession(browser,accounts.owner,"/#/login",{width:650,height:800},"allow",()=>{
    Object.defineProperty(navigator,"install",{value:undefined, configurable:true});
    Object.defineProperty(navigator,"getInstalledRelatedApps",{value:async()=>[{platform:"webapp",id:location.origin+"/"}],configurable:true});
  });
  const {page,context} = owner;
  try {
    await expect(page).toHaveURL(/#\/app$/,{timeout:60000});
    await page.getByRole("button",{name:"Abrir menu",exact:true}).click();
    await page.locator("aside").getByRole("button",{name:"Produtos",exact:true}).click();
    const header = page.locator(".orbita-workspace-header");
    await expect(header.getByRole("button",{name:"Órbit por voz"})).toBeVisible();
    await expect(header.getByRole("link",{name:"Instalar ADM"})).toHaveCount(0);
    await expect.poll(()=>header.evaluate(el=>el.getBoundingClientRect().height)).toBeLessThan(100);
    await header.getByRole("button",{name:"Mais ferramentas"}).click();
    await expect(header.getByRole("link",{name:"Instalar ADM"})).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.getByRole("button",{name:"Abrir menu",exact:true}).click();
    const ownerMenu = page.locator("aside");
    await expect(ownerMenu.getByRole("link",{name:"Instalar ADM"})).toBeVisible();
    const admUrl = await ownerMenu.getByRole("link",{name:"Instalar ADM"}).getAttribute("href");
    const sellerInstallUrl = await ownerMenu.getByRole("link",{name:"Instalar VENDAS"}).getAttribute("href");
    expect(sellerInstallUrl).toContain("/vendedor/"+tenant+"/");
    expect(sellerInstallUrl).toContain("install=1");
    const admPage = await context.newPage();
    await admPage.goto(admUrl);
    await expect(admPage.locator("#workspace-content").getByText("Distribuidora E2E",{exact:true})).toBeVisible({timeout:60000});
    await expect(admPage.locator('link[rel="manifest"]')).toHaveAttribute("href",/workspace-manifest\.webmanifest/,{timeout:60000});
    const admManifest = await admPage.evaluate(async () => (await fetch(document.querySelector('link[rel="manifest"]').href)).json());
    expect(admManifest.name).toBe("Órbita ADM - Distribuidora E2E");
    expect(admManifest.id).toContain(tenant);
    expect(admManifest.scope).toBe("/adm/"+tenant+"/");
    expect(admManifest.start_url).not.toContain("install=1");
    // Simulate the browser's native, one-shot install invitation. The browser
    // UI itself cannot be forced in headless tests.
    const installDialog = admPage.getByRole("dialog",{name:"Aplicativos"});
    await expect(installDialog).toBeVisible();
    await expect(installDialog.getByRole("status")).toContainText("instalação anterior");
    await expect(installDialog.getByRole("button",{name:"Instalar agora"})).toBeDisabled();
    await admPage.evaluate(()=>{
      window.__testInstallCalls = 0;
      const event = new Event("beforeinstallprompt",{cancelable:true});
      Object.defineProperties(event,{
        prompt:{value:()=>{ window.__testInstallCalls++; return Promise.resolve(); }},
        userChoice:{value:Promise.resolve({outcome:"accepted"})}
      });
      window.dispatchEvent(event);
    });
    await installDialog.getByRole("button",{name:"Instalar agora"}).click();
    await expect.poll(()=>admPage.evaluate(()=>window.__testInstallCalls)).toBe(1);
    await expect(installDialog).toHaveCount(0);
    // Same browser context, different named Firebase App, no shared owner identity.
    const sellerUrl = await ownerMenu.getByRole("link",{name:"Abrir VENDAS"}).getAttribute("href");
    const sellerPage = await context.newPage();
    expect(sellerUrl).not.toContain("install=1");
    await login(sellerPage,accounts.seller,sellerInstallUrl,true);
    await expect(sellerPage.getByRole("navigation",{name:"Etapas da venda"})).toBeVisible({timeout:60000});
    await expect(sellerPage.locator('link[rel="manifest"]')).toHaveAttribute("href",/workspace-manifest\.webmanifest/,{timeout:60000});
    const sellerManifest = await sellerPage.evaluate(async () => (await fetch(document.querySelector('link[rel="manifest"]').href)).json());
    expect(sellerManifest.name).toBe("Órbita VENDAS - Distribuidora E2E");
    expect(sellerManifest.id).not.toBe(admManifest.id);
    expect(sellerManifest.scope).toBe("/vendedor/"+tenant+"/");
    await expect(sellerPage.getByRole("dialog",{name:"Aplicativos"})).toBeVisible();
    await sellerPage.getByRole("button",{name:"Agora não"}).click();
    const sellerHeader = sellerPage.locator(".orbita-workspace-header");
    await expect(sellerHeader.getByRole("button",{name:"Instalar VENDAS"})).toHaveCount(0);
    // The prompt is captured while the menu is still closed, and the next
    // click in the seller menu invokes it directly.
    await sellerPage.evaluate(()=>{
      window.__testInstallCalls=0;
      const event = new Event("beforeinstallprompt",{cancelable:true});
      Object.defineProperties(event,{
        prompt:{value:()=>{window.__testInstallCalls++;return Promise.resolve();}},
        userChoice:{value:Promise.resolve({outcome:"accepted"})}
      });
      window.dispatchEvent(event);
    });
    await sellerPage.getByRole("button",{name:"Menu do vendedor",exact:true}).click();
    const sellerMenu = sellerPage.getByRole("dialog",{name:"Menu do vendedor"});
    await sellerMenu.getByRole("button",{name:"Instalar VENDAS"}).click();
    await expect.poll(()=>sellerPage.evaluate(()=>window.__testInstallCalls)).toBe(1);
    await expect(sellerMenu.getByRole("button",{name:"Instalar VENDAS"})).toHaveCount(0);
    await expect(sellerMenu.getByRole("link",{name:"Abrir ADM"})).toBeVisible();
    await expect(sellerMenu.getByText("VENDAS · Já instalado")).toBeVisible();
    await expect(sellerMenu.getByRole("button",{name:"Instalar ADM"})).toHaveCount(0);
    await expect(ownerMenu.getByText("VENDAS · Já instalado")).toBeVisible();
    await admPage.reload();
    await expect(admPage.locator("#workspace-content").getByText("Distribuidora E2E",{exact:true})).toBeVisible({timeout:60000});
    await page.goto("/#/login");
    await expect(page.getByRole("button",{name:"Continuar com esta conta"})).toBeVisible();
    await page.getByRole("button",{name:"Entrar com outra conta"}).click();
    await expect(page.getByRole("button",{name:"Continuar com Google"})).toBeVisible();
    await sellerPage.reload();
    await expect(sellerPage.getByRole("navigation",{name:"Etapas da venda"})).toBeVisible({timeout:60000});
  } finally { await context.close(); }
});

test("proprietário solicita instalação direta de VENDAS sem assumir o perfil do vendedor", async ({browser})=>{
  const {page,context} = await browserSession(browser,accounts.owner,"/#/login",{width:650,height:800},"allow",()=>{
    Object.defineProperty(navigator,"install",{value:async options=>{ window.__directInstall=options; return {}; },configurable:true});
  });
  try {
    await page.getByRole("button",{name:"Abrir menu",exact:true}).click();
    const ownerMenu = page.locator("aside");
    await ownerMenu.getByRole("button",{name:"Instalar VENDAS"}).click();
    await expect.poll(()=>page.evaluate(()=>window.__directInstall?.manifestId)).toBe("http://127.0.0.1:4178/vendedor/?tenant="+tenant);
    await expect.poll(()=>page.evaluate(()=>new URL(window.__directInstall.manifest).searchParams.get("role"))).toBe("seller");
    await expect(ownerMenu.getByText("VENDAS · Já instalado")).toBeVisible();
    await expect(ownerMenu.getByRole("button",{name:"Instalar ADM"})).toBeVisible();
    const sellerUrl=await ownerMenu.getByRole("link",{name:"Abrir VENDAS"}).getAttribute("href");
    const sellerPage=await context.newPage();
    // The shortcut is not a grant of access. An owner-only account is denied in the seller app.
    await login(sellerPage,accounts.owner,sellerUrl,true);
    await expect(sellerPage.getByRole("heading",{name:"Conta incompatível com este atalho"})).toBeVisible();
    await expect(sellerPage.getByRole("navigation",{name:"Etapas da venda"})).toHaveCount(0);
    await sellerPage.getByRole("button",{name:"Entrar com outra conta"}).click();
    await login(sellerPage,accounts.seller,sellerUrl,true);
    await expect(sellerPage.getByRole("navigation",{name:"Etapas da venda"})).toBeVisible();
    await expect(ownerMenu.getByRole("button",{name:"Instalar ADM"})).toBeVisible();
  } finally { await context.close(); }
});
