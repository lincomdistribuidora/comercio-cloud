let worker;
let sequence = 0;
const pending = new Map();

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./voiceSpeaker.worker.js", import.meta.url), { type: "module" });
  worker.addEventListener("message", ({ data }) => {
    const item = pending.get(data?.id);
    if (!item) return;
    if (data.progress) {
      item.onProgress?.(data.progress);
      return;
    }
    pending.delete(data.id);
    if (data.ok) item.resolve(data.embedding || true);
    else item.reject(new Error(data.error || "Falha no processamento de voz."));
  });
  worker.addEventListener("error", () => {
    for (const item of pending.values()) item.reject(new Error("O modelo local de voz não iniciou."));
    pending.clear();
    worker?.terminate();
    worker = null;
  });
  return worker;
}

function request(type, extra = {}, transfer = [], onProgress) {
  const instance = getWorker();
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    instance.postMessage({ id, type, ...extra }, transfer);
  });
}

export async function prepareVoiceModel(onProgress) {
  return request("initialize", {}, [], onProgress);
}

export async function extractVoiceEmbedding(blob) {
  const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!AudioContextClass) throw new Error("Este navegador não oferece processamento local de áudio.");
  const context = new AudioContextClass();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({ length: decoded.numberOfChannels }, (_, index) => decoded.getChannelData(index));
    const mono = new Float32Array(decoded.length);
    for (let i = 0; i < decoded.length; i += 1) {
      let value = 0;
      for (const channel of channels) value += channel[i] || 0;
      mono[i] = value / channels.length;
    }
    const targetRate = 16000;
    const outputLength = Math.floor(mono.length * targetRate / decoded.sampleRate);
    if (outputLength < targetRate) throw new Error("Grave ao menos um segundo de fala clara.");
    const resampled = new Float32Array(outputLength);
    for (let i = 0; i < outputLength; i += 1) {
      const position = i * decoded.sampleRate / targetRate;
      const left = Math.floor(position);
      const fraction = position - left;
      resampled[i] = mono[left] * (1 - fraction) + (mono[Math.min(left + 1, mono.length - 1)] || 0) * fraction;
    }
    const rms = Math.sqrt(resampled.reduce((total, sample) => total + sample * sample, 0) / resampled.length);
    if (rms < 0.006) throw new Error("Não detectei sua fala com clareza. Aproxime-se do microfone e tente novamente.");
    const ready = await prepareVoiceModel();
    if (!ready) throw new Error("Modelo local indisponível.");
    return await request("extract", { samples: resampled.buffer, sampleRate: targetRate }, [resampled.buffer]);
  } finally {
    await context.close();
  }
}

export function compareVoiceEmbedding(query, enrollments = []) {
  if (!Array.isArray(query) || !Array.isArray(enrollments) || enrollments.length === 0) return 0;
  const scores = enrollments.map((candidate) => {
    if (!Array.isArray(candidate) || candidate.length !== query.length) return -1;
    let dot = 0, qNorm = 0, cNorm = 0;
    for (let i = 0; i < query.length; i += 1) {
      const q = Number(query[i]), c = Number(candidate[i]);
      dot += q * c; qNorm += q * q; cNorm += c * c;
    }
    return qNorm && cNorm ? dot / Math.sqrt(qNorm * cNorm) : -1;
  });
  return Math.max(...scores);
}

export async function captureVoiceClip({ seconds = 4, onTick = () => {} } = {}) {
  if (!navigator.mediaDevices?.getUserMedia || !globalThis.MediaRecorder)
    throw new Error("A gravação local requer Chrome ou Edge atualizado e acesso HTTPS/localhost.");
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  });
  try {
    const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"].find((type) => MediaRecorder.isTypeSupported(type)) || "";
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    recorder.addEventListener("dataavailable", (event) => { if (event.data?.size) chunks.push(event.data); });
    const done = new Promise((resolve, reject) => {
      recorder.addEventListener("stop", () => resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" })), { once: true });
      recorder.addEventListener("error", () => reject(new Error("Não foi possível gravar a amostra de voz.")), { once: true });
    });
    recorder.start();
    const startedAt = Date.now();
    await new Promise((resolve) => {
      const timer = globalThis.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        onTick(Math.min(seconds, elapsed));
        if (elapsed >= seconds) { clearInterval(timer); resolve(); }
      }, 150);
    });
    recorder.stop();
    return await done;
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}
