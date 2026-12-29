import { normalizeStudioDemo, studioDemoDuration } from "./studioDemo.js";
import { normalizeStudioTimeline, sceneVideoWindow, sceneAudioWindow } from "./studioTimeline.js";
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
export const STUDIO_LAYOUTS = {
  solo: { label: "Apresentação individual", description: "Apenas o personagem escolhido, em destaque.", requiresMedia: false },
  dialogue: { label: "Apresentação em dupla", description: "Órbit e proprietário conversando no cenário.", requiresMedia: false },
  coaching: { label: "Aula com tela real", description: "Captura do sistema em destaque e os dois personagens ao lado.", requiresMedia: true },
  screen: { label: "Demonstração em tela cheia", description: "Demonstração real com a tela ocupando o vídeo.", requiresMedia: true },
  generatedScreen: { label: "Demonstração gerada · tela cheia", description: "Simule ações do Órbita sem gravar ou acessar uma empresa real.", requiresMedia: false, generated: true },
  generatedCoaching: { label: "Demonstração gerada · com personagens", description: "Mostre os passos simulados ao lado do Órbit e do proprietário.", requiresMedia: false, generated: true },
  board: { label: "Quadro ilustrativo", description: "Modelo original com Órbit e informações em cartões.", requiresMedia: false },
};
export const STUDIO_SPEAKERS = { orbit: "Órbit", owner: "Proprietário" };
export const AVATAR_SKINS = { light: "#edb994", medium: "#bb8158", dark: "#80503b" };
export const MAX_MEDIA_BYTES = 100 * 1024 * 1024;
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_SCENES = 40;
export const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
export const MAX_DURATION = 180;
export const DEFAULT_VOICE = { uri: "", rate: 1, pitch: 1, volume: 1 };
const clamp = (value, minimum, maximum, fallback) => Number.isFinite(Number(value)) ? Math.max(minimum, Math.min(maximum, Number(value))) : fallback;
export function makeScene(kind = "custom", id = crypto.randomUUID()) {
  const type = STUDIO_SCENES[kind] ? kind : "custom";
  return { id, kind: type, layout: "board", speaker: "orbit", media: null, mediaType: "", mediaName: "", mediaSeconds: 0, title: STUDIO_SCENES[type].label, narration: "", visual: STUDIO_SCENES[type].items.join("\n"), duration: 8, audio: null, audioName: "", audioSeconds: 0 };
}
export function createBlankStudioProject() {
  return { name: "Novo roteiro", company: "Minha empresa", accent: "#45dfe9", ownerName: "Proprietário", ownerSkin: "medium", ownerShirt: "#2874c7", captions: true, voice: { ...DEFAULT_VOICE }, ownerVoice: { ...DEFAULT_VOICE }, scenes: [] };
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
  const scenes = scripts.map(([kind, narration]) => ({ ...makeScene(kind), narration, duration: 12, layout: kind === "introduction" ? "dialogue" : "coaching" }));
  scenes[0].narration = "Olá! Eu sou o Órbit. Vamos conhecer a rotina da Play Bebidas e aprender a operar o Órbita juntos?";
  scenes.splice(1, 0, { ...makeScene("custom"), title: "O proprietário entra em cena", visual: "Cadastro • Produtos • Vendas • Relatórios", speaker: "owner", layout: "dialogue", narration: "Olá, Órbit! Quero organizar minha distribuidora, registrar as vendas e acompanhar meus resultados.", duration: 10 });
  scenes.find(scene=>scene.kind==="sale").speaker="owner";
  scenes.find(scene=>scene.kind==="sale").narration="Vou adicionar duas águas e um refrigerante ao carrinho, conferir o total e registrar o pagamento via Pix.";
  scenes.find(scene=>scene.kind==="finance").layout="screen";
  return { ...createBlankStudioProject(), name: "Órbita — Um dia na Play Bebidas", company: "Play Bebidas", scenes };
}
export function normalizeStudioProject(project) {
  if (!project || !Array.isArray(project.scenes) || project.scenes.length > MAX_SCENES) throw new Error("Roteiro inválido: informe uma lista de até 40 cenas.");
  const seen = new Set();
  const scenes = project.scenes.map(scene => {
    if (!scene || typeof scene !== "object" || Array.isArray(scene)) throw new Error("Roteiro inválido: cena incompatível.");
    const id = typeof scene.id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(scene.id) && !seen.has(scene.id) ? scene.id : crypto.randomUUID();
    seen.add(id);
    const kind = STUDIO_SCENES[scene.kind] ? scene.kind : "custom";
    const audio = scene.audio instanceof Blob && scene.audio.size <= MAX_AUDIO_BYTES ? scene.audio : null;
    const layout = Object.hasOwn(STUDIO_LAYOUTS, scene.layout) ? scene.layout : "board";
    const speaker = Object.hasOwn(STUDIO_SPEAKERS, scene.speaker) ? scene.speaker : "orbit";
    const mediaType = scene.mediaType === "video" || scene.mediaType === "image" ? scene.mediaType : "";
    const media = scene.media instanceof Blob && scene.media.size > 0 && mediaType && scene.media.size <= (mediaType==="image"?MAX_IMAGE_BYTES:MAX_MEDIA_BYTES) ? scene.media : null;
    return { ...(scene.demo || STUDIO_LAYOUTS[layout]?.generated ? { demo: normalizeStudioDemo(scene.demo) } : {}), ...(scene.timeline ? { timeline: normalizeStudioTimeline(scene.timeline) } : {}), id, kind, layout, speaker, media, mediaType: media ? mediaType : "", mediaName: media ? String(scene.mediaName || "Captura").slice(0,160) : "", mediaSeconds: media && mediaType==="video" ? clamp(scene.mediaSeconds,0,MAX_DURATION,0) : 0, title: String(scene.title || "").slice(0, 100), narration: String(scene.narration || "").slice(0, 1500), visual: String(scene.visual || "").slice(0, 500), duration: clamp(scene.duration, 2, MAX_DURATION, 8), audio, audioName: audio ? String(scene.audioName || "Narração") : "", audioSeconds: audio ? clamp(scene.audioSeconds, 0, MAX_DURATION, 0) : 0 };
  });
  const normalizeVoice = voice => ({ uri: String(voice?.uri || ""), rate: clamp(voice?.rate ?? 1, .65, 1.4, 1), pitch: clamp(voice?.pitch ?? 1, .5, 1.6, 1), volume: clamp(voice?.volume ?? 1, 0, 1, 1) });
  return { ownerName: String(project.ownerName || "Proprietário").slice(0,60), ownerSkin: Object.hasOwn(AVATAR_SKINS, project.ownerSkin) ? project.ownerSkin : "medium", ownerShirt: /^#[0-9a-f]{6}$/i.test(project.ownerShirt) ? project.ownerShirt : "#2874c7", name: String(project.name || "Novo roteiro").slice(0, 100), company: String(project.company || "Minha empresa").slice(0, 80), accent: /^#[0-9a-f]{6}$/i.test(project.accent) ? project.accent : "#45dfe9", captions: project.captions !== false,
    voice: normalizeVoice(project.voice), ownerVoice: normalizeVoice(project.ownerVoice), scenes };
}
export function sceneSeconds(scene) {
  const generated = STUDIO_LAYOUTS[scene.layout]?.generated ? studioDemoDuration(scene.demo) : 0;
  if (scene.timeline) {
    const t = scene.timeline;
    return Math.min(MAX_DURATION, Math.max(scene.duration, generated,
      scene.audio && t.mode === "scene" ? t.audioOffset + sceneAudioWindow(scene).duration : 0,
      scene.media && scene.mediaType === "video" && STUDIO_LAYOUTS[scene.layout]?.requiresMedia ? sceneVideoWindow(scene).duration : 0,
      ...t.cues.map(cue => cue.end)));
  }
  return Math.max(scene.duration, generated, scene.audio ? Math.min(MAX_DURATION, scene.audioSeconds + .4) : 0, scene.media && scene.mediaType==="video" && STUDIO_LAYOUTS[scene.layout]?.requiresMedia ? scene.mediaSeconds : 0);
}
export function moveStudioScene(scenes, id, offset) {
  const index = scenes.findIndex(scene => scene.id === id), next = index + offset;
  if (index < 0 || next < 0 || next >= scenes.length) return scenes;
  const result = [...scenes]; [result[index], result[next]] = [result[next], result[index]]; return result;
}
/** Remove only explicit scene IDs. Preserve the active scene if possible,
 * otherwise advance to the nearest remaining scene in the original order. */
export function removeStudioScenes(scenes, ids, currentId, excludedIds = []) {
  const removed = new Set(ids);
  const remaining = scenes.filter(item => !removed.has(item.id));
  const remainingIds = new Set(remaining.map(item => item.id));
  const currentIndex = scenes.findIndex(item => item.id === currentId);
  const selectedId = remainingIds.has(currentId) ? currentId
    : (scenes.slice(Math.max(0, currentIndex + 1)).find(item => remainingIds.has(item.id))
      || remaining.at(-1))?.id || "";
  return { scenes: remaining, selectedId, excludedIds: excludedIds.filter(id => remainingIds.has(id)), removedCount: scenes.length - remaining.length };
}
export function portableStudioProject(project) {
  return { ...project, scenes: project.scenes.map(({ audio: _audio, audioName: _audioName, audioSeconds: _audioSeconds, media: _media, mediaName: _mediaName, mediaType: _mediaType, mediaSeconds: _mediaSeconds, ...scene }) => scene) };
}
export function formatStudioTime(seconds) {
  const n = Math.ceil(seconds); return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}

export function studioVoiceFor(project, scene) {
  return (scene?.speaker === "owner" ? project.ownerVoice : project.voice) || DEFAULT_VOICE;
}
export function sceneNeedsMedia(scene) {
  return !!STUDIO_LAYOUTS[scene.layout]?.requiresMedia && !scene.media;
}
export function containStudioMedia(sourceWidth, sourceHeight, x, y, width, height) {
  if (!(sourceWidth > 0 && sourceHeight > 0 && width > 0 && height > 0)) return null;
  const scale = Math.min(width/sourceWidth,height/sourceHeight);
  const w=sourceWidth*scale,h=sourceHeight*scale;
  return {x:x+(width-w)/2,y:y+(height-h)/2,width:w,height:h};
}

// Export selection is independent from the currently edited scene. New scenes
// are included by default and the original storyboard order is preserved.
export function studioExportScenes(scenes, excludedIds = [], scope = "all", currentId) {
  if(scope==="scene")return scenes.filter(scene=>scene.id===currentId);
  if(scope==="selection"){
    const excluded=new Set(excludedIds);
    return scenes.filter(scene=>!excluded.has(scene.id));
  }
  return [...scenes];
}
