import { inflateRawSync } from "node:zlib";

const MAX_REPORT = 256 * 1024;
const MAX_ARCHIVE = 2 * 1024 * 1024;

// O artifact contém somente development-quality-report.json.
export function readQualityArtifact(archive) {
  if (!Buffer.isBuffer(archive) || archive.length > MAX_ARCHIVE) throw new Error("Artifact inválido.");
  let end = -1;
  for (let i = archive.length - 22; i >= Math.max(0, archive.length - 65557); i--) {
    if (archive.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error("Arquivo ZIP inválido.");
  const entries = archive.readUInt16LE(end + 10);
  let offset = archive.readUInt32LE(end + 16);
  if (entries !== 1 || offset + 46 > end || archive.readUInt32LE(offset) !== 0x02014b50) {
    throw new Error("Conteúdo do artifact inválido.");
  }
  const method = archive.readUInt16LE(offset + 10);
  const compressed = archive.readUInt32LE(offset + 20);
  const size = archive.readUInt32LE(offset + 24);
  const nameLength = archive.readUInt16LE(offset + 28);
  const local = archive.readUInt32LE(offset + 42);
  const name = archive.toString("utf8", offset + 46, offset + 46 + nameLength);
  if (name !== "development-quality-report.json" || size > MAX_REPORT || local + 30 > offset ||
      archive.readUInt32LE(local) !== 0x04034b50 || ![0, 8].includes(method)) {
    throw new Error("Relatório do artifact inválido.");
  }
  const start = local + 30 + archive.readUInt16LE(local + 26) + archive.readUInt16LE(local + 28);
  if (start + compressed > offset) throw new Error("Dados do artifact inválidos.");
  const input = archive.subarray(start, start + compressed);
  const output = method === 8 ? inflateRawSync(input, { maxOutputLength: MAX_REPORT }) : input;
  if (output.length !== size) throw new Error("Tamanho do relatório inválido.");
  const report = JSON.parse(output.toString("utf8"));
  if (!report?.id || !report?.commit || !report?.checks || !report?.lint) throw new Error("Relatório incompleto.");
  return report;
}
