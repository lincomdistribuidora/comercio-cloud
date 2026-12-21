// Coordenadas em pixels relativas à janela do navegador.
export function workspaceSearchPosition(anchor, viewport, contentHeight) {
  const margin = 12;
  const gap = 8;
  const width = Math.min(384, Math.max(1, viewport.width - margin * 2));
  const below = Math.max(0, viewport.height - anchor.bottom - gap - margin);
  const above = Math.max(0, anchor.top - gap - margin);
  const desired = Math.min(448, Math.max(1, contentHeight));
  const placement = below >= desired || below >= above ? "below" : "above";
  const available = placement === "below" ? below : above;
  const maxHeight = Math.max(1, Math.min(448, available || viewport.height - margin * 2));
  const height = Math.min(desired, maxHeight);
  const alignRight = anchor.left + width > viewport.width - margin;
  const left = Math.max(margin, Math.min(alignRight ? anchor.right - width : anchor.left, viewport.width - width - margin));
  const rawTop = placement === "below" ? anchor.bottom + gap : anchor.top - gap - height;
  const top = Math.max(margin, Math.min(rawTop, viewport.height - height - margin));
  return { left, top, width, maxHeight, origin: (placement === "below" ? "top " : "bottom ") + (alignRight ? "right" : "left") };
}
