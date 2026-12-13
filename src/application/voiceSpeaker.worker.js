import { loadVirtualData } from "@sherpaw/preloader";
import { createExtractor, initSpeakerIdentificationModule } from "@sherpaw/speaker-identification";

const MODEL_URL = "https://huggingface.co/moeru-ai/sherpaw-campplus-zh-en-advanced/resolve/5fc23543ac94200ae77514cf1c40596c5d70f6e8/install/bin/wasm/preload.data";
let extractor;
let initialization;

async function initialize(report = () => {}) {
  if (initialization) {
    report({ message: "Modelo já carregado neste aparelho.", percent: 100 });
    return initialization;
  }
  initialization = (async () => {
    report({ message: "Carregando runtime local de voz…", percent: null });
    const module = await initSpeakerIdentificationModule();
    report({ message: "Baixando o modelo de voz para este aparelho…", percent: null });
    const response = await fetch(MODEL_URL, { mode: "cors", credentials: "omit" });
    if (!response.ok) throw new Error("Não foi possível baixar o modelo local de voz. Confira a internet e tente novamente.");
    const total = Number(response.headers.get("content-length")) || 0;
    let model;
    if (response.body?.getReader) {
      const reader = response.body.getReader();
      const parts = total ? null : [];
      const buffer = total ? new Uint8Array(total) : null;
      let loaded = 0;
      let reportedPercent = -1;
      let reportedBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (buffer) buffer.set(value, loaded);
        else parts.push(value);
        loaded += value.byteLength;
        if (total) {
          const percent = Math.min(99, Math.round(loaded / total * 100));
          if (percent > reportedPercent) {
            reportedPercent = percent;
            report({ message: "Baixando o modelo local de voz…", percent });
          }
        } else if (loaded - reportedBytes >= 1024 * 1024) {
          reportedBytes = loaded;
          report({ message: "Baixando o modelo local de voz… " + (loaded / 1048576).toFixed(0) + " MB", percent: null });
        }
      }
      if (buffer) model = buffer.subarray(0, loaded);
      else {
        model = new Uint8Array(loaded);
        let offset = 0;
        for (const part of parts) { model.set(part, offset); offset += part.byteLength; }
      }
    } else {
      model = new Uint8Array(await response.arrayBuffer());
      report({ message: "Modelo local baixado.", percent: 100 });
    }
    report({ message: "Preparando o reconhecimento neste aparelho…", percent: 99 });
    loadVirtualData({ module, virtualData: { "speaker.onnx": model } });
    extractor = createExtractor(module, { model: "speaker.onnx" });
    report({ message: "Modelo de voz pronto.", percent: 100 });
  })().catch((error) => {
    initialization = null;
    throw error;
  });
  return initialization;
}
self.addEventListener("message", async (event) => {
  const { id, type, samples, sampleRate } = event.data || {};
  try {
    if (type === "initialize") {
      await initialize((progress) => self.postMessage({ id, progress }));
      self.postMessage({ id, ok: true });
      return;
    }
    if (type === "extract") {
      await initialize();
      self.postMessage({ id, progress: { message: "Comparando a fala localmente…", percent: null } });
      const embedding = extractor.extract(new Float32Array(samples), sampleRate);
      self.postMessage({ id, ok: true, embedding: Array.from(embedding) });
    }
  } catch (error) {
    self.postMessage({ id, ok: false, error: error?.message || "Falha no reconhecimento local." });
  }
});
