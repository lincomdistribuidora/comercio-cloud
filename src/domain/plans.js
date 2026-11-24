/** Catálogo em centavos/mês; null mantém limites Free pendentes de definição comercial. */
export const PLANS = Object.freeze({
  free: {
    id: "free",
    monthlyPrice: 0,
    companies: null,
    employees: null,
    advancedCharts: false,
    aiPlanned: false,
  },
  basic: {
    id: "basic",
    monthlyPrice: 4990,
    companies: 1,
    employees: 1,
    advancedCharts: true,
    aiPlanned: false,
  },
  pro: {
    id: "pro",
    monthlyPrice: 9990,
    companies: 2,
    employees: 10,
    advancedCharts: true,
    aiPlanned: false,
  },
  premium: {
    id: "premium",
    monthlyPrice: 14990,
    companies: 2,
    employees: 10,
    advancedCharts: true,
    aiPlanned: true,
  },
});
/** Plano é da conta proprietária e vale para todas as unidades, não por funcionário. */
export function planFor(state, ownerUid) {
  return PLANS[state.subscriptions?.[ownerUid]?.plan] || PLANS.free;
}
/** Licenças ativas únicas, somadas em todas as empresas/filiais do proprietário. */
export function accountUsage(state, ownerUid) {
  const units = state.memberships.filter(
    (t) => t.member.uid === ownerUid && !t.archived,
  );
  return {
    companies: units.length,
    employees: new Set(
      units.flatMap((t) =>
        (state.data[t.id].employees || [])
          .filter((e) => e.active !== false)
          .map((e) => e.uid),
      ),
    ).size,
  };
}
/** Bloqueia apenas o acréscimo de recurso além do plano; não apaga cadastros existentes. */
export function assertPlanCapacity(plan, usage, resource, increment = 0) {
  const limit = plan[resource];
  if (limit !== null && usage[resource] + increment > limit)
    throw new Error(
      "Limite do plano atingido para " +
        (resource === "companies"
          ? "empresas/filiais"
          : "funcionários ativos") +
        ".",
    );
}
