import { createWorkbook } from "../infrastructure/backupWorkbook.js";

const safe = (value, max = 100) => String(value || "arquivo")
  .replace(/[\\/:*?"<>|]/g, "_").split("").map(c => c.charCodeAt(0) < 32 ? "_" : c).join("").replace(/^\.+/, "_").slice(0, max) || "arquivo";
const mediaName = (item) => [safe(item.category,30), safe(item.scopeId || "geral",40), safe(item.id,40), safe(item.name,100)].join("-");
async function write(directory, name, content) {
  const handle = await directory.getFileHandle(name, { create: true });
  const writer = await handle.createWritable();
  try { await writer.write(content); await writer.close(); }
  catch (error) { await writer.abort().catch(() => {}); throw error; }
}
export async function exportFolder(handle, backup, pendingOperations, media) {
  const root = await handle.getDirectoryHandle("orbita-" + safe(backup.source.tenantId), { create: true });
  const photos = await root.getDirectoryHandle("midias", { create: true });
  let previous = [];
  try {
    const file = await (await root.getFileHandle("dados.json")).getFile();
    const old = JSON.parse(await file.text());
    if (old.source?.tenantId === backup.source.tenantId && Array.isArray(old.media)) previous = old.media;
  } catch { /* Primeira exportação ou manifesto indisponível. */ }
  const manifest = [];
  for (const item of media) {
    if (!item.blob || item.status === "delete") continue;
    const name = mediaName(item);
    let exists = false;
    try {
      const file = await (await photos.getFileHandle(name)).getFile();
      exists = file.size === item.blob.size && previous.some(entry => entry.file === "midias/" + name && entry.id === item.id);
    } catch { /* Arquivo ainda não exportado. */ }
    if (!exists) await write(photos, name, item.blob);
    manifest.push({ id:item.id, category:item.category, scopeId:item.scopeId || "", name:item.name, type:item.type, file:"midias/" + name, status:item.status });
  }
  await write(root, "dados.xlsx", new Blob([createWorkbook(backup)], { type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  // O JSON é escrito por último para identificar a última exportação concluída.
  await write(root, "dados.json", JSON.stringify({ ...backup, pendingOperations, media:manifest }, null, 2));
  const retained = new Set(manifest.map(item => item.file));
  for (const entry of previous) {
    if (!entry.id || !entry.category || entry.file !== "midias/" + mediaName(entry) ||
        entry.file.includes("..") || retained.has(entry.file)) continue;
    await photos.removeEntry(entry.file.slice(7)).catch(() => {});
  }
}
