import { stockStatus } from "../domain/inventoryReports";
import { useTranslation } from "react-i18next";
import { Card, Table, Cell, Empty } from "../components/ui";
import { money, Badge } from "./shared";

/** Visão geral adaptada aos módulos efetivamente habilitados para o estabelecimento. */
export function Overview({ data: d }) {
  const { t } = useTranslation();
  const modules = new Set(d.settings?.enabledModules || []);
  const realEstate = (d.settings?.sectors || []).some((sector) => ["real_estate", "real_estate_agent"].includes(sector));
  const properties = d.properties || [];
  const activeProperties = properties.filter((item) => item.archived !== true);
  const availableProperties = activeProperties.filter((item) => item.status === "available");
  const negotiatingProperties = activeProperties.filter((item) => item.status === "negotiating" || item.status === "reserved");
  const m = (value) => money(value, d.settings.currency);
  const total = d.overview?.completedRevenue ?? (d.sales || []).filter((sale) => sale.status === "completed").reduce((sum, sale) => sum + sale.total, 0);
  const productsCount = d.overview?.productsCount ?? (d.products || []).length;
  const pendingCount = d.overview?.pendingSalesCount ?? (d.sales || []).filter((sale) => sale.status === "pending").length;
  const stockAlerts = (d.products || []).filter((product) => stockStatus(product) !== "normal").length;

  if (realEstate && modules.has("property_management")) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            ["Imóveis na carteira", activeProperties.length],
            ["Disponíveis", availableProperties.length],
            ["Reservados ou em negociação", negotiatingProperties.length],
          ].map(([label, value]) => (
            <Card key={label}>
              <p className="text-sm text-slate-500 dark:text-slate-300">{label}</p>
              <p className="mt-3 text-3xl font-semibold">{value}</p>
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-400">Indicadores da carteira imobiliária</p>
            </Card>
          ))}
        </div>
        <Card title="Imóveis atualizados recentemente">
          {activeProperties.length === 0 ? <Empty /> : (
            <Table headers={["Imóvel", "Finalidade", "Localização", "Valor", "Situação"]}>
              {activeProperties.slice(0, 8).map((item) => (
                <tr key={item.id}>
                  <Cell><b>{item.title}</b><p className="text-xs text-slate-500">{item.code || item.propertyType}</p></Cell>
                  <Cell>{item.purpose === "both" ? "Venda e locação" : item.purpose === "rent" ? "Locação" : "Venda"}</Cell>
                  <Cell>{[item.neighborhood, item.city, item.state].filter(Boolean).join(" · ")}</Cell>
                  <Cell>{item.purpose === "rent" ? m(item.rentPrice || 0) + " / mês" : m(item.salePrice || 0)}</Cell>
                  <Cell>{({ available: "Disponível", reserved: "Reservado", negotiating: "Em negociação", sold: "Vendido", rented: "Alugado" }[item.status] || item.status)}</Cell>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card title="Comece por aqui">
          <ol className="space-y-4 text-sm">
            {["Cadastre os imóveis da sua carteira.", "Cadastre sua equipe e habilite os corretores.", "Atribua cada imóvel ao corretor responsável.", "Acompanhe disponibilidade e negociações."].map((step, index) => (
              <li key={step} className="flex items-start gap-3">
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 text-brand">{index + 1}</span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {modules.has("stock") && stockAlerts > 0 && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {t("reports.alert", { count: stockAlerts })}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ...(modules.has("sales") ? [[t("overview.revenue"), m(total)]] : []),
          ...(modules.has("products") ? [[t("overview.products"), productsCount]] : []),
          ...(modules.has("sales") ? [[t("overview.pending"), pendingCount]] : []),
        ].map(([label, value]) => (
          <Card key={label}>
            <p className="text-sm text-slate-500 dark:text-slate-300">{label}</p>
            <p className="mt-3 text-3xl font-semibold">{value}</p>
            <p className="mt-3 text-xs text-slate-400 dark:text-slate-400">{t("overview.window")}</p>
          </Card>
        ))}
      </div>
      {modules.has("sales") && (
        <Card title={t("overview.activity")}>
          <Table headers={[t("product"), t("quantity"), t("total"), t("statusLabel")]} empty={!(d.sales || []).length}>
            {(d.sales || []).slice(0, 8).map((sale) => (
              <tr key={sale.id}>
                <Cell>{sale.product}</Cell><Cell>{sale.quantity}</Cell><Cell>{m(sale.total)}</Cell>
                <Cell><Badge pending={sale.status === "pending"}>{t("status." + sale.status)}</Badge></Cell>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      <Card title={t("overview.start")}>
        <ol className="space-y-5 text-sm">
          {[
            ...(modules.has("products") ? ["products"] : []),
            ...(modules.has("stock") ? ["stock"] : []),
            ...(modules.has("team") ? ["team"] : []),
            ...(modules.has("sales") ? ["sales"] : []),
          ].map((step, index) => (
            <li key={step} className="flex items-start gap-3">
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2.5 py-1 text-brand">{index + 1}</span>
              <span>{t("overview.step." + step)}</span>
            </li>
          ))}
        </ol>
        <div className="mt-8 rounded-xl bg-emerald-50 dark:bg-emerald-950 p-4 text-sm text-brand">{t("overview.free")}</div>
      </Card>
    </div>
  );
}
