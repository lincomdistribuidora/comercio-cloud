import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
export const PanelBackContext = createContext(null);
/** Registra a ação de retorno mais específica sem depender do histórico externo do navegador. */
export function usePanelBack(callback, enabled = true, priority = 10) {
  const register = useContext(PanelBackContext),
    latest = useRef(callback);
  useLayoutEffect(() => {
    latest.current = callback;
  }, [callback]);
  useEffect(() => {
    if (!enabled || !register) return;
    return register(() => latest.current(), priority);
  }, [register, enabled, priority]);
}
/** O painel mais profundo define o destino do Voltar no cabeçalho. */
export function useBackRegistry() {
  const [entries, setEntries] = useState([]);
  const register = useCallback((callback, priority) => {
    const token = Symbol();
    setEntries((rows) => [...rows, { token, callback, priority }]);
    return () =>
      setEntries((rows) => rows.filter((row) => row.token !== token));
  }, []);
  const top = entries.reduce(
    (best, row) => (!best || row.priority >= best.priority ? row : best),
    null,
  );
  return { register, back: top?.callback };
}
