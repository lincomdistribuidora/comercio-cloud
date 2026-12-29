import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ShieldCheck, Database, RefreshCw, X } from "lucide-react";
import { NewSale } from "../pages/NewSale.jsx";
import { SellerCalculatorTools } from "./SellerCalculatorTools.jsx";
import { Button, Field } from "./ui.jsx";
import { companyThemes } from "../../functions/src/domain/companyThemes.js";
import { companyAppearance } from "../domain/companyAppearance.js";
import { simulationProductUpdate, simulationProductDelete, simulationSale, simulationRecordUpdate } from "../domain/customerSimulation.js";
import { money } from "../pages/shared";
import { TRANSPORT_SIMULATION_DATASETS } from "../../functions/src/domain/supportSimulationTransport.js";

const labelProfile=(profile,t)=>profile.simulationIndex?t("assist.direct.profileAlias",{index:profile.simulationIndex}):(profile.name||profile.uid);

function LocalProductEditor({ products, setProducts, currency }) {
  const { t } = useTranslation();
  const s = key => t("assist.simulation."+key);
  const [query,setQuery] = useState("");
  const [draft,setDraft] = useState(null);
  const [error,setError] = useState("");
  const [deleting,setDeleting] = useState("");
  const filtered = products.filter(p => (p.name || "").toLocaleLowerCase().includes(query.toLocaleLowerCase()));
  function edit(product) { setError(""); setDraft(product ? {...product} : { id:crypto.randomUUID(), name:"", category:"", price:0, stock:0, unit:"un", packSize:1 }); }
  function save(e) {
    e.preventDefault();
    try { setProducts(simulationProductUpdate(products,draft)); setDraft(null); setError(""); }
    catch (err) { setError(err.message); }
  }
  return <div className="space-y-3">
    <div className="flex flex-wrap items-end gap-2"><div className="flex-1"><Field label={s("search")} value={query} onChange={e=>setQuery(e.target.value)}/></div><Button type="button" onClick={()=>edit(null)}>{s("add")}</Button></div>
    {draft && <form onSubmit={save} className="space-y-3 rounded-xl border border-amber-500/50 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={s("name")} required maxLength={200} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/>
        <Field label={s("category")} value={draft.category || ""} onChange={e=>setDraft({...draft,category:e.target.value})}/>
        <Field type="number" label={s("price")} required min="0" step="0.01" value={draft.price/100} onChange={e=>setDraft({...draft,price:Math.round(Number(e.target.value)*100)})}/>
        <Field type="number" label={s("stock")} required step="1" value={draft.stock} onChange={e=>setDraft({...draft,stock:Number(e.target.value)})}/>
      </div>
      <div className="flex gap-2"><Button>{s("save")}</Button><Button secondary type="button" onClick={()=>setDraft(null)}>{t("assist.cancel")}</Button></div>
    </form>}
    {error && <p role="alert">{error}</p>}
    <p>{filtered.length} / {products.length} · {s("localCopy")}</p>
    <div className="max-h-[55vh] overflow-auto rounded-xl border border-slate-400/30">
      <table className="w-full text-left text-sm"><thead className="sticky top-0 bg-surface"><tr>{["name","category","price","stock","status"].map(key=><th className="p-2" key={key}>{s(key)}</th>)}<th className="p-2">{s("actions")}</th></tr></thead>
      <tbody>{filtered.map(p=><tr key={p.id} className="border-t border-slate-400/25">
        <td className="p-2 font-semibold">{p.name}</td><td className="p-2">{p.category || "—"}</td><td className="p-2">{money(p.price,currency)}</td><td className="p-2">{p.stock}</td><td className="p-2">{p.archived?s("archived"):s("active")}</td>
        <td className="p-2"><div className="flex flex-wrap gap-2"><Button secondary type="button" onClick={()=>edit(p)}>{s("edit")}</Button>{deleting===p.id?<><Button type="button" onClick={()=>{setProducts(simulationProductDelete(products,p.id));setDeleting("");if(draft?.id===p.id)setDraft(null);}}>{s("confirmDelete")}</Button><Button secondary type="button" onClick={()=>setDeleting("")}>{t("assist.cancel")}</Button></>:<Button secondary type="button" onClick={()=>setDeleting(p.id)}>{s("delete")}</Button>}</div></td>
      </tr>)}</tbody></table>
    </div>
  </div>;
}

/** An isolated preview, not a workspace or login. No tenantId is passed to
 * the real PDV, and its only command callback is an in-memory reducer. */
function Snapshot({ snapshot }) {
  const { t } = useTranslation();
  const s = key => t("assist.simulation."+key);
  const [products,setProducts] = useState(()=>structuredClone(snapshot.products));
  const [epoch,setEpoch] = useState(0);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const settings = snapshot.settings;
  const themes = companyThemes(settings);
  const colors = themes.themes[themes.id][themes.mode];
  const appearance = companyAppearance(colors.background,colors.accent,settings.fontFamily);
  const profile = snapshot.profile;
  const run = async (action,payload) => {
    if (action !== "sale") return false;
    try { setProducts(simulationSale(products,payload,settings)); setError(""); return true; }
    catch (err) { setError(err.message); return false; }
  };
  const reset = () => { if(!window.confirm(s("discardConfirm")))return; setProducts(structuredClone(snapshot.products)); setEpoch(v=>v+1); setMessage(""); setError(""); };
  return <div className="space-y-3" data-testid="customer-simulation-snapshot">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
      {["total","active","archived","inStock","sellerCatalog"].map(key=><div className="rounded-xl border border-slate-400/30 p-3" key={key}><p className="text-xs">{s(key)}</p><strong data-testid={"simulation-count-"+key} className="text-xl tabular-nums">{snapshot.counts[key]}</strong></div>)}
    </div>
    <p className="text-xs"><Database size={14} className="inline"/> {s("queried")} {new Date(snapshot.capturedAt).toLocaleString()} · {s("revision")}: {snapshot.revision} · {s("pageSize")}: {settings.salePageSize || 20}</p>
    <p className="text-xs">{s("memoryOnly")} · {s("cash")}: {settings.cashRegisterRequired?(settings.cashRegisterStatus.open?s("cashOpen"):s("cashClosed")):s("cashOptional")}</p>
    {snapshot.denied ? <p role="alert" className="rounded-xl border border-amber-500 p-3">{s("denied")}</p> : <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>{labelProfile(profile,t)} · {s(profile.role)}</span>
        <Button secondary type="button" onClick={reset}>{s("reset")}</Button>
      </div>
      {["products","stock"].includes(snapshot.page) && <div className="space-y-2"><LocalProductEditor key={epoch} products={products} setProducts={setProducts} currency={settings.currency || "BRL"}/></div>}
      {snapshot.page === "sales" && <div className={"rounded-xl border border-slate-400/30 p-3 " + (themes.mode === "dark" ? "dark" : "")} data-company-theme style={appearance}>
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-current/20 pb-3 mb-3">
          <div><b>{settings.name} · {s("pos")}</b><p className="text-xs">{s("localCopy")}</p></div>
          <SellerCalculatorTools products={products.filter(p=>!p.archived)} settings={settings}/>
        </header>
        <NewSale key={epoch} simulation sellerMode data={{products, settings, customers:[],sales:[]}} member={profile}
          run={run} busy={false} onBack={()=>setEpoch(v=>v+1)} onSaved={()=>{setMessage(s("saleSaved"));setEpoch(v=>v+1);}}
          onRestored={()=>setMessage(s("refreshAbove"))}/>
      </div>}
      {message && <p role="status" className="font-semibold text-emerald-600 dark:text-emerald-300">{message}</p>}
      {error && <p role="alert">{error}</p>}
      <p className="text-xs opacity-80">{s("limits")}</p>
    </>}
  </div>;
}
function TransportSnapshot({ snapshot }) {
  const { t }=useTranslation(), s=key=>t("assist.simulation."+key);
  const dataset=TRANSPORT_SIMULATION_DATASETS.find(item=>item.id===snapshot.dataset);
  const [rows,setRows]=useState(()=>structuredClone(snapshot.rows));
  const [draft,setDraft]=useState(null),[query,setQuery]=useState(""),[error,setError]=useState(""),[deleting,setDeleting]=useState("");
  const filtered=rows.filter(row=>dataset.fields.some(([key])=>String(row[key]??"").toLocaleLowerCase().includes(query.toLocaleLowerCase())));
  const edit=row=>{setError("");setDeleting("");setDraft(row?{...row}:{id:crypto.randomUUID()});};
  function save(e){
    e.preventDefault();
    try{setRows(simulationRecordUpdate(rows,draft,dataset));setDraft(null);setError("");}
    catch(err){setError(err.message);}
  }
  function reset(){
    if(!window.confirm(s("discardConfirm")))return;
    setRows(structuredClone(snapshot.rows));setDraft(null);setError("");setDeleting("");
  }
  return <div className="space-y-3" data-testid="transport-simulation-snapshot">
    <div className="flex flex-wrap justify-between gap-2"><div><h4 className="font-semibold">{s("datasets."+dataset.id)} · {snapshot.settings.name}</h4><p className="text-xs">{s("queried")} {new Date(snapshot.capturedAt).toLocaleString()} · {s("memoryOnly")}</p></div><Button type="button" secondary onClick={reset}>{s("reset")}</Button></div>
    <p className="text-sm">{s("transportLimits")}</p>
    <div className="flex flex-wrap items-end gap-2"><div className="min-w-40 flex-1"><Field label={s("search")} value={query} onChange={e=>setQuery(e.target.value)}/></div><Button type="button" onClick={()=>edit(null)}>{s("addRecord")}</Button></div>
    {draft&&<form onSubmit={save} className="space-y-3 rounded-xl border border-amber-500/50 p-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {dataset.fields.map(([key,type,required])=>type==="boolean"?<label key={key} className="flex flex-col gap-1 text-sm">{s("fields."+key)}<select className="rounded-lg border bg-surface p-2" value={draft[key]===true?"true":draft[key]===false?"false":""} onChange={e=>setDraft(old=>({...old,[key]:e.target.value===""?undefined:e.target.value==="true"}))}><option value="">{s("notSet")}</option><option value="true">{s("yes")}</option><option value="false">{s("no")}</option></select></label>:<Field key={key} type={type} label={s("fields."+key)} required={!!required} maxLength={200} value={draft[key]??""} onChange={e=>setDraft(old=>({...old,[key]:type==="number"&&e.target.value!==""?Number(e.target.value):e.target.value}))}/>)}
      </div>
      <div className="flex gap-2"><Button>{s("save")}</Button><Button type="button" secondary onClick={()=>setDraft(null)}>{t("assist.cancel")}</Button></div>
    </form>}
    {error&&<p role="alert">{error}</p>}
    <p className="text-sm">{filtered.length} / {rows.length} · {s("localCopy")}</p>
    <div className="max-h-[55vh] overflow-auto rounded-xl border border-slate-400/30">
      <table className="w-full text-left text-sm"><thead className="sticky top-0 bg-surface"><tr>{dataset.fields.map(([key])=><th key={key} className="p-2">{s("fields."+key)}</th>)}<th className="p-2">{s("actions")}</th></tr></thead>
        <tbody>{filtered.map(row=><tr key={row.id} className="border-t border-slate-400/25">{dataset.fields.map(([key,type])=><td key={key} className="p-2">{row[key]===undefined||row[key]===""?"—":type==="boolean"?s(row[key]?"yes":"no"):row[key]}</td>)}<td className="p-2"><div className="flex flex-wrap gap-2">
          <Button type="button" secondary onClick={()=>edit(row)}>{s("edit")}</Button>
          {deleting===row.id?<><Button type="button" onClick={()=>{setRows(current=>simulationProductDelete(current,row.id));setDeleting("");if(draft?.id===row.id)setDraft(null);}}>{s("confirmDelete")}</Button><Button secondary type="button" onClick={()=>setDeleting("")}>{t("assist.cancel")}</Button></>:<Button secondary type="button" onClick={()=>setDeleting(row.id)}>{s("delete")}</Button>}
        </div></td></tr>)}</tbody>
      </table>
    </div>
  </div>;
}
export function CustomerSimulation({ call, page, direct=false }) {
  const { t } = useTranslation();
  const s = key => t("assist.simulation."+key);
  const [profiles,setProfiles] = useState(null);
  const [selected,setSelected] = useState("");
  const [datasets,setDatasets] = useState([]);
  const [dataset,setDataset] = useState("");
  const [snapshot,setSnapshot] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  async function loadProfiles() {
    if(snapshot&&!window.confirm(s("discardConfirm")))return;
    setBusy(true); setError(""); setSnapshot(null); setProfiles(null); setSelected("");setDatasets([]);setDataset("");
    try { const data=await call("assistSimulationProfiles",{page});setProfiles(data.profiles);setDatasets(data.datasets||[]);if(direct&&data.profiles.length===1)setSelected(data.profiles[0].uid); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function loadSnapshot() {
    if(snapshot&&!window.confirm(s("discardConfirm")))return;
    setBusy(true);setError("");setSnapshot(null);
    try { const data=await call("assistSimulationLoad",{page,profileUid:selected,...(page==="transport"?{dataset}:{})});setSnapshot(data); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className="space-y-3 rounded-xl border-2 border-amber-500/60 p-3" aria-label={s("title")}>
    <div className="flex flex-wrap items-center gap-2"><ShieldCheck size={20}/><h3 className="font-semibold">{s("title")}</h3><span className="rounded bg-amber-500/15 px-2 py-1 text-xs font-bold">{s("badge")}</span></div>
    <p>{s("description")}</p>
    <div className="flex flex-wrap items-end gap-2">
      <Button type="button" secondary disabled={busy} onClick={loadProfiles}>{direct?t("assist.direct.profiles"):s("profiles")}</Button>
      {profiles && <label className="flex flex-1 flex-col gap-1">{s("profile")}<select aria-label={s("profile")} value={selected} disabled={busy} onChange={e=>{if(snapshot&&!window.confirm(s("discardConfirm")))return;setSelected(e.target.value);setSnapshot(null);}} className="rounded-lg border border-slate-400/40 bg-surface p-2">
        <option value="">{s("choose")}</option>{profiles.map(p=><option key={p.uid} value={p.uid}>{labelProfile(p,t)} ({s(p.role)})</option>)}
      </select></label>}
      {page==="transport"&&profiles&&<label className="flex flex-1 flex-col gap-1">{s("dataset")}<select className="rounded-lg border bg-surface p-2" value={dataset} disabled={busy} onChange={e=>{if(snapshot&&!window.confirm(s("discardConfirm")))return;setDataset(e.target.value);setSnapshot(null);}}><option value="">{s("choose")}</option>{datasets.map(id=><option key={id} value={id}>{s("datasets."+id)}</option>)}</select></label>}
      {selected && <Button type="button" disabled={busy||(page==="transport"&&!dataset)} onClick={loadSnapshot}><span className="flex items-center gap-2"><RefreshCw size={16}/>{s(snapshot?"refreshCopy":"load")}</span></Button>}
      {snapshot && <Button type="button" secondary disabled={busy} onClick={()=>{if(window.confirm(s("discardConfirm")))setSnapshot(null);}}><span className="flex items-center gap-2"><X size={16}/>{s("close")}</span></Button>}
      {page==="transport"&&profiles&&!datasets.length&&<p className="text-sm">{s("noDatasets")}</p>}
    </div>
    {busy && <p role="status">{s("loading")}</p>}
    {error && <p role="alert">{error}</p>}
    {snapshot && (snapshot.page==="transport"?<TransportSnapshot key={snapshot.capturedAt} snapshot={snapshot}/>:<Snapshot key={snapshot.capturedAt} snapshot={snapshot}/>)}
  </section>;
}
