/** Node-only fallback import from the speaker model; browser execution never calls it. */
export function createRequire() {
  return () => {
    throw new Error("Este módulo do Node não está disponível no navegador.");
  };
}
