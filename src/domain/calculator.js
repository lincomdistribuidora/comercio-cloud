export const initialCalculator = () => ({
  display: "0", stored: null, operator: null, fresh: true, touched: false, error: false
});

function calculate(a, operator, b) {
  if (operator === "+") return a + b;
  if (operator === "-") return a - b;
  if (operator === "*") return a * b;
  if (operator === "/") return b === 0 ? NaN : a / b;
  return b;
}

function resultState(value, state) {
  if (!Number.isFinite(value)) return { ...state, error: true, display: "Erro", stored: null, operator: null, fresh: true };
  return { ...state, display: String(Number(value.toPrecision(12))), fresh: true };
}

export function calculatorInput(state, key) {
  if (key === "clear") return initialCalculator();
  if (state.error) {
    if (/^[0-9.]$/.test(key)) return calculatorInput(initialCalculator(), key);
    return state;
  }
  if (/^[0-9]$/.test(key)) {
    const display = state.fresh || state.display === "0" ? key : state.display + key;
    if (display.length > 16) return state;
    return { ...state, display, fresh: false, touched: true };
  }
  if (key === ".") {
    if (!state.fresh && state.display.includes(".")) return state;
    return { ...state, display: state.fresh ? "0." : state.display + ".", fresh: false, touched: true };
  }
  if (key === "backspace") {
    if (state.fresh) return state;
    const display = state.display.slice(0, -1);
    return { ...state, display: !display || display === "-" ? "0" : display, touched: true };
  }
  if (key === "sign") {
    return { ...state, display: String(-Number(state.display)), fresh: false, touched: true };
  }
  if (["+", "-", "*", "/"].includes(key)) {
    let next = state;
    if (state.operator && !state.fresh) {
      next = resultState(calculate(state.stored, state.operator, Number(state.display)), state);
      if (next.error) return next;
    }
    return { ...next, stored: Number(next.display), operator: key, fresh: true, touched: true };
  }
  if (key === "=" && state.operator && !state.fresh) {
    return { ...resultState(calculate(state.stored, state.operator, Number(state.display)), state),
      stored: null, operator: null, touched: true };
  }
  return state;
}
