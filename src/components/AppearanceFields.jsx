import { useRef, useState } from "react";
import { Check, Moon, Sun, Palette, Plus } from "lucide-react";
import { STORE_FONTS } from "../domain/storefront";
import { companyAppearance } from "../domain/companyAppearance";
import { COMPANY_THEME_OPTIONS, companyThemes, validateCompanyThemes } from "../../functions/src/domain/companyThemes.js";
import { Button } from "./ui";

const ACCENTS = ["#8b35f5", "#2563eb", "#0ea5e9", "#10b981", "#f59e0b", "#ef6475", "#d946a0"];
const FONT_NAMES = { system:"Padrão do sistema", classic:"Clássica", friendly:"Amigável", clean:"Essencial" };
const ACCESSIBILITY = {
  standard:null,
  protanopia:["#f1f6fb","#005a9c","#142638","#8fcaff"],
  deuteranopia:["#f1f6fb","#00528f","#142638","#9bcfff"],
  tritanopia:["#f8f3fa","#713b86","#2b1d35","#e2b4f2"],
  achromatopsia:["#f1f1f1","#222222","#171717","#f2f2f2"],
  "high-contrast":["#ffffff","#003b73","#101820","#9bd1ff"]
};
function savedColors(key) {
  try { return JSON.parse(localStorage.getItem(key) || "[]").filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(0,8); }
  catch { return []; }
}
export function AppearanceFields({ settings, busy = false, tenantId = "" }) {
  const [initial] = useState(() => companyThemes(settings));
  const [themes, setThemes] = useState(initial.themes);
  const [id, setId] = useState(initial.id);
  const [mode, setMode] = useState(initial.mode);
  const [preview, setPreview] = useState(initial.mode);
  const [font, setFont] = useState(settings.fontFamily || "system");
  const [profile, setProfile] = useState(settings.accessibilityProfile || "standard");
  const storageKey = "orbita:appearance-accent-presets:" + (tenantId || "local");
  const [saved, setSaved] = useState(() => savedColors(storageKey));
  const accentInput = useRef(null);
  const colors = themes[id][preview];
  const style = companyAppearance(colors.background, colors.accent, font);
  const options = [...COMPANY_THEME_OPTIONS, ...(themes.custom ? [{ id:"custom", name:"Personalizado", defaultMode:initial.mode }] : [])];
  let valid = true;
  try { validateCompanyThemes(themes, id, mode); } catch { valid = false; }
  function updateColor(key, value) {
    setThemes(current => ({ ...current, [id]:{ ...current[id], [preview]:{ ...current[id][preview], [key]:value } } }));
  }
  function selectTheme(option) {
    setId(option.id); setMode(option.defaultMode); setPreview(option.defaultMode);
  }
  function applyProfile(value) {
    setProfile(value);
    const p = ACCESSIBILITY[value];
    if (p) setThemes(current => ({ ...current, [id]:{
      light:{ background:p[0], accent:p[1] }, dark:{ background:p[2], accent:p[3] }
    } }));
  }
  function restore() {
    setThemes(companyThemes({}).themes); setId("dark"); setMode("dark"); setPreview("dark");
    setFont("system"); setProfile("standard");
  }
  function saveAccent() {
    const next = [colors.accent, ...saved.filter(c => c !== colors.accent)].slice(0,8);
    setSaved(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Preferência local indisponível. */ }
  }
  const fieldClass = "mt-2 w-full rounded-xl border border-current/20 bg-surface p-2 text-ink";
  return <div className="space-y-5 rounded-2xl border border-current/15 bg-surface p-4 sm:p-5">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="flex items-center gap-2 text-lg font-bold"><Palette size={20}/> Aparência e acessibilidade</h2>
        <p className="text-sm opacity-75">Configure as duas versões de cada tema. O modo escolhido pelo usuário também vale na Tela de Venda.</p></div>
      <Button type="button" secondary onClick={restore}>Restaurar padrão</Button>
    </header>
    <section className="space-y-3">
      <h3 className="font-semibold">Temas disponíveis</h3>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">{options.map(option =>
        <button key={option.id} type="button" aria-pressed={id === option.id} onClick={() => selectTheme(option)}
          className={"rounded-xl border p-3 text-left " + (id === option.id ? "border-brand ring-2 ring-brand" : "border-current/20")}>
          <span className="mb-2 flex gap-1">{["light","dark"].map(m => <span key={m} className="h-8 flex-1 rounded-md border border-current/15"
            style={{ background:themes[option.id][m].background, borderBottom:"4px solid " + themes[option.id][m].accent }}/>)}</span>
          <span className="flex items-center gap-2 font-semibold">{option.name} {id === option.id && <Check size={15}/>}</span>
        </button>)}</div>
    </section>
    <section className="space-y-3 rounded-xl border border-current/15 p-4">
      <h3 className="font-semibold">Personalizar versões</h3>
      <div className="flex flex-wrap gap-2">{[["light",Sun,"Claro"],["dark",Moon,"Escuro"]].map(([m,Icon,label]) =>
        <button key={m} type="button" aria-pressed={preview === m} onClick={() => setPreview(m)}
          className={"flex items-center gap-2 rounded-xl border px-3 py-2 " + (preview === m ? "border-brand font-semibold" : "border-current/20")}>
          <Icon size={17}/> Modo {label.toLowerCase()}</button>)}</div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-semibold">Cor de fundo
          <input type="color" className={fieldClass} value={colors.background} onChange={e => updateColor("background",e.target.value)}/></label>
        <div><label className="text-sm font-semibold">Cor de destaque
          <input ref={accentInput} type="color" className={fieldClass} value={colors.accent} onChange={e => updateColor("accent",e.target.value)}/></label>
          <div className="mt-2 flex flex-wrap gap-2">{[...new Set([...ACCENTS,...saved])].map(c =>
            <button key={c} type="button" aria-label={"Usar " + c} title={c} onClick={() => updateColor("accent",c)}
              className="size-7 rounded-full border border-current/20" style={{ backgroundColor:c }}/>)}
            <button type="button" title="Salvar cor de destaque" aria-label="Salvar cor de destaque" onClick={saveAccent}
              className="grid size-7 place-items-center rounded-full border border-current/20"><Plus size={15}/></button>
          </div>
        </div>
      </div>
      {!valid && <p role="alert" className="text-sm text-rose-600">Escolha um fundo claro para o modo claro e escuro para o modo escuro.</p>}
      <div className="rounded-xl border border-current/20 p-4" style={style}>
        <p className="font-semibold">Prévia do modo {preview === "light" ? "claro" : "escuro"}</p>
        <p className="text-sm">Texto e destaque ajustados para leitura.</p>
        <span className="mt-2 inline-block rounded-lg bg-brand px-3 py-1 text-sm" style={{ color:companyAppearance(colors.accent, colors.background, font).color }}>Exemplo de botão</span>
      </div>
    </section>
    <div className="grid gap-4 sm:grid-cols-3">
      <label className="text-sm font-semibold">Modo padrão da empresa
        <select className={fieldClass} value={mode} onChange={e => setMode(e.target.value)}>
          <option value="light">Claro</option><option value="dark">Escuro</option>
        </select></label>
      <label className="text-sm font-semibold">Acessibilidade de cores
        <select className={fieldClass} value={profile} onChange={e => applyProfile(e.target.value)}>
          {Object.keys(ACCESSIBILITY).map(p => <option key={p} value={p}>{{standard:"Padrão",protanopia:"Protanopia",deuteranopia:"Deuteranopia",tritanopia:"Tritanopia",achromatopsia:"Acromatopsia","high-contrast":"Alto contraste"}[p]}</option>)}
        </select></label>
      <label className="text-sm font-semibold">Estilo da fonte
        <select className={fieldClass} value={font} onChange={e => setFont(e.target.value)}>
          {Object.keys(STORE_FONTS).map(f => <option key={f} value={f}>{FONT_NAMES[f] || f}</option>)}
        </select></label>
    </div>
    <p className="text-xs opacity-75">Cada pessoa pode alternar o modo pelo cabeçalho. O padrão da empresa vale até que ela escolha sua preferência.</p>
    <input type="hidden" name="appearanceThemes" value={JSON.stringify(themes)}/>
    <input type="hidden" name="appearanceThemeId" value={id}/>
    <input type="hidden" name="appearanceDefaultMode" value={mode}/>
    <input type="hidden" name="backgroundColor" value={themes[id][mode].background}/>
    <input type="hidden" name="accentColor" value={themes[id][mode].accent}/>
    <div className="flex justify-end"><Button disabled={busy || !valid}>{busy ? "Salvando..." : "Salvar aparência"}</Button></div>
  </div>;
}
