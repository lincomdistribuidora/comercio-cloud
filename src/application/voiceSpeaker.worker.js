import { loadVirtualData } from "@sherpaw/preloader";
import { createExtractor, initSpeakerIdentificationModule } from "@sherpaw/speaker-identification";

const MODEL_URL = "https://huggingface.co/moeru-ai/sherpaw-campplus-zh-en-advanced/resolve/5fc23543ac94200ae77514cf1c40596c5d70f6e8/install/bin/wasm/preload.data";
let extractor;
let initialization;

async function initialize() {
  if (initialization) return initialization;
  initialization = (async () => {
    const module = await initSpeakerIdentificationModule();
    const response = await fetch(MODEL_URL, { mode: "cors", credentials: "omit" });
    if (!response.ok) throw new Error("Não foi possível baixar o modelo local de voz.");
    const model = new Uint8Array(await response.arrayBuffer());
    loadVirtualData({ module, virtualData: { "speaker.onnx": model } });
    extractor = createExtractor(module, { model: "speaker.onnx" });
  })();
  return initialization;
}

self.addEventListener("message", async (event) => {
  const { id, type, samples, sampleRate } = event.data || {};
  try {
    if (type === "initialize") {
      await initialize();
      self.postMessage({ id, ok: true });
      return;
    }
    if (type === "extract") {
      await initialize();
      const embedding = extractor.extract(new Float32Array(samples), sampleRate);
      self.postMessage({ id, ok: true, embedding: Array.from(embedding) });
    }
  } catch (error) {
    self.postMessage({ id, ok: false, error: error?.message || "Falha no reconhecimento local." });
  }
});
