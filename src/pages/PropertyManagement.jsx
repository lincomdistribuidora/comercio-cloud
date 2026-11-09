import { useMemo, useState } from "react";
import { Button, Field, Card, Table, Cell, Empty } from "../components/ui";
import { form } from "./shared";
import { propertyAttachmentStore } from "../infrastructure/propertyAttachmentStore";

const STEPS = ["Proprietário e identificação", "Finalidade e avaliação", "Características e localização", "Conferência"];
const ACQUISITION_STAGES = [
  ["new", "Nova captação"],
  ["contacted", "Proprietário contatado"],
  ["visit_scheduled", "Visita agendada"],
  ["under_evaluation", "Em avaliação"],
  ["documentation", "Documentação em análise"],
  ["authorized", "Autorizado para divulgação"],
  ["published", "Captado e publicado"],
  ["closed", "Captação encerrada"],
];
const FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];

/** Jornada guiada de captação, avaliação, documentação e gestão da carteira imobiliária. */
export function PropertyManagement({ data, member, run, busy, user, tenantId }) {
  const rows = data.properties || [];
  const isOwner = member.role === "owner";
  const [editing, setEditing] = useState(null);
  const [step, setStep] = useState(0);
  const [purpose, setPurpose] = useState("sale");
  const [showArchived, setShowArchived] = useState(false);
  const [search, setSearch] = useState("");
  const [newsItems, setNewsItems] = useState(() => data.settings?.publicSite?.news || []);
  const [uploading, setUploading] = useState(false);
  const [fileError, setFileError] = useState("");
  const visible = useMemo(() => rows
    .filter((item) => showArchived ? item.archived === true : item.archived !== true)
    .filter((item) => isOwner || item.brokerUid === user?.uid)
    .filter((item) => [item.title, item.code, item.neighborhood, item.city, item.ownerName].join(" ").toLocaleLowerCase().includes(search.toLocaleLowerCase())),
  [rows, showArchived, isOwner, user?.uid, search]);

  async function submit(event) {
    event.preventDefault();
    const values = form(event);
    if (!values.title?.trim() || !values.city?.trim()) {
      setStep(0);
      return;
    }
    if (purpose === "sale" && !values.salePrice) {
      setStep(1);
      return;
    }
    if ((purpose === "rent" || purpose === "both") && !values.rentPrice) {
      setStep(1);
      return;
    }
    if (purpose === "both" && !values.salePrice) {
      setStep(1);
      return;
    }
    if (values.published === "on" && !["authorized", "published"].includes(values.acquisitionStage)) {
      setStep(1);
      return;
    }
    const payload = {
      ...values,
      id: editing?.id || "",
      purpose,
      salePrice: purpose === "rent" ? 0 : Math.round(Number(values.salePrice || 0) * 100),
      rentPrice: purpose === "sale" ? 0 : Math.round(Number(values.rentPrice || 0) * 100),
      condominium: purpose === "sale" ? 0 : Math.round(Number(values.condominium || 0) * 100),
      propertyTax: Math.round(Number(values.propertyTax || 0) * 100),
      marketValue: Math.round(Number(values.marketValue || 0) * 100),
      ownerAskingPrice: Math.round(Number(values.ownerAskingPrice || 0) * 100),
      area: Number(values.area || 0),
      bedrooms: Number(values.bedrooms || 0),
      bathrooms: Number(values.bathrooms || 0),
      parkingSpaces: Number(values.parkingSpaces || 0),
      brokerUid: isOwner ? (values.brokerUid || user?.uid || "") : user?.uid || "",
      published: values.published === "on",
    };
    if (await run("property", payload)) {
      setEditing(null);
      setPurpose("sale");
      setStep(0);
    }
  }

  async function saveNews(event) {
    event.preventDefault();
    await run("propertyNews", { news: newsItems });
  }

  function updateNews(index, field, value) {
    setNewsItems((items) => items.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }

  function startEdit(item) {
    setEditing(item);
    setPurpose(item.purpose || "sale");
    setStep(0);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function uploadAttachments(event) {
    const selected = [...(event.target.files || [])];
    event.target.value = "";
    if (!editing?.id || !selected.length || uploading) return;
    if (selected.length + (editing.attachments || []).length > 30) {
      setFileError("O imóvel pode ter até 30 anexos.");
      return;
    }
    if (selected.some((file) => !FILE_TYPES.includes(file.type) || file.size < 1 || file.size > 5 * 1024 * 1024)) {
      setFileError("Use imagens PNG/JPEG/WebP, PDF ou TXT de até 5 MB cada.");
      return;
    }
    setUploading(true);
    setFileError("");
    const added = [];
    try {
      for (const file of selected) {
        const uploaded = await propertyAttachmentStore.upload(tenantId, file);
        const metadata = { id: uploaded.id, name: uploaded.name, size: uploaded.size, type: uploaded.type };
        if (!await run("propertyAttachment", { propertyId: editing.id, attachment: metadata })) {
          await propertyAttachmentStore.remove(tenantId, uploaded.id);
          throw new Error("Não foi possível vincular o arquivo ao imóvel.");
        }
        added.push({ ...metadata, date: new Date().toISOString() });
      }
      setEditing((current) => current ? { ...current, attachments: [...(current.attachments || []), ...added] } : current);
    } catch (error) {
      setFileError(error.message || "Não foi possível anexar os arquivos.");
    } finally {
      setUploading(false);
    }
  }

  async function downloadAttachment(file) {
    try {
      const blob = await propertyAttachmentStore.download(tenantId, file.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setFileError(error.message || "Arquivo não encontrado.");
    }
  }

  async function removeAttachment(file) {
    if (!confirm("Remover este arquivo do imóvel?")) return;
    if (await run("propertyAttachment", { propertyId: editing.id, removeId: file.id })) {
      await propertyAttachmentStore.remove(tenantId, file.id);
      setEditing((current) => current ? { ...current, attachments: (current.attachments || []).filter((item) => item.id !== file.id) } : current);
    }
  }

  const money = (cents) => new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: data.settings?.currency || "BRL",
  }).format((Number(cents) || 0) / 100);

  return (
    <div className="space-y-6">
      <Card title={editing ? "Captação de imóvel · Editar cadastro" : "Nova captação de imóvel"}>
        <p className="mb-5 text-sm text-slate-500">Registre o proprietário, avalie o imóvel, organize a documentação e acompanhe cada etapa antes de publicar ou negociar.</p>
        <div className="mb-6 grid grid-cols-2 gap-2 md:grid-cols-4">
          {STEPS.map((label, index) => (
            <button key={label} type="button" onClick={() => setStep(index)} className={"rounded-xl border p-3 text-left text-sm " + (step === index ? "border-brand bg-emerald-50 font-semibold text-brand dark:bg-emerald-950" : "border-slate-200 dark:border-slate-700")}>
              <span className="block text-xs text-slate-400">Etapa {index + 1}</span>{label}
            </button>
          ))}
        </div>
        <form key={editing?.id || "new-property"} onSubmit={submit} className="space-y-5">
          <section className={step === 0 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
            <Field label="Nome do proprietário"><input name="ownerName" defaultValue={editing?.ownerName || ""} maxLength={120} placeholder="Nome completo" /></Field>
            <Field label="Telefone do proprietário"><input name="ownerPhone" defaultValue={editing?.ownerPhone || ""} maxLength={50} placeholder="DDD + telefone" /></Field>
            <Field label="E-mail do proprietário"><input name="ownerEmail" type="email" defaultValue={editing?.ownerEmail || ""} maxLength={254} /></Field>
            <Field label="Título / identificação do imóvel"><input name="title" defaultValue={editing?.title || ""} placeholder="Ex.: Apartamento de 3 quartos no Centro" maxLength={120} /></Field>
            <Field label="Código interno"><input name="code" defaultValue={editing?.code || ""} placeholder="Ex.: CAP-001" maxLength={30} /></Field>
            <Field label="Tipo de imóvel">
              <select name="propertyType" defaultValue={editing?.propertyType || "apartment"}>
                <option value="house">Casa</option><option value="apartment">Apartamento</option><option value="land">Terreno</option><option value="lot">Lote</option><option value="commercial">Comercial</option><option value="rural">Rural / sítio / fazenda</option><option value="other">Outro</option>
              </select>
            </Field>
            {isOwner && <Field label="Corretor responsável">
              <select name="brokerUid" defaultValue={editing?.brokerUid || user?.uid || ""}>
                <option value={user?.uid || ""}>Proprietário / responsável</option>
                {(data.employees || []).filter((employee) => employee.active && employee.role === "broker").map((employee) => <option key={employee.uid} value={employee.uid}>{employee.name}</option>)}
              </select>
            </Field>}
          </section>

          <section className={step === 1 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
            <Field label="O que o proprietário deseja?">
              <select name="purpose" value={purpose} onChange={(event) => setPurpose(event.target.value)}>
                <option value="sale">Somente venda</option><option value="rent">Somente locação</option><option value="both">Venda e locação</option>
              </select>
            </Field>
            <div className={(purpose === "sale" || purpose === "both") ? "" : "hidden"}><Field label="Valor pretendido para venda (R$)"><input name="salePrice" type="number" min="0" step="0.01" defaultValue={editing?.salePrice ? editing.salePrice / 100 : ""} /></Field></div>
            <div className={(purpose === "rent" || purpose === "both") ? "" : "hidden"}><Field label="Aluguel mensal pretendido (R$)"><input name="rentPrice" type="number" min="0" step="0.01" defaultValue={editing?.rentPrice ? editing.rentPrice / 100 : ""} /></Field></div>
            <div className={(purpose === "rent" || purpose === "both") ? "" : "hidden"}><Field label="Condomínio mensal (R$)"><input name="condominium" type="number" min="0" step="0.01" defaultValue={editing?.condominium ? editing.condominium / 100 : ""} /></Field></div>
            <Field label="IPTU (R$)"><input name="propertyTax" type="number" min="0" step="0.01" defaultValue={editing?.propertyTax ? editing.propertyTax / 100 : ""} /></Field>
            <Field label="Avaliação de mercado (R$)"><input name="marketValue" type="number" min="0" step="0.01" defaultValue={editing?.marketValue ? editing.marketValue / 100 : ""} /></Field>
            <Field label="Valor mínimo aceito pelo proprietário (R$)"><input name="ownerAskingPrice" type="number" min="0" step="0.01" defaultValue={editing?.ownerAskingPrice ? editing.ownerAskingPrice / 100 : ""} /></Field>
            <Field label="Etapa da captação">
              <select name="acquisitionStage" defaultValue={editing?.acquisitionStage || "new"}>
                {ACQUISITION_STAGES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </Field>
            <Field label="Exclusividade válida até"><input name="exclusivityUntil" type="date" defaultValue={editing?.exclusivityUntil || ""} /></Field>
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Observações da avaliação"><textarea name="evaluationNotes" rows="3" maxLength={3000} defaultValue={editing?.evaluationNotes || ""} placeholder="Comparáveis da região, estado de conservação, pontos de atenção e justificativa do preço." /></Field></div>
          </section>

          <section className={step === 2 ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "hidden"}>
            <Field label="Área total (m²)"><input name="area" type="number" min="0" step="0.01" defaultValue={editing?.area || ""} /></Field>
            <Field label="Quartos"><input name="bedrooms" type="number" min="0" max="100" defaultValue={editing?.bedrooms || 0} /></Field>
            <Field label="Banheiros"><input name="bathrooms" type="number" min="0" max="100" defaultValue={editing?.bathrooms || 0} /></Field>
            <Field label="Vagas de garagem"><input name="parkingSpaces" type="number" min="0" max="100" defaultValue={editing?.parkingSpaces || 0} /></Field>
            <Field label="Logradouro"><input name="street" defaultValue={editing?.street || ""} maxLength={120} /></Field>
            <Field label="Número / complemento"><input name="number" defaultValue={editing?.number || ""} maxLength={80} /></Field>
            <Field label="Bairro"><input name="neighborhood" defaultValue={editing?.neighborhood || ""} maxLength={80} /></Field>
            <Field label="Cidade"><input name="city" defaultValue={editing?.city || ""} maxLength={80} /></Field>
            <Field label="UF"><input name="state" defaultValue={editing?.state || ""} maxLength={2} /></Field>
            <div className="sm:col-span-2 lg:col-span-3"><Field label="Descrição e características"><textarea name="description" rows="4" defaultValue={editing?.description || ""} maxLength={3000} placeholder="Diferenciais, conservação, infraestrutura e localização." /></Field></div>
          </section>

          <section className={step === 3 ? "space-y-4" : "hidden"}>
            <Field label="Situação comercial">
              <select name="status" defaultValue={editing?.status || "available"}>
                <option value="available">Disponível</option><option value="reserved">Reservado</option><option value="negotiating">Em negociação</option><option value="sold">Vendido</option><option value="rented">Alugado</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 text-sm"><input className="w-auto" type="checkbox" name="published" defaultChecked={editing?.published === true} />Publicar no site da imobiliária quando estiver autorizado</label>
            <p className="text-xs text-slate-500">A publicação exige a etapa “Autorizado para divulgação” ou “Captado e publicado”.</p>
            <div className="rounded-xl bg-slate-50 p-4 text-sm dark:bg-slate-900">
              <b>Conferência antes de salvar</b>
              <p className="mt-2">Confirme os dados do proprietário, a finalidade e os valores, a avaliação e a localização. Você poderá anexar fotos, matrícula, documentos e contratos depois de salvar o imóvel.</p>
            </div>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
            <div className="flex gap-2">
              {step > 0 && <Button type="button" secondary onClick={() => setStep((value) => Math.max(0, value - 1))}>Voltar etapa</Button>}
              {editing && <Button type="button" secondary onClick={() => { setEditing(null); setPurpose("sale"); setStep(0); }}>Cancelar</Button>}
            </div>
            {step < STEPS.length - 1 ? <Button type="button" onClick={() => setStep((value) => Math.min(STEPS.length - 1, value + 1))}>Próxima etapa</Button> : <Button disabled={busy}>{busy ? "Salvando..." : editing ? "Salvar captação" : "Concluir cadastro da captação"}</Button>}
          </div>
        </form>
      </Card>

      {editing?.id && (
        <Card title="Fotos, documentos e contratos do imóvel">
          <p className="mb-4 text-sm text-slate-500">Anexos privados da imobiliária. Inclua fotos, matrícula, documentos do proprietário, autorização de venda/locação, proposta e contrato. Limite de 30 arquivos, até 5 MB cada.</p>
          <Field label="Adicionar fotos ou documentos (PNG, JPEG, WebP, PDF, TXT, DOC ou DOCX)">
            <input type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.txt,.doc,.docx" onChange={uploadAttachments} disabled={uploading || busy} />
          </Field>
          {uploading && <p className="mt-3 text-sm text-slate-500">Enviando arquivos...</p>}
          {fileError && <p role="alert" className="mt-3 text-sm text-red-600">{fileError}</p>}
          {(editing.attachments || []).length > 0 ? (
            <ul className="mt-4 space-y-2">
              {(editing.attachments || []).map((file) => (
                <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                  <span className="min-w-0 break-all text-sm">{file.type.startsWith("image/") ? "Foto · " : "Documento · "}{file.name}</span>
                  <span className="flex gap-3 text-sm"><button type="button" className="underline" onClick={() => downloadAttachment(file)}>Abrir</button><button type="button" className="text-red-600 underline" onClick={() => removeAttachment(file)}>Remover</button></span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-slate-500">Nenhum arquivo anexado ainda.</p>}
        </Card>
      )}

      <Card title="Notícias do site">
        <p className="mb-4 text-sm text-slate-500">O proprietário e os corretores podem publicar notícias, comunicados e novidades no site da imobiliária.</p>
        <form onSubmit={saveNews} className="space-y-4">
          {newsItems.map((item, index) => (
            <fieldset key={index} className="grid gap-3 rounded-xl border p-4 sm:grid-cols-2">
              <legend className="px-2">Notícia {index + 1}</legend>
              <Field label="Data"><input type="date" value={item.date || ""} onChange={(event) => updateNews(index, "date", event.target.value)} required /></Field>
              <Field label="Título"><input value={item.title || ""} maxLength={120} onChange={(event) => updateNews(index, "title", event.target.value)} required /></Field>
              <Field label="Imagem HTTPS (opcional)"><input type="url" value={item.image || ""} onChange={(event) => updateNews(index, "image", event.target.value)} placeholder="https://..." /></Field>
              <Field label="Conteúdo"><textarea rows="4" value={item.body || ""} maxLength={3000} onChange={(event) => updateNews(index, "body", event.target.value)} required /></Field>
              <label className="flex items-center gap-2 text-sm"><input className="w-auto" type="checkbox" checked={item.enabled === true} onChange={(event) => updateNews(index, "enabled", event.target.checked)} />Publicar no site</label>
              <button type="button" className="text-left text-sm underline" onClick={() => setNewsItems((items) => items.filter((_, i) => i !== index))}>Remover notícia</button>
            </fieldset>
          ))}
          <div className="flex flex-wrap gap-2">
            <Button type="button" secondary disabled={newsItems.length >= 30} onClick={() => setNewsItems((items) => [...items, { title: "", body: "", date: new Date().toLocaleDateString("en-CA"), image: "", enabled: false }])}>Adicionar notícia</Button>
            <Button disabled={busy}>{busy ? "Salvando..." : "Salvar notícias"}</Button>
          </div>
        </form>
      </Card>

      <Card title="Carteira de imóveis">
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <Field label="Buscar imóvel"><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome, código, bairro, cidade ou proprietário" /></Field>
          <label className="flex items-end gap-2 pb-2 text-sm"><input className="w-auto" type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />Mostrar imóveis arquivados</label>
        </div>
        {visible.length === 0 ? <Empty /> : <Table headers={["Imóvel", "Finalidade", "Valores", "Localização", "Captação", "Ações"]}>
          {visible.map((item) => <tr key={item.id}>
            <Cell><b>{item.title}</b><p className="text-xs text-slate-500">{item.code || item.propertyType}</p><p className="text-xs text-slate-500">{item.ownerName || "Proprietário não informado"}</p></Cell>
            <Cell>{item.purpose === "both" ? "Venda e locação" : item.purpose === "rent" ? "Locação" : "Venda"}</Cell>
            <Cell><p>{item.salePrice ? "Venda: " + money(item.salePrice) : ""}</p><p>{item.rentPrice ? "Aluguel: " + money(item.rentPrice) : ""}</p></Cell>
            <Cell>{[item.neighborhood, item.city, item.state].filter(Boolean).join(" · ")}</Cell>
            <Cell>{ACQUISITION_STAGES.find(([value]) => value === item.acquisitionStage)?.[1] || "Nova captação"}<p className="text-xs text-slate-500">{item.attachments?.length || 0} anexo(s)</p></Cell>
            <Cell><div className="flex flex-wrap gap-2"><Button type="button" secondary onClick={() => startEdit(item)}>Abrir captação</Button><Button type="button" secondary onClick={() => run("property", { id: item.id, archived: !item.archived })}>{item.archived ? "Reativar" : "Arquivar"}</Button></div></Cell>
          </tr>)}
        </Table>}
      </Card>
    </div>
  );
}
