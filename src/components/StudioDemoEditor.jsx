import { useState } from "react";
import { ChevronDown, ChevronUp, Play, Plus, Trash2 } from "lucide-react";
import { Button, Card, Field } from "./ui";
import { DEMO_ACTIONS, DEMO_PAYMENTS, DEMO_TEMPLATES, MAX_DEMO_SECONDS, MAX_DEMO_STEPS, MIN_DEMO_STEP_SECONDS, makeDemoStep, makeStudioDemo, normalizeStudioDemo, studioDemoCues, studioDemoDuration, studioDemoSegments } from "../domain/studioDemo";
import { normalizeStudioTimeline } from "../domain/studioTimeline";

const control="w-full rounded-lg border border-slate-300 bg-surface px-2 py-2 text-sm dark:border-slate-600";
const iconButton="grid size-9 shrink-0 place-items-center rounded-lg border border-slate-300 hover:bg-mist focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-40 dark:border-slate-700";

export default function StudioDemoEditor({scene,busy,onChange,onSeek,onMessage}) {
  const demo=scene.demo;
  const [newAction,setNewAction]=useState("openList");
  const [template,setTemplate]=useState(demo.template);
  const duration=studioDemoDuration(demo);
  const available=Math.max(0,MAX_DEMO_SECONDS-duration);
  const update=change=>onChange({demo:normalizeStudioDemo({...demo,...change})});
  const updateStep=(id,change)=>update({steps:demo.steps.map(item=>item.id===id?{...item,...change}:item)});
  function applyTemplate(){
    if(!globalThis.confirm("Substituir as ações desta demonstração pelo modelo escolhido? Seus dados fictícios, mídias, narração e legendas serão mantidos."))return;
    const next=makeStudioDemo(template);
    update({template:next.template,steps:next.steps});
  }
  function move(i,offset){
    const steps=[...demo.steps],target=i+offset;
    if(target<0||target>=steps.length)return;
    [steps[i],steps[target]]=[steps[target],steps[i]];update({steps});
  }
  function append(){
    if(demo.steps.length>=MAX_DEMO_STEPS||available<MIN_DEMO_STEP_SECONDS)return;
    const step=makeDemoStep(newAction);
    update({steps:[...demo.steps,{...step,seconds:Math.min(step.seconds,available)}]});
  }
  function copyCues(){
    const cues=studioDemoCues(demo);
    if(!cues.length)return;
    if(scene.timeline?.cues.length&&!globalThis.confirm("Substituir as legendas sincronizadas atuais pelos textos e horários das ações?"))return;
    onChange({timeline:normalizeStudioTimeline({...scene.timeline,cues})});
    onMessage("Legendas copiadas para a linha do tempo. Revise os textos e escolha a fonte de narração se desejar.");
  }
  return <Card title="Demonstração gerada · ações na tela" defaultOpen={true}>
    <p className="mb-3 text-xs text-slate-500">Interface ilustrativa do Órbita, animada no próprio vídeo. Não executa operações na aplicação nem consulta dados reais. Você pode escolher as ações e os intervalos, sem gravar a tela.</p>
    <fieldset disabled={!!busy} className="min-w-0 space-y-4">
      <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <Field label="Modelo de demonstração"><select className={control} value={template} onChange={event=>setTemplate(event.target.value)}>{Object.entries(DEMO_TEMPLATES).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></Field>
        <Button secondary onClick={applyTemplate}>Aplicar modelo de ações</Button>
      </div>
      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <h3 className="mb-3 font-semibold">Dados fictícios usados na demonstração</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Nome do produto fictício"><input className={control} maxLength={60} value={demo.productName} onChange={event=>update({productName:event.target.value})}/></Field>
          <Field label="Categoria fictícia"><input className={control} maxLength={40} value={demo.category} onChange={event=>update({category:event.target.value})}/></Field>
          <Field label="Apresentação fictícia"><input className={control} maxLength={32} value={demo.presentation} onChange={event=>update({presentation:event.target.value})}/></Field>
          <Field label="Unidade-base fictícia"><input className={control} maxLength={12} value={demo.unit} onChange={event=>update({unit:event.target.value})}/></Field>
          <Field label="Unidades por embalagem"><input className={control} type="number" min="1" max="999" value={demo.packSize} onChange={event=>update({packSize:event.target.value})}/></Field>
          <Field label="Estoque fictício"><input className={control} type="number" min="1" max="9999" value={demo.stock} onChange={event=>update({stock:event.target.value})}/></Field>
          {[["priceCents","Preço de venda (R$)"],["editedPriceCents","Novo preço após edição (R$)"],["costCents","Custo de compra (R$)"]].map(([key,label])=><Field key={key} label={label}><input className={control} type="number" min={key==="costCents"?"0":".01"} max="9999.99" step=".01" value={demo[key]/100} onChange={event=>update({[key]:Math.round(Number(event.target.value)*100)})}/></Field>)}
          <Field label="Quantidade na venda fictícia"><input className={control} type="number" min="1" max={demo.stock} value={demo.quantity} onChange={event=>update({quantity:event.target.value})}/></Field>
          <Field label="Preço usado na venda"><select className={control} value={demo.salePrice} onChange={event=>update({salePrice:event.target.value})}><option value="auto">Original (ou atualizado nesta sequência)</option><option value="edited">Novo preço após edição</option></select></Field>
          <Field label="Forma de recebimento fictícia"><select className={control} value={demo.payment} onChange={event=>update({payment:event.target.value})}>{DEMO_PAYMENTS.map(item=><option key={item}>{item}</option>)}</select></Field>
          <Field label="Tema da interface gerada"><select className={control} value={demo.theme} onChange={event=>update({theme:event.target.value})}><option value="dark">Escuro</option><option value="light">Claro</option></select></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={demo.cursor} onChange={event=>update({cursor:event.target.checked})}/> Exibir cursor e animação de clique</label>
        </div>
      </div>
      {demo.steps.some(step=>["customClosed","openCustom","closeCustom"].includes(step.action))&&<div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <h3 className="font-semibold">Página e card personalizados</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome da página simulada"><input className={control} maxLength={65} value={demo.pageTitle} onChange={event=>update({pageTitle:event.target.value})}/></Field>
          <Field label="Título do card simulado"><input className={control} maxLength={65} value={demo.cardTitle} onChange={event=>update({cardTitle:event.target.value})}/></Field>
        </div>
        <Field label="Conteúdo do card (até 6 linhas)"><textarea className={control} rows={4} maxLength={360} value={demo.cardContent} onChange={event=>update({cardContent:event.target.value})}/></Field>
      </div>}
      <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <div className="flex flex-wrap justify-between gap-2">
          <h3 className="font-semibold">Sequência de ações</h3>
          <span className="text-xs text-slate-500">{demo.steps.length}/{MAX_DEMO_STEPS} ações · {duration}s / {MAX_DEMO_SECONDS}s</span>
        </div>
        <p className="text-xs text-slate-500">Organize as ações e defina quanto tempo cada tela permanece em exibição. Cada ação tem um estado de tela próprio para permitir reorganização e prévia em qualquer ponto.</p>
        {studioDemoSegments(demo).map((step,index)=><div key={step.id} className="grid min-w-0 gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-sm tabular-nums">{index+1}. {step.start}s – {step.end}s</strong>
            <div className="flex gap-1">
              <button type="button" title="Ver quadro da ação" aria-label={"Ver quadro da ação "+(index+1)} className={iconButton} onClick={()=>onSeek(step.start+step.seconds*.85)}><Play size={15}/></button>
              <button type="button" aria-label={"Subir ação "+(index+1)} title="Subir ação" className={iconButton} disabled={index===0} onClick={()=>move(index,-1)}><ChevronUp size={15}/></button>
              <button type="button" aria-label={"Descer ação "+(index+1)} title="Descer ação" className={iconButton} disabled={index===demo.steps.length-1} onClick={()=>move(index,1)}><ChevronDown size={15}/></button>
              <button type="button" aria-label={"Excluir ação "+(index+1)} title="Excluir ação" className={iconButton+" text-red-600"} disabled={demo.steps.length<=1} onClick={()=>update({steps:demo.steps.filter(item=>item.id!==step.id)})}><Trash2 size={15}/></button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_105px]">
            <Field label={"Ação "+(index+1)}><select className={control} value={step.action} onChange={event=>{const action=event.target.value;updateStep(step.id,{action,text:step.text===DEMO_ACTIONS[step.action].text?DEMO_ACTIONS[action].text:step.text});}}>{Object.entries(DEMO_ACTIONS).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></Field>
            <Field label={"Duração "+(index+1)+" (s)"}><input className={control} type="number" min={MIN_DEMO_STEP_SECONDS} max={Math.round((step.seconds+available)*10)/10} step=".1" value={step.seconds} onChange={event=>updateStep(step.id,{seconds:Math.min(step.seconds+available,Number(event.target.value))})}/></Field>
          </div>
          <Field label={"Texto sugerido da ação "+(index+1)}><textarea className={control} rows={2} value={step.text} maxLength={250} onChange={event=>updateStep(step.id,{text:event.target.value})}/></Field>
        </div>)}
        <div className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Field label="Nova ação"><select className={control} value={newAction} onChange={event=>setNewAction(event.target.value)}>{Object.entries(DEMO_ACTIONS).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></Field>
          <Button secondary disabled={demo.steps.length>=MAX_DEMO_STEPS||available<MIN_DEMO_STEP_SECONDS} onClick={append}><Plus size={16} className="inline"/> Adicionar ação</Button>
        </div>
        <div>
          <Button secondary disabled={!demo.steps.some(step=>step.text.trim())} onClick={copyCues}>Copiar textos e horários para as legendas</Button>
          <p className="mt-1 text-xs text-slate-500">Depois, use a opção de voz por legendas na linha do tempo para o Órbit ou proprietário narrar. Se alterar as ações, copie novamente quando desejar sincronizar os novos horários.</p>
        </div>
      </div>
    </fieldset>
  </Card>;
}
