import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const packageDirectory = resolve("node_modules/@sherpaw/speaker-identification/dist");
const source = resolve(packageDirectory, "prebuilt/speaker-embedding.wasm");
const target = resolve(packageDirectory, "speaker-embedding.wasm");

if (!existsSync(source)) {
  throw new Error("Não encontrei o runtime WASM do modelo de voz. Execute npm ci e tente novamente.");
}
copyFileSync(source, target);
