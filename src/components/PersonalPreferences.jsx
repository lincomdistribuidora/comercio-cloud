import { isMirror } from "../infrastructure/mirrorSession.js";
import { CollapsibleSection } from "./CollapsibleSection";
import { UserRound, Plus, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { httpsCallable } from "../infrastructure/mirrorCallable.js";
import { firebase, isFirebase } from "../infrastructure/firebase";
import { Button } from "./ui";
const blank = () => ({birthDate:"",gender:"",colors:[],consent:false});
const genders = {female:"Feminino",male:"Masculino",other:"Outro",prefer_not:"Prefiro não informar"};
const call = (action, preferences) => httpsCallable(firebase.functions,"personalPreferences")({action,preferences}).then(r=>r.data);

export function PreferencesFields({ value, onChange }) {
  const [color,setColor] = useState("#2563eb");
  const colorInput = useRef(null);
  function patch(values) { onChange({...value,...values}); }
  return <div className="space-y-4 text-sm">
    <p>Ajude a Órbita a compreender as preferências dos clientes e melhorar os temas e a usabilidade. Todos os campos são opcionais, editáveis e não alteram permissões ou preços. A administração recebe somente totais agregados.</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <label>Data de nascimento (opcional)<input type="date" autoComplete="bday" min="1900-01-01" max={new Date().toISOString().slice(0,10)} value={value.birthDate} onChange={e=>patch({birthDate:e.target.value})}/></label>
      <label>Gênero (opcional)<select value={value.gender} onChange={e=>patch({gender:e.target.value})}><option value="">Não informar</option>{Object.entries(genders).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
    </div>
    <div><p className="font-semibold">Cores preferidas (até 5)</p><div className="mt-2 flex flex-wrap items-center gap-2">{["#2563eb","#10b981","#8b35f5","#ef6475","#f59e0b","#111827","#ffffff"].map(c=><button type="button" key={c} aria-label={"Selecionar cor "+c} aria-pressed={color===c} title={c} onClick={()=>setColor(c)} className="grid size-9 place-items-center rounded-full border-2 border-current/20" style={{backgroundColor:c,color:c==="#ffffff"?"#111827":"#ffffff"}}>{color===c && <Check size={17}/>}</button>)}<button type="button" className="grid size-9 place-items-center rounded-full border" aria-label="Escolher cor personalizada" onClick={()=>colorInput.current?.click()}><Plus size={18}/></button><input ref={colorInput} type="color" aria-label="Cor personalizada" value={color} onChange={e=>setColor(e.target.value)} className="sr-only"/><span className="size-8 rounded-full border border-current/20" title={color} style={{backgroundColor:color}}/><Button type="button" secondary disabled={value.colors.length>=5 || value.colors.includes(color)} onClick={()=>patch({colors:[...value.colors,color]})}>Adicionar cor</Button>{value.colors.map(c=><button type="button" key={c} aria-label={"Remover cor "+c} className="flex items-center gap-1 rounded-lg border px-2 py-1" onClick={()=>patch({colors:value.colors.filter(x=>x!==c)})}><span className="h-4 w-4 rounded border" style={{backgroundColor:c}}/>{c} ×</button>)}</div></div>
    <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 w-auto" checked={value.consent} onChange={e=>patch({consent:e.target.checked})}/> Autorizo o uso dessas informações para melhorar a experiência e os modelos visuais da Órbita. Posso excluir os dados a qualquer momento.</label>
  </div>;
}
export function PersonalPreferences({user}) {
  const [value,setValue] = useState(blank);
  const [loading,setLoading] = useState(true);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  useEffect(()=>{
    let active=true;
    if ((!isFirebase && !isMirror) || !user?.uid) return;
    call("get").then(data=>{if(active)setValue(data);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
    return ()=>{active=false;};
  },[user?.uid]);
  if ((!isFirebase && !isMirror) || !user?.uid || user.orbitaEmployee) return null;
  async function save(action) {
    setLoading(true);setError("");setMessage("");
    try { setValue(await call(action,value));setMessage(action==="clear"?"Preferências excluídas.":"Preferências salvas."); }
    catch(e){setError(e.message);}
    finally{setLoading(false);}
  }
  return <CollapsibleSection title="Meu perfil · preferências pessoais" status="optional" icon={UserRound} description="Data de nascimento, gênero e cores preferidas">
    <div className="mt-4 space-y-4">{error && <p role="alert" className="text-red-600">{error}</p>}{message && <p role="status">{message}</p>}
      <PreferencesFields value={value} onChange={setValue}/>
      <div className="flex flex-wrap gap-2"><Button disabled={loading || (!value.consent && Boolean(value.birthDate || value.gender || value.colors.length))} type="button" onClick={()=>save("save")}>Salvar preferências</Button><Button disabled={loading} type="button" secondary onClick={()=>save("clear")}>Excluir preferências</Button></div>
    </div>
  </CollapsibleSection>;
}
export function PersonalPreferencesSummary() {
  const [summary,setSummary]=useState(null);
  const [error,setError]=useState("");
  async function load(){setError("");try{setSummary(await call("summary"));}catch(e){setError(e.message);}}
  return <section className="space-y-4 rounded-2xl border p-5"><h2 className="font-semibold">Preferências dos clientes</h2><p className="text-sm">Dados opcionais e consentidos; categorias com menos de 5 respostas não são exibidas. Nenhum dado individual é disponibilizado.</p><Button type="button" onClick={load}>Consultar resumo</Button>{error && <p role="alert">{error}</p>}{summary && <><p>Participantes: {summary.participants ?? "Menos de 5"}</p>{summary.truncated && <p>Resumo limitado aos primeiros 5.000 registros.</p>}<div className="grid gap-4 sm:grid-cols-3">{[["Faixas etárias",summary.ages],["Gênero",summary.genders],["Cores",summary.colors]].map(([label,values])=><div key={label} className="rounded-xl border p-3"><h3 className="font-semibold">{label}</h3>{Object.entries(values).map(([key,n])=><p key={key} className="mt-2 flex items-center gap-2">{key.startsWith("#") && <span className="h-4 w-4 rounded" style={{backgroundColor:key}}/>}{genders[key] || key}: {n}</p>)}{!Object.keys(values).length && <p className="mt-2 text-sm text-slate-500">Sem dados suficientes</p>}</div>)}</div></>}</section>;
}
