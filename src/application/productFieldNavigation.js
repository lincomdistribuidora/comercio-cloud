/** Abre somente os cards ancestrais do campo, sem alterar valores ou outros cards. */
export function revealProductField(form, name) {
  const field = form?.elements.namedItem(name);
  if (!field || field.form !== form || field.disabled || field.type === "hidden") return false;
  const cards = [];
  for (let parent = field.parentElement; parent && parent !== form; parent = parent.parentElement) {
    if (parent.tagName === "DETAILS" && !parent.open) cards.push(parent);
  }
  for (const card of cards.reverse()) card.open = true;
  field.focus({ preventScroll: true });
  field.scrollIntoView({ block: "center", behavior: "auto" });
  return true;
}
