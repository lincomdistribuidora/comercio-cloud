import { calculateQuote, ACTIVE_SEGMENTS, QUOTE_DEPARTMENTS, createQuoteSelection, DEFAULT_QUOTE_PRICING } from "../domain/quoteCatalog";
import { Button } from "./ui";
import { Copy, MessageSquareText } from "lucide-react";

const money = cents => (cents / 100).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });

export function QuoteSimulator({ selectedIndustry, setSelectedIndustry, selection, setSelection, contactName = "", onCopied, onInquiry, pricing = DEFAULT_QUOTE_PRICING }) {
  const quote = calculateQuote(selection, pricing);
  const pageRate = money(quote.pagePriceCents);
  const itemRate = money(quote.itemPriceCents);
  const segmentLabel = ACTIVE_SEGMENTS.find(segment => segment.id === selectedIndustry)?.label || "Personalizado";
  const proposal = [
    "ORÇAMENTO ÓRBITA — ESTIMATIVA MENSAL",
    "Cliente: " + (contactName || "A definir"),
    "Segmento de referência: " + segmentLabel,
    "Páginas: " + quote.pageCount + " × " + pageRate + " = " + money(quote.pageCount * quote.pagePriceCents),
    "Componentes: " + quote.itemCount + " × " + itemRate + " = " + money(quote.itemCount * quote.itemPriceCents),
    "Total estimado: " + money(quote.monthlyCents) + "/mês",
    "",
    ...quote.departments.flatMap(department => [
      department.name,
      ...department.selectedModules.flatMap(module => [
        "  " + module.label,
        ...module.selectedPages.map(item => "    " + item.name + ": " + money(item.amountCents) + "/mês (" + item.itemCount + " componentes)"),
      ]),
    ]),
    "",
    "Cálculo: " + pageRate + " por página/mês + " + itemRate + " por componente selecionado. Itens obrigatórios permanecem incluídos. Estimativa inicial sujeita à validação comercial; não cria contrato ou cobrança.",
  ].join("\n");
  const inquiry = { summary:proposal, monthlyCents:quote.monthlyCents, industry:segmentLabel, pageCount:quote.pageCount, itemCount:quote.itemCount };

  function toggleModule(moduleId, included) {
    const module = QUOTE_DEPARTMENTS.flatMap(department => department.modules).find(item => item.id === moduleId);
    if (!module) return;
    setSelection(current => ({ ...current, [moduleId]: {
      ...current[moduleId], included,
      pages: Object.fromEntries(module.pages.map(page => [page.id, {
        ...current[moduleId]?.pages?.[page.id],
        included: included ? true : current[moduleId]?.pages?.[page.id]?.included === true,
        items: current[moduleId]?.pages?.[page.id]?.items || Object.fromEntries(page.items.map(item => [item.id, item.required || item.selected])),
      }])),
    }}));
  }
  function togglePage(moduleId, pageId, included) {
    setSelection(current => ({ ...current, [moduleId]: { ...current[moduleId], pages: {
      ...current[moduleId].pages, [pageId]: { ...current[moduleId].pages[pageId], included },
    }}}));
  }
  function toggleItem(moduleId, pageId, itemId, included) {
    setSelection(current => ({ ...current, [moduleId]: { ...current[moduleId], pages: {
      ...current[moduleId].pages, [pageId]: { ...current[moduleId].pages[pageId], items: {
        ...current[moduleId].pages[pageId].items, [itemId]: included,
      }},
    }}}));
  }
  function copyQuote() {
    const clipboard = navigator.clipboard;
    if (!clipboard?.writeText) return;
    clipboard.writeText(proposal).then(() => onCopied?.()).catch(() => {});
  }

  return <section className="space-y-5">
    <div><h2 className="text-xl font-semibold">Orçamento mensal por segmento</h2><p className="mt-1 max-w-4xl text-sm leading-6 text-slate-500">Escolha um segmento para carregar uma composição inicial de módulos. Depois personalize departamentos, módulos, páginas e componentes. A simulação mantém os valores de referência atuais. Um representante comercial pode personalizar a proposta conforme a necessidade do negócio. Os itens obrigatórios ficam marcados e bloqueados.</p></div>
    <label className="block max-w-xl text-sm font-semibold">Segmento predefinido<select className="mt-1 block w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-slate-100" value={selectedIndustry} onChange={event=>{const next=event.target.value;setSelectedIndustry(next);setSelection(createQuoteSelection(next));}}>{ACTIVE_SEGMENTS.map(segment=><option key={segment.id} value={segment.id}>{segment.label}</option>)}</select><span className="mt-1 block text-xs font-normal text-slate-500">A seleção carrega os módulos padrão existentes para esse segmento. Você pode ajustar a simulação abaixo.</span></label>
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-xs text-slate-500">Páginas selecionadas</p><p className="mt-1 text-2xl font-bold">{quote.pageCount}</p><p className="text-xs text-slate-500">{pageRate} por página/mês</p></div>
      <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"><p className="text-xs text-slate-500">Componentes selecionados</p><p className="mt-1 text-2xl font-bold">{quote.itemCount}</p><p className="text-xs text-slate-500">{itemRate} por componente/mês</p></div>
      <div className="rounded-xl border border-cyan-300 bg-cyan-50 p-4 text-cyan-950 dark:border-cyan-900 dark:bg-cyan-950 dark:text-cyan-100"><p className="text-xs">Estimativa mensal</p><p className="mt-1 text-2xl font-bold">{money(quote.monthlyCents)}</p><p className="text-xs">Atualizada com as seleções</p></div>
    </div>
    <div className="space-y-3">
      {QUOTE_DEPARTMENTS.map((department,index)=><details key={department.id} open={index===0} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
        <summary className="cursor-pointer font-semibold">{department.name}<span className="ml-3 text-xs font-normal text-slate-500">{money(department.monthlyCents)}/mês · {department.pageCount} página(s)</span></summary>
        <div className="mt-4 space-y-3">
          {department.modules.map(module=>{const moduleSelection=selection[module.id];return <article key={module.id} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
            <label className="flex items-center gap-3 font-semibold"><input type="checkbox" checked={moduleSelection.included} onChange={event=>toggleModule(module.id,event.target.checked)}/>{module.label}<span className="ml-auto text-xs font-normal text-slate-500">{module.pages.filter(page=>moduleSelection.pages[page.id].included).length} página(s)</span></label>
            {moduleSelection.included&&<div className="mt-3 space-y-3 border-l-2 border-cyan-300 pl-3">
              {module.pages.map(modulePage=>{const pageSelection=moduleSelection.pages[modulePage.id];const itemCount=modulePage.items.filter(entry=>pageSelection.items[entry.id]===true).length;return <div key={modulePage.id} className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900">
                <label className="flex flex-wrap items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={pageSelection.included} onChange={event=>togglePage(module.id,modulePage.id,event.target.checked)}/>{modulePage.name}<span className="ml-auto text-xs text-slate-500">{money(pageSelection.included?quote.pagePriceCents+itemCount*quote.itemPriceCents:0)}/mês · {pageSelection.included?itemCount:0} componente(s)</span></label>
                {pageSelection.included&&<ul className="mt-3 grid gap-2 sm:grid-cols-2">{modulePage.items.map(entry=><li key={entry.id}><label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={pageSelection.items[entry.id]===true} disabled={entry.required} onChange={event=>toggleItem(module.id,modulePage.id,entry.id,event.target.checked)}/><span>{entry.name} <span className="text-slate-500">· {itemRate}{entry.required?" · obrigatório":""}</span></span></label></li>)}</ul>}
              </div>;})}
            </div>}
          </article>;})}
        </div>
      </details>)}
    </div>
    <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold">Resumo do orçamento para {segmentLabel}</h3><p className="text-xs text-slate-500">{quote.pageCount} página(s) + {quote.itemCount} componente(s) · {money(quote.monthlyCents)}/mês</p></div><div className="flex flex-wrap gap-2">{onInquiry && <Button type="button" secondary disabled={!quote.pageCount} onClick={()=>onInquiry(inquiry)}><MessageSquareText size={16}/> Consultar valor</Button>}<Button type="button" disabled={!quote.pageCount} onClick={copyQuote}><Copy size={16}/> Copiar orçamento</Button></div></div>
      <p className="mt-3 text-xs leading-5 text-slate-500">Estimativa baseada no catálogo padrão atual. O representante de vendas pode personalizar o valor e a composição. A simulação não cria contrato nem cobrança.</p>
    </div>
  </section>;
}
