import { CashRegister } from "../components/CashRegister";
import { can } from "../domain/policy";

export function CashPage({ data, member, tenantId, run, busy, onOpenStock }) {
  if (!can(member, "finance.manage")) return null;
  const inventory = data.settings?.enabledModules?.includes("stock") && can(member, "stock.adjust");
  return <CashRegister key={tenantId} tenantId={tenantId} currency={data.settings.currency}
    settings={data.settings} member={member} run={run} busy={busy}
    onOpenStock={inventory ? onOpenStock : undefined} />;
}
