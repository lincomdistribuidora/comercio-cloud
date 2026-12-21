/** Rascunho é temporário da aba/usuário e não é uma venda ou mesa registrada. */
export function readSaleDraft(storage, key) {
  try {
    const draft = JSON.parse(storage?.getItem(key) || "null");
    return draft &&
      Array.isArray(draft.items) &&
      Array.isArray(draft.payments) &&
      (draft.items.length || draft.payments.length || draft.customerId || draft.pendingAmount)
      ? draft
      : null;
  } catch {
    return null;
  }
}
