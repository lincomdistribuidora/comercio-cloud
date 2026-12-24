/** Falhas de transporte ou servidor não confirmam se a escrita foi efetivada. */
export function cashPolicyErrorMessage(error, connection = "online") {
  const code = String(error?.code || "").replace(/^functions\//, "");
  if (code === "permission-denied") return "Sem permissão para alterar a configuração do caixa. Confira o acesso do proprietário.";
  if (code === "unauthenticated") return "Sua sessão não foi confirmada. Entre novamente e confira a configuração do caixa.";
  if (code === "invalid-argument") return "A configuração do caixa foi rejeitada. Atualize a tela antes de tentar novamente.";
  if (code === "failed-precondition") return "O Firebase não permitiu a alteração do caixa neste momento. Atualize a tela e confira as condições do estabelecimento.";
  if (!code && connection !== "online") return "Conecte-se ao Firebase para salvar a configuração do caixa. Atualize e confira o estado antes de tentar novamente.";
  return "Não foi possível confirmar a configuração do caixa no Firebase. Atualize a página e confira a regra antes de tentar novamente.";
}
