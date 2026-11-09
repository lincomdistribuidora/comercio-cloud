import { useMemo, useState } from "react";
import { Button, Field, Card, Table, Cell, Empty } from "../components/ui";
import { form } from "./shared";

/** Carteira imobiliária com cadastro de imóveis para venda, locação ou ambas as modalidades. */
export function PropertyManagement({ data, member, run, busy, user }) {
  const rows = data.properties || [];
  const isOwner = member.role === "owner";
  const [editing, setEditing] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [newsItems, setNewsItems] = useState(() => data.settings?.publicSite?.news || []);
  const visible = useMemo(() => rows
    .filter((item) => showArchived ? item.archived === true : item.archived !== true)
    .filter((item) => isOwner || item.brokerUid === user?.uid), [rows, showArchived, isOwner, user?.uid]);

  async function submit(event) {
    event.preventDefault();
    const values = form(event);
    const payload = {
      ...values,
      id: editing?.id || "",
      salePrice: Math.round(Number(values.salePrice || 0) * 100),
      rentPrice: Math.round(Number(values.rentPrice || 0) * 100),
      condominium: Math.round(Number(values.condominium || 0) * 100),
      propertyTax: Math.round(Number(values.propertyTax || 0) * 100),
      area: Number(values.area || 0),
      bedrooms: Number(values.bedrooms || 0),
      bathrooms: Number(values.bathrooms || 0),
      parkingSpaces: Number(values.parkingSpaces || 0),
      brokerUid: isOwner ? (values.brokerUid || user?.uid || "") : user?.uid || "",
      published: values.published === "on",
    };
    if (await run("property", payload)) setEditing(null);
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const money = (cents) => new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: data.settings?.currency || "BRL",
  }).format((Number(cents) || 0) / 100);

  return (
    <div className="space-y-6">
      <Card title={editing ? "Editar imóvel" : "Cadastrar imóvel"}>
        <form key={editing?.id || "new-property"} onSubmit={submit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Título do anúncio"><input name="title" defaultValue={editing?.title || ""} placeholder="Ex.: Apartamento com 3 quartos" required maxLength={120} /></Field>
          <Field label="Código interno"><input name="code" defaultValue={editing?.code || ""} placeholder="Ex.: IMV-001" maxLength={30} /></Field>
          <Field label="Tipo de imóvel">
            <select name="propertyType" defaultValue={editing?.propertyType || "apartment"}>
              <option value="house">Casa</option><option value="apartment">Apartamento</option><option value="land">Terreno</option><option value="lot">Lote</option><option value="commercial">Comercial</option><option value="rural">Rural / sítio / fazenda</option><option value="other">Outro</option>
            </select>
          </Field>
          <Field label="Finalidade">
            <select name="purpose" defaultValue={editing?.purpose || "sale"}>
              <option value="sale">Venda</option><option value="rent">Locação</option><option value="both">Venda e locação</option>
            </select>
          </Field>
          <Field label="Situação">
            <select name="status" defaultValue={editing?.status || "available"}>
              <option value="available">Disponível</option><option value="reserved">Reservado</option><option value="negotiating">Em negociação</option><option value="sold">Vendido</option><option value="rented">Alugado</option>
            </select>
          </Field>
          {isOwner && <Field label="Corretor responsável">
            <select name="brokerUid" defaultValue={editing?.brokerUid || user?.uid || ""}>
              <option value={user?.uid || ""}>Proprietário / responsável</option>
              {(data.employees || []).filter((employee) => employee.active && employee.role === "broker").map((employee) => <option key={employee.uid} value={employee.uid}>{employee.name}</option>)}
            </select>
          </Field>}
          <Field label="Preço de venda (R$)"><input name="salePrice" type="number" min="0" step="0.01" defaultValue={editing ? (editing.salePrice || 0) / 100 : ""} /></Field>
          <Field label="Aluguel mensal (R$)"><input name="rentPrice" type="number" min="0" step="0.01" defaultValue={editing ? (editing.rentPrice || 0) / 100 : ""} /></Field>
          <Field label="Condomínio mensal (R$)"><input name="condominium" type="number" min="0" step="0.01" defaultValue={editing ? (editing.condominium || 0) / 100 : ""} /></Field>
          <Field label="IPTU (R$)"><input name="propertyTax" type="number" min="0" step="0.01" defaultValue={editing ? (editing.propertyTax || 0) / 100 : ""} /></Field>
          <Field label="Área (m²)"><input name="area" type="number" min="0" step="0.01" defaultValue={editing?.area || ""} /></Field>
          <Field label="Quartos"><input name="bedrooms" type="number" min="0" max="100" step="1" defaultValue={editing?.bedrooms || 0} /></Field>
          <Field label="Banheiros"><input name="bathrooms" type="number" min="0" max="100" step="1" defaultValue={editing?.bathrooms || 0} /></Field>
          <Field label="Vagas de garagem"><input name="parkingSpaces" type="number" min="0" max="100" step="1" defaultValue={editing?.parkingSpaces || 0} /></Field>
          <Field label="Logradouro"><input name="street" defaultValue={editing?.street || ""} maxLength={120} /></Field>
          <Field label="Número / complemento"><input name="number" defaultValue={editing?.number || ""} maxLength={80} /></Field>
          <Field label="Bairro"><input name="neighborhood" defaultValue={editing?.neighborhood || ""} maxLength={80} /></Field>
          <Field label="Cidade"><input name="city" defaultValue={editing?.city || ""} maxLength={80} required /></Field>
          <Field label="UF"><input name="state" defaultValue={editing?.state || ""} maxLength={2} /></Field>
          <div className="sm:col-span-2 lg:col-span-3">
            <Field label="Descrição e características"><textarea name="description" rows="4" defaultValue={editing?.description || ""} maxLength={3000} placeholder="Descreva diferenciais, documentação, localização e condições do imóvel." /></Field>
          <label className="flex items-center gap-2 text-sm sm:col-span-2 lg:col-span-3"><input className="w-auto" type="checkbox" name="published" defaultChecked={editing?.published === true} />Publicar este imóvel no site da imobiliária quando estiver disponível</label>
          </div>
          <div className="flex flex-wrap items-end gap-3 sm:col-span-2 lg:col-span-3">
            <Button disabled={busy}>{busy ? "Salvando..." : editing ? "Salvar alterações" : "Cadastrar imóvel"}</Button>
            {editing && <Button type="button" secondary onClick={() => setEditing(null)}>Cancelar edição</Button>}
          </div>
        </form>
      </Card>
      <Card title="Notícias do site">
        <p className="mb-4 text-sm text-slate-500">O proprietário e os corretores podem publicar notícias, comunicados e novidades diretamente no site da imobiliária.</p>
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
        <label className="mb-4 flex items-center gap-2 text-sm"><input className="w-auto" type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} />Mostrar imóveis arquivados</label>
        {visible.length === 0 ? <Empty /> : <Table headers={["Imóvel", "Finalidade", "Valores", "Localização", "Situação", "Ações"]}>
          {visible.map((item) => <tr key={item.id}>
            <Cell><b>{item.title}</b><p className="text-xs text-slate-500">{item.code || item.propertyType}</p><p className="text-xs text-slate-500">{item.area ? item.area + " m²" : ""}{item.bedrooms ? " · " + item.bedrooms + " quartos" : ""}</p></Cell>
            <Cell>{item.purpose === "both" ? "Venda e locação" : item.purpose === "rent" ? "Locação" : "Venda"}</Cell>
            <Cell><p>{item.salePrice ? "Venda: " + money(item.salePrice) : ""}</p><p>{item.rentPrice ? "Aluguel: " + money(item.rentPrice) : ""}</p></Cell>
            <Cell>{[item.neighborhood, item.city, item.state].filter(Boolean).join(" · ")}</Cell>
            <Cell>{item.archived ? "Arquivado" : ({ available: "Disponível", reserved: "Reservado", negotiating: "Em negociação", sold: "Vendido", rented: "Alugado" }[item.status] || item.status)}<p className="text-xs text-slate-500">{item.published ? "Publicado no site" : "Não publicado"}</p></Cell>
            <Cell><div className="flex flex-wrap gap-2"><Button type="button" secondary onClick={() => startEdit(item)}>Editar</Button><Button type="button" secondary onClick={() => run("property", { id: item.id, archived: !item.archived })}>{item.archived ? "Reativar" : "Arquivar"}</Button></div></Cell>
          </tr>)}
        </Table>}
      </Card>
    </div>
  );
}
