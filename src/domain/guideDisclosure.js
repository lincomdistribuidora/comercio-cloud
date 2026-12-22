// Each parent owns its sibling group. A global action resets all group overrides.
export function disclosureOpen(state, parent, id, defaultOpen = false) {
  const group = state.groups[parent];
  return group?.items[id] ?? group?.fallback ?? state.open ?? defaultOpen;
}

export function setDisclosureOpen(state, parent, id, open, autoCollapse) {
  const group = state.groups[parent];
  const next = open && autoCollapse
    ? { fallback: false, items: { [id]: true } }
    : { ...group, items: { ...group?.items, [id]: open } };
  return { ...state, groups: { ...state.groups, [parent]: next } };
}

export function openGuideChapter(expanded, chapter, autoCollapse, toggle = false) {
  if (toggle && expanded.includes(chapter)) return expanded.filter(item => item !== chapter);
  if (autoCollapse) return [chapter];
  return expanded.includes(chapter) ? expanded : [...expanded, chapter];
}
