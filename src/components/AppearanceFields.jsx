import { CollapsibleSection } from "./CollapsibleSection";
import { useRef, useState } from "react";
import { Check, Heart, Leaf, Moon, Package, Palette, Plus, Sparkles, Sun } from "lucide-react";
import { STORE_FONTS } from "../domain/storefront.js";
import { companyAppearance } from "../domain/companyAppearance.js";
import { COMPANY_THEME_OPTIONS, COMPANY_CARD_OPTIONS, companyThemes, validateCompanyThemes } from "../../functions/src/domain/companyThemes.js";
import { Button } from "./ui";
const ACCESSIBILITY_PALETTES = {
  standard: {
    light: { background: "#f3f6f5", accent: "#065f46" },
    dark: { background: "#17232b", accent: "#6ee7b7" }
  },

  protanopia: {
    light: { background: "#f1f6fb", accent: "#005a9c" },
    dark: { background: "#142638", accent: "#8fcaff" }
  },

  deuteranopia: {
    light: { background: "#f1f6fb", accent: "#00528f" },
    dark: { background: "#142638", accent: "#9bcfff" }
  },

  tritanopia: {
    light: { background: "#f8f3fa", accent: "#713b86" },
    dark: { background: "#2b1d35", accent: "#e2b4f2" }
  },

  achromatopsia: {
    light: { background: "#f1f1f1", accent: "#222222" },
    dark: { background: "#171717", accent: "#f2f2f2" }
  },

  "high-contrast": {
    light: { background: "#ffffff", accent: "#003b73" },
    dark: { background: "#101820", accent: "#9bd1ff" }
  },
};

const ACCENTS = ["#8b35f5", "#2563eb", "#0ea5e9", "#10b981", "#f59e0b", "#ef6475", "#d946a0"];
const FONT_NAMES = { system:"Padrão do sistema", classic:"Clássica", friendly:"Amigável", clean:"Essencial" };
function readSavedAccents(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(saved) ? [...new Set(saved.filter(c => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c)).map(c => c.toLowerCase()))].slice(0,8) : [];
  } catch { return []; }
}
export function AppearanceFields({ settings, busy = false, tenantId = "", themeOptions = COMPANY_THEME_OPTIONS, partner = false }) {
  const [initial] = useState(() => companyThemes(settings, themeOptions));
  const [themes, setThemes] = useState(initial.themes);
  const [id, setId] = useState(initial.id);
  const [mode, setMode] = useState(initial.mode);
  const [preview, setPreview] = useState(initial.mode);
  const [pendingAccent, setPendingAccent] = useState("");
  const [font, setFont] = useState(settings.fontFamily || "system");
  const [accessibilityProfile, setAccessibilityProfile] = useState(settings.accessibilityProfile || "standard");
  const accentStorageKey = "orbita:appearance-accent-presets:" + (tenantId || "local");
  const [savedAccents, setSavedAccents] = useState(() => readSavedAccents(accentStorageKey));
  const colorInput = useRef(null);
  const THEMES = themeOptions.map(theme => ({ ...theme, ...theme.colors[theme.defaultMode] }));
  const availableThemes = themes.custom ? [...THEMES, { id:"custom", name:"Personalizado", description:"Cores da empresa", defaultMode:mode, preview:"linear-gradient(135deg," + themes.custom[preview].background + "," + themes.custom[preview].accent + ")", ...themes.custom[preview] }] : THEMES;
  const selectedTheme = availableThemes.find(theme => theme.id === id);
  const { background, accent } = themes[id][preview];
  function updateColor(key, value) {
    setThemes(current => ({ ...current, [id]:{ ...current[id], [preview]:{ ...current[id][preview], [key]:value } } }));
  }
  function setBackground(value) { updateColor("background", value); }
  function setAccent(value) { updateColor("accent", value); }
  function selectTheme(theme) {
    setId(theme.id); setMode(theme.defaultMode || preview); setPreview(theme.defaultMode || preview); setPendingAccent("");
  }
  function applyAccessibilityProfile(profile) {
    setAccessibilityProfile(profile);
    const palette = ACCESSIBILITY_PALETTES[profile];
    if (palette) setThemes(current => ({
      ...current, [id]:{ ...current[id],
        light:{ ...current[id].light, ...palette.light },
        dark:{ ...current[id].dark, ...palette.dark }
      }
    }));
    setPendingAccent("");
  }
  function restoreDefaults() {
    const defaults = companyThemes({}, themeOptions);
    setThemes(defaults.themes); setId(defaults.id); setMode(defaults.mode); setPreview(defaults.mode);
    setFont("system"); setAccessibilityProfile("standard"); setPendingAccent("");
  }
  function updateCard(key, value) {
    setThemes(current => {
      const entry = current[id][preview];
      return { ...current, [id]:{ ...current[id], [preview]:{ ...entry, cards:{ ...entry.cards, [key]:value } } } };
    });
  }
  function resetCard(key) {
    setThemes(current => {
      const entry = current[id][preview], cards = { ...entry.cards };
      delete cards[key];
      return { ...current, [id]:{ ...current[id], [preview]:{ ...entry, cards } } };
    });
  }
  function saveAccentPreset() {
    if (!pendingAccent) return;
    const next = [pendingAccent, ...savedAccents.filter(c => c !== pendingAccent)].slice(0,8);
    setSavedAccents(next); setAccent(pendingAccent); setPendingAccent("");
    try { localStorage.setItem(accentStorageKey, JSON.stringify(next)); } catch { /* Preferência local indisponível. */ }
  }
  const accentOptions = [...new Set([...ACCENTS, ...savedAccents])];
  const appearanceStyle = companyAppearance(background, accent, font);
  const accentText = companyAppearance(accent, background, font).color;
  const inputClass = "mt-2 h-11 w-full rounded-xl border border-current/15 bg-surface px-3 text-sm text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand";
  let valid = true;
  try { validateCompanyThemes(themes, id, mode, themeOptions); } catch { valid = false; }
  return <div className="space-y-5 rounded-2xl border border-current/15 bg-mist p-4 text-ink sm:p-5" style={appearanceStyle}>
    <div className="flex items-center gap-4 border-b border-current/15 pb-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl" style={{ backgroundColor: accent, color: accentText }}><Palette size={25} /></span>
      <div className="min-w-0 flex-1"><h2 className="text-lg font-bold">Aparência e acessibilidade</h2><p className="text-xs opacity-70">Personalize a aparência da sua plataforma e facilite o uso conforme suas necessidades.</p></div>
      <button type="button" onClick={restoreDefaults} className="flex shrink-0 items-center gap-2 rounded-full border border-current/20 px-3 py-2 text-xs hover:bg-black/5 dark:hover:bg-white/5"><span aria-hidden="true">↻</span> Restaurar padrão</button>
    </div>
    <CollapsibleSection title="Temas disponíveis" icon={Palette} status="optional" defaultOpen description="Selecione sua paleta">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">{availableThemes.map((theme) => {
        const active = selectedTheme?.id === theme.id;
        const Icon = theme.id === "dark" ? Moon : theme.id === "light" ? Sun : theme.id === "green" ? Leaf : theme.id === "pink" ? Heart : Sparkles;
        return <button key={theme.id} type="button" aria-pressed={active} onClick={() => selectTheme(theme)} style={{ borderColor: active ? `rgb(${appearanceStyle["--brand"]})` : "currentColor", backgroundColor: "rgb(var(--surface))", color: "rgb(var(--ink))" }} className={`overflow-hidden rounded-2xl border text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${active ? "ring-1" : "opacity-90 hover:opacity-100"}`}>
          <span className="relative block h-20 p-2" style={{ background: theme.preview }}><span className="flex h-full gap-1.5 rounded-lg border border-white/15 bg-black/15 p-1.5"><span className="w-1/5 rounded bg-black/20" /><span className="flex-1 space-y-1.5 pt-1"><i className="block h-1.5 w-2/3 rounded-full bg-white/35" /><i className="block h-2/3 rounded bg-white/15" /><i className="block h-1.5 w-1/2 rounded-full" style={{ background: theme.accent }} /></span></span>{active && <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full" style={{ backgroundColor: theme.accent, color: companyAppearance(theme.accent, theme.background).color }}><Check size={15} /></span>}</span>
          <span className="block px-3 pb-2.5 pt-2"><span className="flex items-center gap-1.5 text-xs font-semibold"><Icon size={14} style={{ color: appearanceStyle.color }} />{theme.name}</span><span className="mt-1 block text-[11px] opacity-70">{theme.description}</span></span>
        </button>;
      })}</div>
    </CollapsibleSection>
    <CollapsibleSection title="Versões do tema" status="optional" contentClassName="space-y-3 p-4 border-t border-current/10">
      <p className="text-xs opacity-70">Personalize as cores de cada modo. A restauração recupera as paletas originais.</p>
      <div className="flex flex-wrap gap-2">{[["light", Sun, "Claro"], ["dark", Moon, "Escuro"]].map(([value, Icon, label]) =>
        <button key={value} type="button" aria-pressed={preview === value} onClick={() => { setPreview(value); setPendingAccent(""); }}
          className={"flex items-center gap-2 rounded-full border px-3 py-2 text-sm " + (preview === value ? "border-brand bg-brand/10 font-semibold" : "border-current/20")}>
          <Icon size={16}/> Modo {label}</button>)}</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Fundo do modo {preview === "light" ? "claro" : "escuro"}
          <input type="color" value={background} onChange={event => setBackground(event.target.value)} className="mt-2"/></label>
        <label className="text-sm font-semibold">Modo padrão
          <select name="appearanceDefaultMode" value={mode} onChange={event => setMode(event.target.value)} className={inputClass}>
            <option value="light">Claro</option><option value="dark">Escuro</option>
          </select></label>
      </div>
    </CollapsibleSection>
    <CollapsibleSection title="Cores, fonte e acessibilidade" status="optional" contentClassName="p-4 grid gap-4 md:grid-cols-[1.3fr_1fr_1fr] md:divide-x md:divide-current/15">
      <div className="md:pr-4"><h3 className="mb-2 text-sm font-semibold">Cor de destaque</h3><div className="flex flex-wrap items-center gap-2.5">{accentOptions.map((color) => <button key={color} type="button" aria-label={`${savedAccents.includes(color) ? "Cor salva" : "Usar cor"} ${color}`} title={savedAccents.includes(color) ? `Cor salva: ${color}` : color} aria-pressed={!pendingAccent && accent.toLowerCase() === color.toLowerCase()} onClick={() => { setAccent(color); setPendingAccent("");  }} className={`grid size-8 place-items-center rounded-full border-2 ${!pendingAccent && accent.toLowerCase() === color.toLowerCase() ? "border-current ring-2 ring-current/30" : "border-transparent"}`} style={{ backgroundColor: color, color: companyAppearance(color, background).color }}>{!pendingAccent && accent.toLowerCase() === color.toLowerCase() && <Check size={16} />}</button>)}<button type="button" aria-label="Escolher cor personalizada" onClick={() => colorInput.current?.click()} className="grid size-8 place-items-center rounded-full border border-current/20 bg-surface text-ink hover:opacity-80"><Plus size={17} /></button><input ref={colorInput} type="color" aria-label="Cor personalizada" value={pendingAccent || accent} onChange={(event) => setPendingAccent(event.target.value === accent ? "" : event.target.value)} className="sr-only" /></div>{pendingAccent && <div className="mt-3 flex items-center gap-2"><span className="mr-auto flex items-center gap-2 text-xs opacity-80"><i className="size-4 rounded-full border border-current/20" style={{ backgroundColor: pendingAccent }} /> Nova cor selecionada</span><button type="button" onClick={() => { setAccent(pendingAccent);  setPendingAccent(""); }} className="rounded-lg border border-current/20 px-3 py-1.5 text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5">Aplicar</button><button type="button" onClick={saveAccentPreset} className="rounded-lg bg-[#147d64] px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800">Salvar</button></div>}<button type="button" onClick={() => setBackground(preview === "light" ? "#f3f6f5" : "#17232b")} className="mt-2 text-xs underline">Usar fundo padrão do modo</button></div>
      <label className="block text-sm font-semibold md:px-4">Acessibilidade de cores <span title="Ajusta a paleta para diferentes necessidades de percepção de cores." className="cursor-help opacity-70">ⓘ</span><select name="accessibilityProfile" value={accessibilityProfile} onChange={(event) => applyAccessibilityProfile(event.target.value)} className={inputClass}><option value="standard">◉ &nbsp; Padrão</option><option value="protanopia">Protanopia (vermelho)</option><option value="deuteranopia">Deuteranopia (verde)</option><option value="tritanopia">Tritanopia (azul/amarelo)</option><option value="achromatopsia">Acromatopsia (tons de cinza)</option><option value="high-contrast">Alto contraste</option></select></label>
      <label className="block text-sm font-semibold md:pl-4">Estilo da fonte<select name="fontFamily" value={font} onChange={(event) => setFont(event.target.value)} className={inputClass}>{Object.keys(STORE_FONTS).map((key) => <option key={key} value={key}>Aa &nbsp; {FONT_NAMES[key]}</option>)}</select></label>
    </CollapsibleSection>
    <CollapsibleSection title="Cores dos cards" status="optional" contentClassName="space-y-3 p-4 border-t border-current/10">
      <p className="text-xs opacity-70">Personalize os cards neste tema e modo. Sem cor personalizada, eles seguem o tema.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{COMPANY_CARD_OPTIONS.filter(option=>!partner || option.id==="general").map(option =>
        <div key={option.id} className="rounded-xl border border-current/15 bg-surface p-3">
          <label className="text-sm font-semibold">{option.name}
            <input type="color" className="mt-2" value={themes[id][preview].cards?.[option.id] || background}
              onChange={event => updateCard(option.id, event.target.value)}/></label>
          {option.id === "productTile" && <>
            <p className="mt-2 text-xs opacity-75">Fundo dos produtos exibidos ao vendedor. A borda e o ícone mantêm a cor de identificação do produto.</p>
            <div className="mt-3 rounded-xl border-2 border-t-4 p-3 text-sm" aria-label="Prévia do card do produto"
              style={{ ...companyAppearance(themes[id][preview].cards?.productTile || themes[id][preview].cards?.catalog || background, accent, font), borderTopColor:accent }}>
              <div className="flex items-center justify-between gap-2"><b>Produto de exemplo</b>
                <span className="grid size-8 place-items-center rounded-lg" style={{ backgroundColor:accent, color:accentText }}><Package size={16}/></span></div>
              <span className="text-xs">Estoque 10 UN</span>
            </div>
          </>}
          <button type="button" className="mt-2 text-xs underline" onClick={() => resetCard(option.id)}>Usar cor do tema</button>
        </div>)}</div>
    </CollapsibleSection>
    <section className="overflow-hidden rounded-2xl border border-current/15 bg-surface" style={appearanceStyle}>
      <div className="flex items-center gap-2 border-b border-current/15 px-3 py-2.5"><span className="text-brand"><EyeIcon /></span><div><h3 className="text-sm font-semibold">{partner ? "Prévia do painel do sócio" : "Prévia da sua loja"}</h3><p className="text-[11px] opacity-70">Veja como suas escolhas ficam na prática.</p></div></div>
      <div className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-xs"><span className="text-base font-bold">◉ Órbita</span><nav className="hidden items-center gap-5 sm:flex"><span className="rounded-full px-3 py-1" style={{ backgroundColor: accent, color: accentText }}>Início</span><span>{partner ? "Indicações" : "Produtos"}</span><span>{partner ? "Catálogo" : "Sobre"}</span><span>Contato</span></nav><span aria-hidden="true" className="text-base">⌕ 🛒 ●</span></div>
      <div className="relative overflow-hidden px-4 py-4 sm:px-7" style={{ background: `linear-gradient(105deg, ${background} 0%, ${background} 68%, ${accent} 150%)` }}><p className="relative z-10 text-lg font-bold sm:text-xl">{partner ? "Seu painel de parceria" : "Sua loja ainda mais personalizada"}</p><p className="relative z-10 mt-1 text-xs opacity-80">Com a aparência que combina com você!</p><span aria-hidden="true" className="absolute -bottom-12 right-8 h-20 w-44 rounded-[100%] opacity-50 blur-xl" style={{ backgroundColor: accent }} /></div>
    </section>

    {!valid && <p role="alert" className="text-sm text-rose-600">Escolha um fundo claro para o modo claro e escuro para o modo escuro.</p>}
    <input type="hidden" name="appearanceThemes" value={JSON.stringify(themes)}/>
    <input type="hidden" name="appearanceThemeId" value={id}/>
    <input type="hidden" name="backgroundColor" value={themes[id][mode].background}/>
    <input type="hidden" name="accentColor" value={themes[id][mode].accent}/>
    {!pendingAccent && <div className="flex justify-end border-t border-current/15 pt-3"><Button disabled={busy || !valid}>{busy ? "Salvando..." : "✓  Salvar aparência"}</Button></div>}
  </div>;
}
function EyeIcon() { return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>; }

