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
