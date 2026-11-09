import { useMemo, useState } from "react";
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CarFront,
  MapPin,
  Newspaper,
  Pencil,
  Plus,
  Search,
} from "lucide-react";
import { Button, Field, Card, Empty } from "../components/ui";
import { form } from "./shared";

/** Gestão imobiliária organizada por tarefa: carteira, cadastro e conteúdo do site. */
export function PropertyManagement({ data, member, run, busy, user }) {
  const rows = data.properties || [];
  const isOwner = member.role === "owner";
  const [view, setView] = useState("list");
  const [editing, setEditing] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [newsItems, setNewsItems] = useState(() => data.settings?.publicSite?.news || []);
  const scopedRows = useMemo(
    () => rows.filter((item) => isOwner || item.brokerUid === user?.uid),
    [rows, isOwner, user?.uid],
  );
  const activeRows = scopedRows.filter((item) => item.archived !== true);
  const archivedRows = scopedRows.filter((item) => item.archived === true);
  const isArchivedView = view === "archived";
  const sourceRows = isArchivedView ? archivedRows : activeRows;
  const visible = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return sourceRows.filter((item) => {
      const matchesQuery = !term || [
        item.title, item.code, item.city, item.state, item.neighborhood,
        item.street, item.propertyType,
      ].some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(term));
      const matchesStatus = statusFilter === "all" || item.status === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [sourceRows, query, statusFilter]);

  const money = (cents) => new Intl.NumberFormat("pt-BR", {
    style: "currency", currency: data.settings?.currency || "BRL",
  }).format((Number(cents) || 0) / 100);
  const statusLabels = {
    available: "Disponível",
    reserved: "Reservado",
    negotiating: "Em negociação",
    sold: "Vendido",
    rented: "Alugado",
  };
  const typeLabels = {
    house: "Casa", apartment: "Apartamento", land: "Terreno", lot: "Lote",
    commercial: "Comercial", rural: "Rural / sítio / fazenda", other: "Outro",
  };
  const purposeLabels = {
    sale: "Venda", rent: "Locação", both: "Venda e locação",
  };

  function openNew() {
    setEditing(null);
    setView("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startEdit(item) {
    setEditing(item);
    setView("form");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeForm() {
    setEditing(null);
    setView("list");
  }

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
    if (await run("property", payload)) closeForm();
  }

  async function toggleArchived(item, archived) {
    if (await run("property", { id: item.id, archived })) {
      setQuery("");
      setStatusFilter("all");
    }
  }

  async function saveNews(event) {
    event.preventDefault();
    if (await run("propertyNews", { news: newsItems })) setView("list");
  }

  function updateNews(index, field, value) {
    setNewsItems((items) => items.map((item, i) => i === index ? { ...item, [field]: value } : item));
  }

  function tabButton(key, label, count, Icon) {
    const selected = view === key || (key === "list" && view === "archived");
    return (
      <button
        type="button"
        onClick={() => { setView(key); setEditing(null); setQuery(""); setStatusFilter("all"); }}
        aria-current={selected ? "page" : undefined}
        className={`flex min-w-0 items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold transition ${selected ? "bg-emerald-700 text-white shadow-sm" : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"}`}
      >
        <Icon size={17} />
        <span>{label}</span>
        {typeof count === "number" && <span className={`rounded-full px-2 py-0.5 text-xs ${selected ? "bg-white/20" : "bg-white dark:bg-slate-700"}`}>{count}</span>}
      </button>
    );
  }

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Imóveis</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
            Organize suas captações, acompanhe a carteira e mantenha os anúncios atualizados.
          </p>
        </div>
        {view === "list" || view === "archived" ? (
          <Button type="button" onClick={openNew}><span className="inline-flex items-center gap-2"><Plus size={17} /> Nova captação</span></Button>
        ) : (
          <Button type="button" secondary onClick={closeForm}><span className="inline-flex items-center gap-2"><ArrowLeft size={17} /> Voltar à carteira</span></Button>
        )}
      </header>

      <nav aria-label="Seções de imóveis" className="grid grid-cols-3 gap-2">
        {tabButton("list", "Carteira", activeRows.length, Building2)}
        {tabButton("archived", "Arquivados", archivedRows.length, Archive)}
        {tabButton("news", "Conteúdo do site", undefined, Newspaper)}
      </nav>

      {(view === "list" || view === "archived") && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-surface p-4 dark:border-slate-700">
              <p className="text-sm text-slate-500">Na carteira</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{activeRows.length}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-surface p-4 dark:border-slate-700">
              <p className="text-sm text-slate-500">Disponíveis</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{activeRows.filter((item) => item.status === "available").length}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-surface p-4 dark:border-slate-700">
              <p className="text-sm text-slate-500">Arquivados</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{archivedRows.length}</p>
            </div>
          </div>

          <Card title={isArchivedView ? "Captações arquivadas" : "Sua carteira"}>
            <div className="mb-5 space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-300">
                {isArchivedView
                  ? "Os imóveis arquivados continuam guardados aqui. Use Restaurar para devolvê-los à carteira."
                  : "Encontre rapidamente uma captação por título, código ou localização."}
              </p>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
                <label className="relative block">
                  <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    aria-label="Buscar imóveis"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Buscar por imóvel, código, bairro ou cidade"
                    className="w-full rounded-xl border border-slate-200 bg-transparent py-3 pl-10 pr-3 text-sm dark:border-slate-700"
                  />
                </label>
                <select
                  aria-label="Filtrar por situação"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                  className="rounded-xl border border-slate-200 bg-transparent px-3 py-3 text-sm dark:border-slate-700"
                >
                  <option value="all">Todas as situações</option>
                  {Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </div>
            </div>

            {visible.length === 0 ? (
              <div className="rounded-xl bg-slate-50 px-4 py-10 text-center dark:bg-slate-800/50">
                <p className="font-semibold">{sourceRows.length ? "Nenhum imóvel encontrado" : isArchivedView ? "Nenhuma captação arquivada" : "Sua carteira está vazia"}</p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-300">
                  {sourceRows.length ? "Tente outro termo ou ajuste o filtro de situação." : isArchivedView ? "Quando você arquivar uma captação, ela ficará disponível nesta seção para ser restaurada." : "Comece registrando uma nova captação."}
                </p>
                {!isArchivedView && sourceRows.length === 0 && <Button type="button" onClick={openNew}><span className="inline-flex items-center gap-2"><Plus size={16} /> Nova captação</span></Button>}
              </div>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {visible.map((item) => (
                  <article key={item.id} className="min-w-0 rounded-2xl border border-slate-200 p-4 dark:border-slate-700">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="break-words font-semibold">{item.title || "Imóvel sem título"}</h3>
                        <p className="mt-1 text-xs text-slate-500">{item.code ? `Código ${item.code} · ` : ""}{typeLabels[item.propertyType] || "Imóvel"}</p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${isArchivedView ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-200" : item.status === "available" ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200" : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-200"}`}>
                        {isArchivedView ? "Arquivado" : statusLabels[item.status] || item.status}
                      </span>
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-300">
                      <MapPin size={15} className="shrink-0" />
                      <span className="truncate">{[item.neighborhood, item.city, item.state].filter(Boolean).join(" · ") || "Localização não informada"}</span>
                    </p>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-300">
                      {item.area > 0 && <span>{item.area} m²</span>}
                      {item.bedrooms > 0 && <span className="inline-flex items-center gap-1"><BedDouble size={14} /> {item.bedrooms} quartos</span>}
                      {item.bathrooms > 0 && <span className="inline-flex items-center gap-1"><Bath size={14} /> {item.bathrooms} banheiros</span>}
                      {item.parkingSpaces > 0 && <span className="inline-flex items-center gap-1"><CarFront size={14} /> {item.parkingSpaces} vagas</span>}
                    </div>
                    <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-700">
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold">{item.purpose === "rent" ? (item.rentPrice ? money(item.rentPrice) + "/mês" : "Valor sob consulta") : item.salePrice ? money(item.salePrice) : "Valor sob consulta"}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{purposeLabels[item.purpose] || "Finalidade não informada"}{item.purpose === "both" && item.rentPrice ? " · Aluguel " + money(item.rentPrice) + "/mês" : ""}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {isArchivedView ? (
                          <Button type="button" onClick={() => toggleArchived(item, false)} disabled={busy}>
                            <span className="inline-flex items-center gap-2"><ArchiveRestore size={16} /> Restaurar</span>
                          </Button>
                        ) : (
                          <>
                            <Button type="button" secondary onClick={() => startEdit(item)}><span className="inline-flex items-center gap-2"><Pencil size={15} /> Editar</span></Button>
                            <Button type="button" secondary onClick={() => toggleArchived(item, true)} disabled={busy}><span className="inline-flex items-center gap-2"><Archive size={15} /> Arquivar</span></Button>
                          </>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {view === "form" && (
        <Card title={editing ? "Editar captação" : "Nova captação"}>
          <p className="mb-5 text-sm text-slate-500 dark:text-slate-300">
            Preencha os dados principais do imóvel. Você poderá atualizar as informações depois.
          </p>
          <form key={editing?.id || "new-property"} onSubmit={submit} className="space-y-6">
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Identificação</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Título do anúncio"><input name="title" defaultValue={editing?.title || ""} placeholder="Ex.: Apartamento com 3 quartos" required maxLength={120} /></Field>
                <Field label="Código interno"><input name="code" defaultValue={editing?.code || ""} placeholder="Ex.: IMV-001" maxLength={30} /></Field>
                <Field label="Tipo de imóvel"><select name="propertyType" defaultValue={editing?.propertyType || "apartment"}><option value="house">Casa</option><option value="apartment">Apartamento</option><option value="land">Terreno</option><option value="lot">Lote</option><option value="commercial">Comercial</option><option value="rural">Rural / sítio / fazenda</option><option value="other">Outro</option></select></Field>
                <Field label="Finalidade"><select name="purpose" defaultValue={editing?.purpose || "sale"}><option value="sale">Venda</option><option value="rent">Locação</option><option value="both">Venda e locação</option></select></Field>
                <Field label="Situação"><select name="status" defaultValue={editing?.status || "available"}><option value="available">Disponível</option><option value="reserved">Reservado</option><option value="negotiating">Em negociação</option><option value="sold">Vendido</option><option value="rented">Alugado</option></select></Field>
                {isOwner && <Field label="Corretor responsável"><select name="brokerUid" defaultValue={editing?.brokerUid || user?.uid || ""}><option value={user?.uid || ""}>Proprietário / responsável</option>{(data.employees || []).filter((employee) => employee.active && employee.role === "broker").map((employee) => <option key={employee.uid} value={employee.uid}>{employee.name}</option>)}</select></Field>}
              </div>
            </section>
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Valores e características</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Preço de venda (R$)"><input name="salePrice" type="number" min="0" step="0.01" defaultValue={editing ? (editing.salePrice || 0) / 100 : ""} /></Field>
                <Field label="Aluguel mensal (R$)"><input name="rentPrice" type="number" min="0" step="0.01" defaultValue={editing ? (editing.rentPrice || 0) / 100 : ""} /></Field>
                <Field label="Condomínio mensal (R$)"><input name="condominium" type="number" min="0" step="0.01" defaultValue={editing ? (editing.condominium || 0) / 100 : ""} /></Field>
                <Field label="IPTU (R$)"><input name="propertyTax" type="number" min="0" step="0.01" defaultValue={editing ? (editing.propertyTax || 0) / 100 : ""} /></Field>
                <Field label="Área (m²)"><input name="area" type="number" min="0" step="0.01" defaultValue={editing?.area || ""} /></Field>
                <Field label="Quartos"><input name="bedrooms" type="number" min="0" max="100" step="1" defaultValue={editing?.bedrooms || 0} /></Field>
                <Field label="Banheiros"><input name="bathrooms" type="number" min="0" max="100" step="1" defaultValue={editing?.bathrooms || 0} /></Field>
                <Field label="Vagas de garagem"><input name="parkingSpaces" type="number" min="0" max="100" step="1" defaultValue={editing?.parkingSpaces || 0} /></Field>
              </div>
            </section>
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Localização</h3>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Logradouro"><input name="street" defaultValue={editing?.street || ""} maxLength={120} /></Field>
                <Field label="Número / complemento"><input name="number" defaultValue={editing?.number || ""} maxLength={80} /></Field>
                <Field label="Bairro"><input name="neighborhood" defaultValue={editing?.neighborhood || ""} maxLength={80} /></Field>
                <Field label="Cidade"><input name="city" defaultValue={editing?.city || ""} maxLength={80} required /></Field>
                <Field label="UF"><input name="state" defaultValue={editing?.state || ""} maxLength={2} /></Field>
              </div>
            </section>
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Descrição e publicação</h3>
              <Field label="Descrição e características"><textarea name="description" rows="4" defaultValue={editing?.description || ""} maxLength={3000} placeholder="Descreva diferenciais, documentação, localização e condições do imóvel." /></Field>
              <label className="flex items-center gap-2 text-sm"><input className="w-auto" type="checkbox" name="published" defaultChecked={editing?.published === true} /> Publicar no site da imobiliária quando estiver disponível</label>
            </section>
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4 dark:border-slate-700">
              <Button disabled={busy}>{busy ? "Salvando..." : editing ? "Salvar alterações" : "Salvar captação"}</Button>
              <Button type="button" secondary onClick={closeForm}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {view === "news" && (
        <Card title="Conteúdo do site">
          <p className="mb-4 text-sm text-slate-500 dark:text-slate-300">Gerencie notícias e comunicados que podem aparecer no site da imobiliária. Essa área fica separada da rotina de captação.</p>
          <form onSubmit={saveNews} className="space-y-4">
            {newsItems.length === 0 && <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500 dark:bg-slate-800/50">Nenhuma notícia cadastrada.</p>}
            {newsItems.map((item, index) => (
              <fieldset key={index} className="grid gap-3 rounded-xl border border-slate-200 p-4 dark:border-slate-700 sm:grid-cols-2">
                <legend className="px-2 text-sm font-medium">Notícia {index + 1}</legend>
                <Field label="Data"><input type="date" value={item.date || ""} onChange={(event) => updateNews(index, "date", event.target.value)} required /></Field>
                <Field label="Título"><input value={item.title || ""} maxLength={120} onChange={(event) => updateNews(index, "title", event.target.value)} required /></Field>
                <Field label="Imagem HTTPS (opcional)"><input type="url" value={item.image || ""} onChange={(event) => updateNews(index, "image", event.target.value)} placeholder="https://..." /></Field>
                <Field label="Conteúdo"><textarea rows="4" value={item.body || ""} maxLength={3000} onChange={(event) => updateNews(index, "body", event.target.value)} required /></Field>
                <label className="flex items-center gap-2 text-sm"><input className="w-auto" type="checkbox" checked={item.enabled === true} onChange={(event) => updateNews(index, "enabled", event.target.checked)} /> Publicar no site</label>
                <button type="button" className="text-left text-sm underline" onClick={() => setNewsItems((items) => items.filter((_, i) => i !== index))}>Remover notícia</button>
              </fieldset>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button type="button" secondary disabled={newsItems.length >= 30} onClick={() => setNewsItems((items) => [...items, { title: "", body: "", date: new Date().toLocaleDateString("en-CA"), image: "", enabled: false }])}>Adicionar notícia</Button>
              <Button disabled={busy}>{busy ? "Salvando..." : "Salvar conteúdo do site"}</Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
