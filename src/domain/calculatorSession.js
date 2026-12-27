// Mantém as calculadoras montadas apenas enquanto a sessão do vendedor estiver aberta.
// Fechar sem descartar conserva todo o estado local, inclusive operações incompletas.
export function initialCalculatorSession() {
  return { active: null, lastMode: "basic", mounted: { basic: false, quote: false } };
}

export function calculatorSession(state, action) {
  if (action.type === "open") {
    const mode = action.mode || state.lastMode;
    return { active: mode, lastMode: mode, mounted: { ...state.mounted, [mode]: true } };
  }
  if (action.type === "close" && state.active) {
    return {
      ...state,
      active: null,
      mounted: action.keep
        ? state.mounted
        : { ...state.mounted, [state.active]: false }
    };
  }
  return state;
}
