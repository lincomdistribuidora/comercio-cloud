import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, LayoutDashboard, Menu, Package, ShoppingBag, Warehouse, Settings2, ShieldCheck, Lock, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";
import { companyThemes } from "../../functions/src/domain/companyThemes.js";
import { companyAppearance } from "../domain/companyAppearance.js";
import { sellerPageAllowed } from "../../functions/src/domain/sellerWorkspaceAccess.js";
import { MODULES } from "../../functions/src/domain/industryCatalog.js";
import { mirrorWorkspace, mirrorCommand } from "../domain/customerSimulation.js";
import { PanelBackContext, useBackRegistry } from "../application/usePanelBack";
import { Products } from "../pages/Products";
import { Stock } from "../pages/Stock";
import { NewSale } from "../pages/NewSale";
import { Button, Card } from "./ui";
import { SidebarSection, SidebarToggle, SidebarBackdrop, sidebarPanelClass } from "./SidebarNavigation";
import { SellerCalculatorTools } from "./SellerCalculatorTools";

const icons={overview:LayoutDashboard,products:Package,stock:Warehouse,sales:ShoppingBag,settings:Settings2};
const supported=["products","stock","sales"];
const clock=()=>performance.now();

// Native modal isolates background interaction. The only server calls are
// the already-authorized simulation reads; no real tenant ID or repository is
// supplied to the operational components.
export function ClientWorkspaceMirror({call,pages,onClose}) {
  const {t}=useTranslation(), s=k=>t("assist.mirror."+k);
  const dialog=useRef(null),sequence=useRef(0), stateRef=useRef(null),expires=useRef(0);
  const scroll=useRef(null);
  const [profiles,setProfiles]=useState([]),[selected,setSelected]=useState(""),[snapshot,setSnapshot]=useState(null),[data,setData]=useState(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[page,setPage]=useState("overview"),[epoch,setEpoch]=useState(0);
  const [collapsed,setCollapsed]=useState(false),[mobile,setMobile]=useState(false);
  const registry=useBackRegistry();
  const source=["sales","products","stock"].find(id=>pages.includes(id));
  const invalidate=useCallback(()=>{sequence.current++;stateRef.current=null;},[]);
  useEffect(()=>{
    const element=dialog.current;element.showModal();
    return()=>{invalidate();element.close();};
  },[invalidate]);
  async function list() {
    const seq=++sequence.current;setBusy(true);setError("");
    try{const result=await call("assistSimulationProfiles",{page:source});if(seq!==sequence.current)return;
      setProfiles(result.profiles);setSelected(result.profiles.find(p=>p.role==="owner")?.uid||result.profiles[0]?.uid||"");
    }catch(err){if(seq===sequence.current)setError(err.message);}
    finally{if(seq===sequence.current)setBusy(false);}
  }
  async function load(){
    if(!selected||busy)return;
    if(snapshot&&!window.confirm(t("assist.simulation.discardConfirm")))return;
    const seq=++sequence.current;setBusy(true);setError("");setNotice("");
    try{
      const value=await call("assistSimulationLoad",{page:source,profileUid:selected});
      if(seq!==sequence.current)return;
      const copy=mirrorWorkspace(value);
      expires.current=clock()+Math.max(0,value.expiresAt-value.serverNow);
      setSnapshot(value);stateRef.current=copy;setData(copy);setEpoch(n=>n+1);setPage(value.profile.role==="seller"&&!value.denied?"sales":"overview");
    }catch(err){if(seq===sequence.current)setError(err.message);}
    finally{if(seq===sequence.current)setBusy(false);}
  }
  function close(){
    if(snapshot&&!window.confirm(t("assist.simulation.discardConfirm")))return;
    stateRef.current=null;sequence.current++;onClose();
  }
  function navigate(id){setPage(id);setMobile(false);setError("");setNotice("");scroll.current?.scrollTo({top:0});}
  function reset(){if(!snapshot||!window.confirm(t("assist.simulation.discardConfirm")))return;
    const copy=mirrorWorkspace(snapshot);stateRef.current=copy;setData(copy);setEpoch(n=>n+1);setNotice(s("resetDone"));setError("");
  }
  async function run(action,payload){
    if(!snapshot||snapshot.denied||!stateRef.current||clock()>=expires.current)return false;
    try{
      const next=mirrorCommand(stateRef.current,snapshot.profile,action,payload,()=>crypto.randomUUID(),new Date().toISOString());
      stateRef.current=next;setData(next);setError("");setNotice(s("saved"));return true;
    } catch(err){setNotice("");setError(err.message);return false;}
  }
  const settings=data?.settings, member=snapshot?.profile;
  const theme=settings?companyThemes(settings):null;
  const colors=theme?.themes[theme.id][theme.mode];
  const style=colors?companyAppearance(colors.background,colors.accent,settings.fontFamily):{};
  const owner=member?.role==="owner";
  const enabled=settings?.enabledModules||[];
  const allowed=supported.filter(id=>enabled.includes(id)&&sellerPageAllowed(member,id)&&!snapshot?.denied&&(owner||id==="sales"));
  const others=owner?enabled.filter(id=>!supported.includes(id)):(enabled.includes("communication")?["communication"]:[]);
  const entries=["overview",...allowed,...(owner?["settings"]:[])];
  const navLabel=id=>t("nav."+id,{defaultValue:MODULES.find(m=>m.id===id)?.label||id});
  const props={data,member,run,busy:false,simulation:true,onOpenProducts:()=>allowed.includes("products")&&navigate("products"),onOpenSettings:()=>owner&&navigate("settings")};
  const labelProfile=p=>t("assist.direct.profileAlias",{index:p.simulationIndex})+" ("+t("assist.simulation."+p.role)+")";
  function navButton(id){
    const Icon=icons[id]||Lock;
    return <button key={id} type="button" aria-current={page===id?"page":undefined} title={navLabel(id)} onClick={()=>navigate(id)}
      className={"flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm "+(page===id?"bg-brand text-white":"hover:bg-brand/10")+(collapsed?" lg:justify-center":"")}>
      <Icon size={19} className="shrink-0"/><span className={collapsed?"lg:sr-only":""}>{navLabel(id)}</span></button>;
  }
  return createPortal(<dialog ref={dialog} onCancel={e=>{e.preventDefault();close();}} aria-label={s("title")}
    className={"fixed inset-0 m-0 h-[100dvh] w-screen max-h-none max-w-none overflow-hidden border-0 bg-surface p-0 text-ink "+(theme?.mode==="dark"?"dark":"")}
    data-testid="client-workspace-mirror" data-company-theme={!!settings||undefined} data-company-dark={theme?.mode==="dark"||undefined} style={style}>
    <PanelBackContext.Provider value={registry.register}>
      <div className="flex h-full flex-col">
        <header className="z-[60] flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/50 bg-amber-950 p-3 text-amber-100">
          <div className="flex min-w-0 items-center gap-2"><ShieldCheck size={19}/><strong>{s("badge")}</strong><span className="truncate text-xs">{settings?.name}</span></div>
          <Button type="button" secondary onClick={close}>{s("close")}</Button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          {snapshot&&<>
            <SidebarBackdrop open={mobile} onClose={()=>setMobile(false)}/>
            <aside id="mirror-sidebar" className={sidebarPanelClass(mobile,collapsed)+" lg:!h-full lg:!static"} aria-label={t("sidebar.groups.workspace")}>
              <div className="mb-3 flex items-center justify-between gap-2"><b className={collapsed?"lg:sr-only":""}>Órbita · {settings.name}</b><SidebarToggle collapsed={collapsed} onToggle={()=>setCollapsed(v=>!v)} onClose={()=>setMobile(false)} controls="mirror-sidebar"/></div>
              <SidebarSection title={t("sidebar.groups.operation")} compact={collapsed} first>{entries.map(navButton)}</SidebarSection>
              {!!others.length&&<SidebarSection title={s("notAvailable")} compact={collapsed}>{others.map(id=><button key={id} type="button" disabled title={navLabel(id)+" · "+s("notAvailable")} className="flex w-full gap-2 rounded-lg p-2 text-left text-xs opacity-60"><Lock size={16} className="shrink-0"/><span className={collapsed?"lg:sr-only":""}>{navLabel(id)}</span></button>)}</SidebarSection>}
            </aside>
          </>}
          <main ref={scroll} className="min-w-0 flex-1 overflow-auto bg-surface">
            <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-current/15 bg-surface px-4 py-3">
              <div className="flex items-center gap-2">
                {snapshot&&<button className="lg:hidden" type="button" aria-label={t("sidebarExpand")} onClick={()=>setMobile(true)}><Menu size={22}/></button>}
                {registry.back&&<button type="button" aria-label={t("back")} onClick={()=>registry.back()}><ArrowLeft size={20}/></button>}
                <b>{snapshot?navLabel(page):s("title")}</b>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!profiles.length&&<Button type="button" disabled={busy} onClick={list}>{s("profiles")}</Button>}
                {!!profiles.length&&<label className="text-sm">{s("profile")} <select className="rounded-lg border bg-surface p-2" value={selected} disabled={busy} onChange={e=>setSelected(e.target.value)}>{profiles.map(p=><option key={p.uid} value={p.uid}>{labelProfile(p)}</option>)}</select></label>}
                {!!selected&&<Button type="button" disabled={busy} onClick={load}><RefreshCw size={15} className="inline mr-1"/>{snapshot?s("refresh"):s("load")}</Button>}
                {snapshot&&<Button type="button" secondary onClick={reset}>{s("reset")}</Button>}
              </div>
            </div>
            <div className="space-y-4 p-4 lg:p-7">
              <p className="rounded-lg border border-amber-500/50 p-3 text-sm">{s("limits")}</p>
              {snapshot&&<p className="text-xs">{labelProfile(member)} · {t("assist.simulation.queried")} {new Date(snapshot.capturedAt).toLocaleString()} · {t("assist.simulation.revision")}: {snapshot.revision}</p>}
              {error&&<p role="alert" className="text-red-600">{error}</p>}{notice&&<p role="status" className="text-emerald-600">{notice}</p>}
              {!snapshot&&<Card title={s("title")}><p>{s("intro")}</p></Card>}
              {snapshot&&<div key={snapshot.capturedAt+":"+epoch+":"+page}>
                {page==="overview"&&<div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-3">{[["total",data.products.length],["active",data.products.filter(p=>!p.archived).length],["inStock",data.products.filter(p=>!p.archived&&p.stock>0).length]].map(([k,v])=><Card key={k} title={t("assist.simulation."+k)}><b className="text-2xl">{v}</b></Card>)}</div>
                  {snapshot.denied&&<p role="alert">{t("assist.simulation.denied")}</p>}
                  <Card title={s("configuration")}><p>{s("profile")}: {labelProfile(member)}</p><p>{s("permissions")}: {owner?s("owner"):member.permissions.join(", ")||"—"}</p><p>{s("modules")}: {enabled.map(navLabel).join(", ")}</p></Card>
                </div>}
                {page==="products"&&allowed.includes(page)&&<Products {...props}/>}
                {page==="stock"&&allowed.includes(page)&&<Stock {...props}/>}
                {page==="sales"&&allowed.includes(page)&&<div className="space-y-3"><SellerCalculatorTools products={data.products.filter(p=>!p.archived)} settings={settings}/><NewSale {...props} sellerMode simulation key={epoch} onBack={()=>setEpoch(n=>n+1)} onSaved={()=>setEpoch(n=>n+1)}/></div>}
                {page==="settings"&&owner&&<Card title={s("configuration")}><dl className="space-y-2">{["currency","salePolicy","salePageSize","allowNegativeStock","allowAnonymousCardPayments","cashRegisterRequired","appearanceThemeId","appearanceDefaultMode","enabledModules"].map(k=><div key={k}><dt className="font-semibold text-sm">{k}</dt><dd className="text-sm break-words">{JSON.stringify(settings[k]??null)}</dd></div>)}</dl></Card>}
              </div>}
            </div>
          </main>
        </div>
      </div>
    </PanelBackContext.Provider>
  </dialog>,document.body);
}
