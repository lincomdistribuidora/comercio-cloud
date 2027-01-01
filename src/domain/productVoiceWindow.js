export const initialProductVoiceWindow = { view: "closed", restore: "compact" };

/** Presentation only: never owns a microphone, transcript or product draft. */
export function productVoiceWindow(state, action) {
  switch (action) {
    case "open": return state.view === "closed" ? { view: "compact", restore: "compact" } : state;
    case "restore": return state.view === "closed" ? { view: "compact", restore: "compact" }
      : state.view === "minimized" ? { view: state.restore, restore: state.restore } : state;
    case "compact": return state.view !== "closed" ? { view: "compact", restore: "compact" } : state;
    case "expand": return state.view !== "closed" ? { view: "expanded", restore: "expanded" } : state;
    case "minimize": return ["compact", "expanded"].includes(state.view)
      ? { view: "minimized", restore: state.view } : state;
    case "close": return initialProductVoiceWindow;
    default: return state;
  }
}

/** Keep the complete card within the visible viewport, including after rotation/keyboard. */
export function productVoicePosition(position, viewport, card, margin = 8) {
  const left = viewport.left + margin, top = viewport.top + margin;
  const right = Math.max(left, viewport.left + viewport.width - card.width - margin);
  const bottom = Math.max(top, viewport.top + viewport.height - card.height - margin);
  return {
    x: Math.max(left, Math.min(right, position?.x ?? right)),
    y: Math.max(top, Math.min(bottom, position?.y ?? bottom - 80)),
  };
}
