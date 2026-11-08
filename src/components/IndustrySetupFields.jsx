import { INDUSTRIES, MODULES, modulesForIndustries, websiteSuggestions } from "../domain/industryCatalog";

/** Seleção de segmentos e módulos disponíveis; itens futuros ficam visíveis, mas bloqueados. */
export function IndustrySetupFields({ industries, onIndustriesChange, modules, onModulesChange, businessName = "", showSitePreview = true, showInstagramGuidance = true }) {
  function toggleIndustry(id, checked) {
    const next = checked ? [...industries, id] : industries.filter((item) => item !== id);
    onIndustriesChange(next);
    onModulesChange(modulesForIndustries(next));
  }
  function toggleModule(id, checked) {
    onModulesChange(checked ? [...modules, id] : modules.filter((item) => item !== id));
  }
  const suggestions = websiteSuggestions(businessName, industries);
  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
        <div className="mb-3">
          <h3 className="font-semibold">Quais segmentos descrevem seu negócio?</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">Você pode selecionar mais de um. Os segmentos em desenvolvimento aparecem desabilitados e poderão ser ativados em versões futuras.</p>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {INDUSTRIES.map((item) => (
            <label key={item.id} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${item.active ? "cursor-pointer border-slate-200 dark:border-slate-700" : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50"}`}>
              <input className="w-auto" type="checkbox" checked={industries.includes(item.id)} disabled={!item.active} onChange={(e) => toggleIndustry(item.id, e.target.checked)} />
              <span className="flex-1">{item.label}</span>
              {!item.active && <span className="text-xs">Em breve</span>}
            </label>
          ))}
        </div>
      </section>
      <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
        <h3 className="font-semibold">Módulos sugeridos para começar</h3>
        <p className="mt-1 mb-3 text-sm text-slate-500 dark:text-slate-300">A seleção dos segmentos marcou módulos recomendados. Você pode ajustar os módulos disponíveis para sua operação.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {MODULES.map((item) => (
            <label key={item.id} className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${item.active ? "border-slate-200 dark:border-slate-700" : "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900/50"}`}>
              <input className="mt-0.5 w-auto" type="checkbox" checked={item.active && modules.includes(item.id)} disabled={!item.active} onChange={(e) => toggleModule(item.id, e.target.checked)} />
              <span className="flex-1">{item.label}{!item.active && <span className="mt-1 block text-xs">Em desenvolvimento — ainda não disponível</span>}</span>
            </label>
          ))}
        </div>
      </section>
      {showSitePreview && <section className="rounded-2xl border border-cyan-900/20 bg-cyan-50 p-4 dark:border-cyan-800 dark:bg-cyan-950/30">
        <h3 className="font-semibold text-cyan-950 dark:text-cyan-100">O Orbit prepara a primeira apresentação do seu site</h3>
        <p className="mt-1 text-sm text-cyan-900/80 dark:text-cyan-100/80">Estas sugestões serão preenchidas no editor do site. Você poderá personalizar tudo antes de publicar.</p>
        <div className="mt-3 space-y-3 text-sm">
          <div><b>Chamada principal</b><p>{suggestions.headline}</p></div>
          <div><b>Sobre a loja</b><p>{suggestions.description}</p></div>
          <div><b>Mensagem inicial do WhatsApp</b><p>{suggestions.message}</p></div>
        </div>
      </section>}
      {showInstagramGuidance && <section className="rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
        <h3 className="font-semibold">Conexão com Instagram</h3>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">A integração exige uma conta profissional do Instagram (Business ou Creator) vinculada a uma Página do Facebook e permissões concedidas pela Meta. Contas pessoais não são compatíveis. Você poderá conectar depois, nas configurações do site.</p>
      </section>}
    </div>
  );
}
