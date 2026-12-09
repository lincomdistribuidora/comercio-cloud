import { useState } from "react";
import { useClock } from "../application/useClock";
import { useTranslation } from "react-i18next";
import { Card, Field, Button, Table, Cell } from "../components/ui";
import { can } from "../domain/policy";
import { inventoryReport, reportCSV } from "../domain/inventoryReports";
import { money } from "./shared";
/** Relatório de mercadorias por unidade, com reposição e exportação dos dados filtrados. */
export function Reports({ data, member, tenantName }) {
  const now = useClock();
  const { t } = useTranslation(),
    f = (k) => t("reports." + k),
    [filter, setFilter] = useState("all"),
    [search, setSearch] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [view, setView] = useState("inventory");
  if (!can(member, "reports.view")) return <Card>{t("denied")}</Card>;
  const isRealEstate = data.settings?.sectors?.some((sector) => ["real_estate", "real_estate_agent"].includes(sector));
  if (isRealEstate) {
    const properties = (data.properties || []).filter((item) => item.archived !== true);
    const csv = reportCSV(
      ["Imóvel", "Código", "Tipo", "Finalidade", "Status", "Cidade", "Bairro", "Quartos", "Garagem", "Corretor", "Publicado", "Data de captação"],
      properties.map((item) => [item.title, item.code, item.propertyType, item.purpose, item.status, item.city, item.neighborhood, item.bedrooms, item.parkingSpaces, (data.employees || []).find((employee) => employee.uid === item.brokerUid)?.name || "Proprietário", item.published ? "Sim" : "Não", item.createdAt || ""]),
    );
    const downloadCapture = () => {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "orbita-captacao-imoveis.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{tenantName} · Captação de imóveis</h2><Button onClick={downloadCapture}>Exportar captação CSV</Button></div>
        <div className="grid gap-3 sm:grid-cols-4">
          <Card><p className="text-sm text-slate-500">Imóveis captados</p><p className="mt-2 text-2xl font-semibold">{properties.length}</p></Card>
          <Card><p className="text-sm text-slate-500">Disponíveis</p><p className="mt-2 text-2xl font-semibold">{properties.filter((item) => item.status === "available").length}</p></Card>
          <Card><p className="text-sm text-slate-500">Em negociação</p><p className="mt-2 text-2xl font-semibold">{properties.filter((item) => item.status === "negotiating" || item.status === "reserved").length}</p></Card>
          <Card><p className="text-sm text-slate-500">Publicados no site</p><p className="mt-2 text-2xl font-semibold">{properties.filter((item) => item.published && item.status === "available").length}</p></Card>
        </div>
        <Card title="Relatório de captação">
          <Table headers={["Imóvel", "Finalidade", "Localização", "Quartos / garagem", "Corretor", "Situação", "Site"]} empty={!properties.length}>
            {properties.map((item) => <tr key={item.id}><Cell><b>{item.title}</b><p className="text-xs text-slate-500">{item.code || item.propertyType}</p></Cell><Cell>{item.purpose === "both" ? "Venda e locação" : item.purpose === "rent" ? "Locação" : "Venda"}</Cell><Cell>{[item.neighborhood, item.city, item.state].filter(Boolean).join(" · ")}</Cell><Cell>{item.bedrooms || 0} quartos · {item.parkingSpaces || 0} vagas</Cell><Cell>{(data.employees || []).find((employee) => employee.uid === item.brokerUid)?.name || "Proprietário"}</Cell><Cell>{item.status}</Cell><Cell>{item.published ? "Publicado" : "Rascunho"}</Cell></tr>)}
          </Table>
        </Card>
      </div>
    );
  }
  const isBarbershop = data.settings?.sectors?.includes("barbershop");
  if (isBarbershop) {
    const visits = (data.serviceVisits || []).filter((visit) => {
      const raw = visit.date || visit.createdAt;
      const date = raw?.toDate ? raw.toDate() : new Date(raw);
      if (Number.isNaN(date.getTime())) return false;
      const day = date.toISOString().slice(0, 10);
      return (!from || day >= from) && (!to || day <= to);
    }).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    const totalCents = visits.reduce((sum, visit) => sum + (Number(visit.totalCents) || 0), 0);
    const clientCount = new Set(visits.map((visit) => visit.customerId).filter(Boolean)).size;
    const serviceTotals = new Map();
    for (const visit of visits) for (const service of visit.services || []) {
      const item = serviceTotals.get(service.name) || { name: service.name, count: 0, totalCents: 0 };
      item.count++;
      item.totalCents += Number(service.priceCents) || 0;
      serviceTotals.set(service.name, item);
    }
    const popularServices = [...serviceTotals.values()].sort((a, b) => b.count - a.count || b.totalCents - a.totalCents);
    const appointmentsEnabled = data.settings?.enabledModules?.includes("appointments");
    const today = now;
    const appointments = (data.appointments || [])
      .filter((item) => item.status === "scheduled" && Date.parse(item.scheduledAt) >= today)
      .sort((a, b) => Date.parse(a.scheduledAt) - Date.parse(b.scheduledAt));
    const csv = reportCSV(
      ["Data", "Cliente", "Serviços", "Valor total"],
      visits.map((visit) => {
        const raw = visit.date || visit.createdAt;
        const date = raw?.toDate ? raw.toDate() : new Date(raw);
        return [
          Number.isNaN(date.getTime()) ? "" : date.toLocaleString("pt-BR"),
          visit.customerName || "",
          (visit.services || []).map((service) => service.name).join(", "),
          ((Number(visit.totalCents) || 0) / 100).toFixed(2),
        ];
      }),
    );
    const downloadVisits = () => {
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "orbita-atendimentos-barbearia.csv";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    const displayDate = (value) => {
      const date = value?.toDate ? value.toDate() : new Date(value);
      return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("pt-BR");
    };
    const m = (value) => money(value, data.settings.currency);
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{tenantName} · Relatório da barbearia</h2>
          <Button onClick={downloadVisits}>Exportar atendimentos CSV</Button>
        </div>
        <Card>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Data inicial" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
            <Field label="Data final" type="date" min={from} value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
        </Card>
        <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
          <Card><p className="text-sm text-slate-500">Atendimentos</p><p className="mt-2 text-2xl font-semibold">{visits.length}</p></Card>
          <Card><p className="text-sm text-slate-500">Clientes atendidos</p><p className="mt-2 text-2xl font-semibold">{clientCount}</p></Card>
          <Card><p className="text-sm text-slate-500">Valor registrado</p><p className="mt-2 text-2xl font-semibold">{m(totalCents)}</p></Card>
          {appointmentsEnabled && <Card><p className="text-sm text-slate-500">Próximos agendamentos</p><p className="mt-2 text-2xl font-semibold">{appointments.length}</p></Card>}
        </div>
        <Card title="Serviços realizados">
          <Table headers={["Serviço", "Atendimentos", "Valor registrado"]} empty={!popularServices.length}>
            {popularServices.map((item) => <tr key={item.name}><Cell>{item.name}</Cell><Cell>{item.count}</Cell><Cell>{m(item.totalCents)}</Cell></tr>)}
          </Table>
        </Card>
        {appointmentsEnabled && <Card title="Próximos agendamentos">
          <Table headers={["Data e horário", "Cliente", "Serviço(s)", "Valor estimado"]} empty={!appointments.length}>
            {appointments.slice(0, 50).map((item) => <tr key={item.id}><Cell>{displayDate(item.scheduledAt)}</Cell><Cell>{item.customerName || "—"}</Cell><Cell>{(item.services || []).map((service) => service.name).join(", ")}</Cell><Cell>{m(item.totalCents || 0)}</Cell></tr>)}
          </Table>
        </Card>}
        <Card title="Histórico de atendimentos">
          <Table headers={["Data", "Cliente", "Serviço(s)", "Valor"]} empty={!visits.length}>
            {visits.slice(0, 100).map((visit) => <tr key={visit.id}><Cell>{displayDate(visit.date || visit.createdAt)}</Cell><Cell>{visit.customerName || "—"}</Cell><Cell>{(visit.services || []).map((service) => service.name).join(", ")}</Cell><Cell>{m(visit.totalCents || 0)}</Cell></tr>)}
          </Table>
        </Card>
      </div>
    );
  }
  const inventory = inventoryReport(Array.isArray(data.products) ? data.products : []),
    rows = inventory.filter(
      (p) =>
        (filter === "all" || p.status === filter) &&
        [p.name, p.sku]
          .join(" ")
          .toLocaleLowerCase()
          .includes(search.toLocaleLowerCase()),
    ),
    sales = (data.sales || []).filter(
      (s) =>
        s.status === "completed" &&
        (!from || s.date.slice(0, 10) >= from) &&
        (!to || s.date.slice(0, 10) <= to),
    ),
    sold = new Map();
  for (const sale of sales)
    for (const i of sale.items || [
      {
        productId: sale.productId,
        product: sale.product,
        quantity: sale.quantity,
        total: sale.total,
      },
    ]) {
      const old = sold.get(i.productId) || {
        name: i.product,
        quantity: 0,
        total: 0,
      };
      old.quantity += i.quantity;
      old.total += i.total;
      sold.set(i.productId, old);
    }
  const merchandise = [...sold.values()]
      .filter((p) =>
        p.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
      )
      .sort((a, b) => b.total - a.total),
    m = (n) => money(n, data.settings.currency);
  function download() {
    const csv =
      view === "inventory"
        ? reportCSV(
            [
              t("product"),
              t("nav.stock"),
              f("minStock"),
              f("replenish"),
              f("costValue"),
              f("saleValue"),
            ],
            rows.map((p) => [
              p.name,
              p.stock,
              p.minStock,
              p.replenish,
              (p.costValue / 100).toFixed(2),
              (p.saleValue / 100).toFixed(2),
            ]),
          )
        : reportCSV(
            [t("product"), t("quantity"), t("total")],
            merchandise.map((p) => [
              p.name,
              p.quantity,
              (p.total / 100).toFixed(2),
            ]),
          );
    const url = URL.createObjectURL(
        new Blob([csv], { type: "text/csv;charset=utf-8" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download = "orbita-" + view + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{tenantName}</h2>
        <Button onClick={download}>{f("export")}</Button>
      </div>
      <Card>
        <div className="mb-5 flex flex-wrap gap-3">
          <Button
            secondary={view !== "inventory"}
            onClick={() => setView("inventory")}
          >
            {f("inventory")}
          </Button>
          <Button secondary={view !== "sales"} onClick={() => setView("sales")}>
            {f("merchandiseSales")}
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label={f("search")}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {view === "inventory" ? (
            <Field label={t("statusLabel")}>
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                {["all", "low", "empty", "normal"].map((k) => (
                  <option key={k} value={k}>
                    {f(k)}
                  </option>
                ))}
              </select>
            </Field>
          ) : (
            <>
              <Field
                label={f("from")}
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
              <Field
                label={f("to")}
                type="date"
                min={from}
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </>
          )}
        </div>
        {view === "inventory" ? (
          <>
            <div className="my-6 grid gap-4 sm:grid-cols-3">
              <p>
                {f("items")}: <b>{rows.length}</b>
              </p>
              <p>
                {f("costValue")}:{" "}
                <b>{m(rows.reduce((n, p) => n + p.costValue, 0))}</b>
              </p>
              <p>
                {f("saleValue")}:{" "}
                <b>{m(rows.reduce((n, p) => n + p.saleValue, 0))}</b>
              </p>
            </div>
            <Table
              headers={[
                t("product"),
                t("nav.stock"),
                f("minStock"),
                t("statusLabel"),
                f("replenish"),
                f("costValue"),
              ]}
              empty={!rows.length}
            >
              {rows.map((p) => (
                <tr key={p.id}>
                  <Cell>{p.name}</Cell>
                  <Cell>
                    {p.stock} {p.unit}
                  </Cell>
                  <Cell>{p.minStock}</Cell>
                  <Cell>{f(p.status)}</Cell>
                  <Cell>{p.replenish}</Cell>
                  <Cell>{m(p.costValue)}</Cell>
                </tr>
              ))}
            </Table>
            <p className="mt-4 text-sm">{f("hint")}</p>
          </>
        ) : (
          <>
            <p className="my-5">
              {f("completedSales")}: {sales.length} • {f("gross")}:{" "}
              {m(merchandise.reduce((n, p) => n + p.total, 0))}
            </p>
            <Table
              headers={[t("product"), t("quantity"), t("total")]}
              empty={!merchandise.length}
            >
              {merchandise.map((p, i) => (
                <tr key={i}>
                  <Cell>{p.name}</Cell>
                  <Cell>{p.quantity}</Cell>
                  <Cell>{m(p.total)}</Cell>
                </tr>
              ))}
            </Table>
            <p className="mt-4 text-sm">{f("salesHint")}</p>
          </>
        )}
      </Card>
    </div>
  );
}
