export const STUDIO_SCENES = {
  introduction: { label: "Apresentação", items: ["Seu assistente de gestão", "Conheça o Órbita"] },
  company: { label: "Cadastro da empresa", items: ["Estabelecimento: Play Bebidas", "Segmento: distribuidora", "Módulos de gestão selecionados"] },
  products: { label: "Produtos e estoque", items: ["Água mineral 500 ml · R$ 3,00", "Refrigerante 2 L · R$ 8,00", "Estoque: 48 e 24 unidades"] },
  team: { label: "Funcionários e acesso", items: ["Novo funcionário: Lucas (fictício)", "Perfil: vendedor", "Permissão para registrar vendas"] },
  cash: { label: "Abertura de caixa", items: ["Operador: Lucas", "Saldo inicial: R$ 100,00", "Caixa aberto"] },
  sale: { label: "Venda e pagamento", items: ["2 águas + 1 refrigerante", "Total: R$ 14,00", "Recebimento via Pix"] },
  finance: { label: "Controle financeiro", items: ["Vendas: R$ 14,00", "Pix recebido: R$ 14,00", "Estoque: 46 e 23 unidades"] },
  custom: { label: "Cena personalizada", items: [] },
};
export const MAX_SCENES = 40;
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
export const MAX_DURATION = 180;
export const DEFAULT_VOICE = { uri: "", rate: 1, pitch: 1, volume: 1 };
const clamp = (value, minimum, maximum, fallback) => Number.isFinite(Number(value)) ? Math.max(minimum, Math.min(maximum, Number(value))) : fallback;
export function makeScene(kind = "custom", id = crypto.randomUUID()) {
  const type = STUDIO_SCENES[kind] ? kind : "custom";
  return { id, kind: type, title: STUDIO_SCENES[type].label, narration: "", visual: STUDIO_SCENES[type].items.join("\n"), duration: 8, audio: null, audioName: "", audioSeconds: 0 };
}
export function createStudioProject() {
  const scripts = [
    ["introduction", "Olá! Eu sou o Órbit. Hoje vou apresentar como o Órbita ajuda na rotina da distribuidora Play Bebidas."],
    ["company", "Primeiro, cadastramos a empresa e escolhemos o segmento distribuidora. Depois, selecionamos os módulos necessários."],
    ["products", "Agora cadastramos os produtos, informando a embalagem, o preço de venda e a quantidade em estoque."],
    ["team", "O proprietário cadastra o funcionário e libera somente as permissões necessárias ao perfil de vendedor."],
    ["cash", "O vendedor abre o caixa, informando o saldo inicial em dinheiro. Agora pode iniciar o atendimento."],
    ["sale", "O cliente pede duas águas e um refrigerante. O vendedor confere o total de quatorze reais e registra o pagamento por Pix."],
    ["finance", "O proprietário acompanha as vendas, os recebimentos e as movimentações de estoque. Órbita: sua empresa, suas escolhas."],
  ];
  return { name: "Órbita — Um dia na Play Bebidas", company: "Play Bebidas", accent: "#45dfe9", captions: true, voice: { ...DEFAULT_VOICE }, scenes: scripts.map(([kind, narration]) => ({ ...makeScene(kind), narration, duration: 12 })) };
}
export function normalizeStudioProject(project) {
  if (!project || !Array.isArray(project.scenes) || !project.scenes.length || project.scenes.length > MAX_SCENES) throw new Error("Roteiro inválido: informe de 1 a 40 cenas.");
  const seen = new Set();
  const scenes = project.scenes.map(scene => {
    const id = typeof scene.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(scene.id) && !seen.has(scene.id) ? scene.id : crypto.randomUUID();
    seen.add(id);
    const kind = STUDIO_SCENES[scene.kind] ? scene.kind : "custom";
    const audio = scene.audio instanceof Blob && scene.audio.size <= MAX_AUDIO_BYTES ? scene.audio : null;
    return { id, kind, title: String(scene.title || "").slice(0, 100), narration: String(scene.narration || "").slice(0, 1500), visual: String(scene.visual || "").slice(0, 500), duration: clamp(scene.duration, 2, MAX_DURATION, 8), audio, audioName: audio ? String(scene.audioName || "Narração") : "", audioSeconds: audio ? clamp(scene.audioSeconds, 0, MAX_DURATION, 0) : 0 };
  });
  return { name: String(project.name || "Novo roteiro").slice(0, 100), company: String(project.company || "Minha empresa").slice(0, 80), accent: /^#[0-9a-f]{6}$/i.test(project.accent) ? project.accent : "#45dfe9", captions: project.captions !== false,
    voice: { uri: String(project.voice?.uri || ""), rate: clamp(project.voice?.rate ?? 1, .65, 1.4, 1), pitch: clamp(project.voice?.pitch ?? 1, .5, 1.6, 1), volume: clamp(project.voice?.volume ?? 1, 0, 1, 1) }, scenes };
}
export function sceneSeconds(scene) {
  return Math.max(scene.duration, scene.audio ? Math.min(MAX_DURATION, scene.audioSeconds + .4) : 0);
}
export function moveStudioScene(scenes, id, offset) {
  const index = scenes.findIndex(scene => scene.id === id), next = index + offset;
  if (index < 0 || next < 0 || next >= scenes.length) return scenes;
  const result = [...scenes]; [result[index], result[next]] = [result[next], result[index]]; return result;
}
export function portableStudioProject(project) {
  return { ...project, scenes: project.scenes.map(({ audio: _audio, audioName: _audioName, audioSeconds: _audioSeconds, ...scene }) => scene) };
}
export function formatStudioTime(seconds) {
  const n = Math.ceil(seconds); return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
