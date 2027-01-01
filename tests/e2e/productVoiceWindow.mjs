import { expect } from "@playwright/test";

/** Only replace the browser's external SpeechRecognition transport; the actual
 * voice controller, parsing, proposals, editing form and window state run. */
export async function exerciseProductVoiceWindow(page) {
  await page.evaluate(() => {
    window.__voiceWindowTest = { starts:0, current:null };
    window.SpeechRecognition = class {
      start() { window.__voiceWindowTest.starts++; window.__voiceWindowTest.current=this; }
      stop() { queueMicrotask(()=>this.onend?.()); }
      abort() { queueMicrotask(()=>this.onend?.()); }
    };
  });
  await page.getByRole("button",{name:"Órbit por voz",exact:true}).click();
  const compact=page.getByRole("region",{name:"Órbit por voz compacto"});
  const minimized=page.getByRole("region",{name:"Órbit por voz recolhido"});
  await expect(compact).toBeVisible();
  await expect(compact.getByRole("button",{name:"Cadastrar produto",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.locator("#product-editor-card")).toHaveAttribute("open","");
  await compact.getByRole("checkbox",{name:"Caixa alta nas sugestões"}).check();
  await compact.getByRole("button",{name:"Ativar microfone"}).click();
  await expect.poll(()=>page.evaluate(()=>window.__voiceWindowTest.starts)).toBe(1);
  await page.evaluate(()=>{
    const result=Object.assign([{transcript:"nome do produto água mineral unidades por embalagem 24"}],{isFinal:true});
    window.__voiceWindowTest.current.onresult({results:[result],resultIndex:0});
  });
  await expect(compact.getByRole("button",{name:"Aceitar Nome do produto",exact:true})).toBeVisible();
  await expect(compact.getByText("ÁGUA MINERAL",{exact:true})).toBeVisible();
  await compact.getByRole("button",{name:"Restaurar painel completo"}).click();
  const full=page.getByRole("dialog",{name:"Órbit por voz",exact:true});
  await expect(full).toBeVisible();
  await expect(full.getByRole("button",{name:"Parar Orbit",exact:true})).toBeVisible();
  await full.getByRole("button",{name:"Voltar ao card compacto"}).click();
  await expect(compact.getByRole("button",{name:"Parar microfone"})).toBeVisible();
  await expect(compact.getByRole("checkbox",{name:"Caixa alta nas sugestões"})).toBeChecked();
  // Click on the compact workspace header, not on a voice control.
  await page.locator(".orbita-mobile-workspace-bar").getByText("Produtos",{exact:true}).click();
  await expect(minimized).toBeVisible();
  await expect(minimized.getByRole("status")).toContainText("Microfone ativo");
  await expect(minimized.getByRole("status")).toContainText("pendente");
  await expect.poll(()=>page.evaluate(()=>window.__voiceWindowTest.starts)).toBe(1);
  await minimized.getByRole("button",{name:"Reabrir Órbit"}).click();
  await expect(compact.getByRole("button",{name:"Aceitar Nome do produto",exact:true})).toBeVisible();
  const before=await compact.boundingBox();
  const grip=await compact.getByRole("button",{name:"Mover card do Órbit"}).boundingBox();
  await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2);
  await page.mouse.down(); await page.mouse.move(grip.x+grip.width/2,grip.y+grip.height/2-100,{steps:8}); await page.mouse.up();
  await expect.poll(async()=>Math.abs((await compact.boundingBox()).y-before.y)).toBeGreaterThan(20);
  await page.setViewportSize({width:320,height:640});
  await expect.poll(()=>compact.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1;})).toBe(true);
  await compact.getByRole("button",{name:"Minimizar Órbit",exact:true}).click();
  await minimized.getByRole("button",{name:"Parar microfone"}).click();
  await expect(minimized.getByRole("status")).toContainText("Microfone parado");
  await expect(minimized.getByRole("status")).toContainText("pendente");
  await minimized.getByRole("button",{name:"Reabrir Órbit"}).click();
  await compact.getByRole("button",{name:"Buscar produtos",exact:true}).click();
  await expect(compact.getByRole("button",{name:"Buscar produtos",exact:true})).toHaveAttribute("aria-pressed","true");
  await compact.getByRole("button",{name:"Cadastrar produto",exact:true}).click();
  await compact.getByRole("button",{name:"Aceitar Nome do produto",exact:true}).click();
  await expect(compact.getByRole("button",{name:"Aceitar Nome do produto",exact:true})).toHaveCount(0);
  if (await compact.getByText(/Sugestões pendentes/).count()) page.once("dialog",dialog=>dialog.accept());
  await compact.getByRole("button",{name:"Fechar",exact:true}).click();
  await expect(compact).toHaveCount(0);
  await page.getByRole("button",{name:"Órbit por voz",exact:true}).click();
  await expect(compact.getByRole("button",{name:"Cadastrar produto",exact:true})).toHaveAttribute("aria-pressed","true");
}
