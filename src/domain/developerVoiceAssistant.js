import { developerBranch, developerPrompt, qualityPrompt } from "./developerGuide.js";

export const DEVELOPER_VOICE_TOPICS = [
  { id:"onboarding", page:"guide", chapter:"access" },
  { id:"local", page:"guide", chapter:"local" },
  { id:"module", page:"guide", chapter:"contribute" },
  { id:"fix", page:"guide", chapter:"faq" },
  { id:"quality", page:"guide", chapter:"quality" },
  { id:"pr", page:"guide", chapter:"pr" },
  { id:"deploy", page:"inventory", chapter:"firebase" },
];

export const developerVoiceAllowed = ({ developer, code, status, branch }) =>
  developer === true && Boolean(code) && status === "active" && Boolean(developerBranch(branch));

export function developerVoiceTopic(text, fallback = "module") {
  const phrase = String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/\b(?:pull request|abrir pr|merge|revisao de pr|revisar pr)\b|プルリクエスト/.test(phrase)) return "pr";
  if (/\b(?:deploy|publicacao|publicar|functions|inventario|deployment)\b|デプロイ/.test(phrase)) return "deploy";
  if (/\b(?:teste[s]?|qualidade|eslint|auditoria|test[s]?|quality|build)\b|テスト|品質/.test(phrase)) return "quality";
  if (/\b(?:ambiente local|emulador(?:es)?|terminal|instalar|vite|emulator[s]?|local setup)\b|環境|エミュレータ/.test(phrase)) return "local";
  if (/\b(?:erro[s]?|falha[s]?|bug[s]?|corrigir|correcao|fix|error[s]?)\b|エラー|修正/.test(phrase)) return "fix";
  if (/\b(?:modulo[s]?|feature[s]?|funcionalidade[s]?|implementar|criar|module[s]?)\b|機能|モジュール/.test(phrase)) return "module";
  if (/\b(?:documentacao|onboarding|acesso|convite|documentation|access)\b|ドキュメント|アクセス/.test(phrase)) return "onboarding";
  return DEVELOPER_VOICE_TOPICS.some(topic=>topic.id===fallback) ? fallback : "module";
}

export function developerVoiceDraft({ branch, topic, request, criteria, evidence, simulation }) {
  const valid = developerBranch(branch);
  const description = String(request || "").trim();
  if (!valid || !description) return "";
  const mode = simulation ? "simulation" : "assigned";
  const scope = {
    onboarding:"Explique o onboarding usando a documentação oficial existente.",
    local:"Oriente a execução local e os testes sem tocar em produção.",
    module:"Implemente a funcionalidade preservando os módulos existentes.",
    fix:"Investigue e corrija a causa, com teste de regressão.",
    quality:"Investigue e valide cada etapa; não declare sucesso sem evidência.",
    pr:"Prepare título e descrição para revisão da contribuição, sem criar PR ou realizar merge automaticamente.",
    deploy:"Identifique somente as Functions afetadas e os comandos candidatos para revisão da administração; não execute deploy.",
  }[topic] || "";
  const task = [scope, "Solicitação: "+description,
    "Critérios de aceite: "+(String(criteria || "").trim() || "[confirmar antes de implementar]"),
    "Evidências informadas (não verificadas): "+(String(evidence || "").trim() || "[preencher com arquivos, testes, resultados e limitações reais]"),
  ].join("\n");
  return developerPrompt(valid, task, mode) + (topic==="quality"?"\n\n"+qualityPrompt(valid,mode):"");
}

export function developerVoiceHandoff({ branch, request, criteria, evidence, simulation }) {
  const valid = developerBranch(branch);
  if (!valid || simulation || !String(request || "").trim()) return "";
  return [
    "## Contribuição para revisão",
    "Branch: "+valid+" → dev",
    "## Escopo informado\n"+String(request).trim(),
    "## Critérios de aceite\n"+(String(criteria || "").trim() || "A confirmar."),
    "## Evidências informadas pelo desenvolvedor (não verificadas)\n"+(String(evidence || "").trim() || "Pendentes."),
    "## Revisão obrigatória\n- Conferir diff e commit exatos.\n- Validar relatório de qualidade e emuladores; explicar testes ignorados.\n- Identificar Functions alteradas, riscos e limitações.\n- Administrador deve revisar e autorizar o merge. Nenhum deploy automático.",
  ].join("\n\n");
}
