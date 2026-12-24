// Textual suggestions may be uppercased; technical identifiers and numeric
// values must keep their exact representation so select fields still match.
const textFields = new Set(["name", "sku", "category", "variant", "productFamily", "description", "invoiceName", "unit", "packName"]);
export function productSuggestionCase(name, value, uppercase) {
  const text = String(value ?? "");
  return uppercase && textFields.has(name) ? text.toLocaleUpperCase("pt-BR") : text;
}

export function productSuggestionWithCase(proposal, value, uppercase) {
  const rawValue = String(value ?? "");
  return { ...proposal, rawValue, value: productSuggestionCase(proposal.name, rawValue, uppercase) };
}

/** Changing display preference never rewrites already-confirmed form values. */
export function recaseProductSuggestions(proposals, accepted, uppercase) {
  return proposals.map(proposal => accepted.includes(proposal.name) ? proposal :
    productSuggestionWithCase(proposal, proposal.rawValue ?? proposal.value, uppercase));
}

export function pendingProductVoiceSuggestions(result) {
  return (result?.proposals || []).filter(proposal =>
    !result?.accepted?.includes(proposal.name) && !result?.dismissed?.includes(proposal.name) && String(proposal.value ?? "").trim());
}

/** O zero é um valor preenchido; apenas valores vazios são pendências. */
export function isProductVoiceFieldEmpty(value) {
  return !String(value ?? "").trim();
}

/** A seleção intencional de um campo prevalece sobre o filtro geral. */
export function scopeProductVoiceProposals(proposals, { selectedNames = [], onlyMissing = false, values = {} } = {}) {
  const targeted = new Set(selectedNames);
  return proposals.filter(proposal => targeted.size
    ? targeted.has(proposal.name)
    : !onlyMissing || isProductVoiceFieldEmpty(values[proposal.name]));
}

/** Ao escolher só pendências, preserve a confirmação anterior, não a substituição pendente de um campo preenchido. */
export function restrictProductVoiceToMissing(result, values, explicitlyEditing = "") {
  if (!result) return result;
  return { ...result, proposals: result.proposals.filter(proposal =>
    proposal.name === explicitlyEditing || result.accepted.includes(proposal.name) || isProductVoiceFieldEmpty(values[proposal.name])) };
}

/** Reabrir apenas propostas aceitas que realmente mudaram, sem perder a confirmação de uma fala repetida. */
export function productVoiceAcceptedAction({ accepted, allowRevision, currentValue, nextValue, normalize }) {
  if (!accepted) return "new";
  if (!allowRevision || isProductVoiceFieldEmpty(nextValue) || normalize(currentValue) === normalize(nextValue)) return "keep";
  return "revise";
}

/** Comandos explícitos de edição prevalecem sobre inferências do reconhecimento geral. */
export function explicitProductVoiceEdit(text, patterns) {
  const command = String(text ?? "").trim().match(/^(?:ajustar|ajuste|alterar|altere|editar|edite|atualizar|atualize|mudar|mude)(?:\s+campo)?\s+/i);
  if (!command) return null;
  const remainder = String(text).trim().slice(command[0].length);
  for (const [name, pattern] of Object.entries(patterns)) {
    const match = remainder.match(pattern);
    if (!match || match.index !== 0) continue;
    const value = remainder.slice(match[0].length).match(/^(?:para\s+|como\s+|:\s*)(.+)$/i)?.[1]?.trim();
    if (!value || /\b(?:alterar|altere|editar|edite|atualizar|atualize|ajustar|ajuste|mudar|mude)\s+/i.test(value)) continue;
    // Se a frase também dita outro campo, o interpretador geral deve processá-la.
    const clauses = value.split(/(?:[,;]\s*|\s+e\s+)/i).slice(1);
    if (clauses.some(clause => Object.values(patterns).some(fieldPattern => fieldPattern.test(clause)))) return null;
    return { name, value };
  }
  return null;
}
