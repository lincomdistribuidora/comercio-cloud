export function CalculatorCloseConfirmation({ simulation = false, onContinue, onKeep, onDiscard }) {
  return <div role="alert" className="space-y-4">
    <p>{simulation ? "Existem valores nesta simulação." : "Existem valores na calculadora."} Deseja mantê-los para continuar depois?</p>
    <div className="grid gap-2">
      <button autoFocus type="button" onClick={onKeep}
        className="min-h-11 w-full rounded-lg bg-teal-700 px-3 py-2 font-semibold text-white">Fechar e manter valores</button>
      <button type="button" onClick={onContinue}
        className="min-h-11 w-full rounded-lg border border-slate-400/40 px-3 py-2">Continuar calculando</button>
      <button type="button" onClick={onDiscard}
        className="min-h-11 w-full rounded-lg border border-red-500/50 bg-red-500/10 px-3 py-2 font-semibold text-red-700 dark:text-red-300">Descartar e fechar</button>
    </div>
  </div>;
}
