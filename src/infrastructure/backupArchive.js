import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { validateBackup, BACKUP_COLLECTIONS } from "../domain/backup.js";
import { reportCSV } from "../domain/inventoryReports.js";
const LIMIT = 70 * 1024 * 1024;
const mediaPath = (r) =>
  "media/" +
  r.id +
  "-" +
  String(r.name)
    .replace(/[\\/:*?"<>|]/g, "_")
    .replaceAll("..", "_")
    .slice(0, 150);
async function sha(bytes) {
  const result = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(result)]
    .map((n) => n.toString(16).padStart(2, "0"))
    .join("");
}
/** ZIP guarda blobs como arquivos, nunca como base64 ou células de planilha. */
export async function createArchive(
  backup,
  media,
  { json = true, csv = true, includeMedia = false } = {},
) {
  if (!json && !csv && !includeMedia)
    throw Error("Selecione JSON, CSV ou mídias.");
  const files = {},
    manifest = {
      format: "orbita-zip-v1",
      createdAt: backup.createdAt,
      json,
      csv,
      mediaIncluded: includeMedia,
      media: [],
    };
  if (json) files["backup.json"] = strToU8(JSON.stringify(backup, null, 2));
  if (csv) {
    const tables = {},
      longTexts = [];
    function flatten(row, table, parentId, prefix = "") {
      const flat = {};
      for (const [key, value] of Object.entries(row)) {
        const field = prefix + key;
        if (Array.isArray(value)) {
          const child = (table + "_" + field).replace(/[^a-zA-Z0-9_-]/g, "_");
          tables[child] ||= [];
          value.forEach((v, index) =>
            tables[child].push({
              parentId,
              index,
              ...flatten(
                v && typeof v === "object" ? v : { value: v },
                child,
                parentId + ":" + index,
              ),
            }),
          );
        } else if (value && typeof value === "object")
          Object.assign(flat, flatten(value, table, parentId, field + "."));
        else if (typeof value === "string" && value.length > 30000) {
          let part = 0;
          for (let i = 0; i < value.length; i += 30000)
            longTexts.push({
              table,
              parentId,
              field,
              part: part++,
              text: value.slice(i, i + 30000),
            });
          flat[field] = "[texto em textos_longos.csv]";
        } else flat[field] = value;
      }
      return flat;
    }
    for (const key of BACKUP_COLLECTIONS) {
      tables[key] ||= [];
      for (const row of backup.data[key])
        tables[key].push(flatten(row, key, row.id));
    }
    if (longTexts.length) tables.textos_longos = longTexts;
    for (const [name, rows] of Object.entries(tables)) {
      const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
      files["csv/" + name + ".csv"] = strToU8(
        reportCSV(
          headers,
          rows.map((row) => headers.map((h) => row[h])),
        ),
      );
    }
  }
  if (includeMedia && media.length > 100) throw Error("Muitas mídias no ZIP (limite 100).");
  const mediaIds = new Set();
  if (includeMedia)
    for (const record of media) {
      if (!/^[a-zA-Z0-9-]{1,128}$/.test(record.id))
        throw Error("ID de mídia inválido.");
      const path = mediaPath(record);
      if (mediaIds.has(record.id) || Object.hasOwn(files,path)) throw Error("IDs de mídia repetidos; solicite backup assistido.");
      mediaIds.add(record.id);
      files[path] = new Uint8Array(await record.blob.arrayBuffer());
      if (files[path].length !== record.size) throw Error("Tamanho de mídia inconsistente.");
      const { blob: _blob, tenantId: _tenantId, ...metadata } = record;
      manifest.media.push({ ...metadata, path });
    }
  manifest.hashes = {};
  for (const [path, bytes] of Object.entries(files))
    manifest.hashes[path] = await sha(bytes);
  files["manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  if (Object.values(files).reduce((n, b) => n + b.length, 0) > LIMIT)
    throw Error("Backup excede limite local de 70 MB descompactados.");
  if (Object.keys(files).length > 150)
    throw Error("Muitas entradas no ZIP (limite 150).");
  return zipSync(files, { level: 1 });
}
/** Limita tamanho/número de entradas antes de descompactar e rejeita caminhos ambíguos. */
export async function readArchive(bytes) {
  if (bytes.length > LIMIT) throw Error("Arquivo acima de 70 MB.");
  let size = 0,
    count = 0;
  const seen = new Set();
  const files = unzipSync(bytes, {
    filter: (file) => {
      size += file.originalSize;
      count++;
      if (
        size > LIMIT ||
        count > 150 ||
        seen.has(file.name) ||
        file.name.includes("..") ||
        file.name.startsWith("/") ||
        file.name.includes("\\")
      )
        throw Error("ZIP inválido ou acima dos limites locais.");
      seen.add(file.name);
      return true;
    },
  });
  if (!files["manifest.json"] || !files["backup.json"])
    throw Error(
      "Restauração exige ZIP com JSON. CSV e mídia sozinhos não são restauráveis.",
    );
  const manifest = JSON.parse(strFromU8(files["manifest.json"]));
  if (
    manifest.format !== "orbita-zip-v1" ||
    !Array.isArray(manifest.media) ||
    manifest.media.length > 100
  )
    throw Error("Manifesto inválido.");
  if (!manifest.hashes || typeof manifest.hashes !== "object")
    throw Error("Checksums ausentes.");
  for (const path of Object.keys(manifest.hashes)) if (!Object.hasOwn(files,path) || path === "manifest.json") throw Error("Arquivo declarado ausente: " + path);
  for (const [path, bytes] of Object.entries(files)) {
    if (path === "manifest.json") continue;
    if (manifest.hashes[path] !== (await sha(bytes)))
      throw Error("Integridade do arquivo inválida: " + path);
  }
  const backup = JSON.parse(strFromU8(files["backup.json"]));
  validateBackup(backup);
  const media = manifest.media.map((r) => {
    if (
      r.path !== mediaPath(r) ||
      !files[r.path] ||
      files[r.path].length !== r.size
    )
      throw Error("Mídia ausente ou corrompida.");
    return { ...r, blob: new Blob([files[r.path]], { type: r.type }) };
  });
  if (new Set(media.map((r) => r.id)).size !== media.length)
    throw Error("IDs de mídia repetidos.");
  return { backup, media, mediaIncluded: manifest.mediaIncluded === true };
}

