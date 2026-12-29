import { importFileKind } from "../domain/importFileKind";
import { repository } from "./repository";
import { isFirebase } from "../infrastructure/firebase";
import { localFileStore } from "../infrastructure/localFileStore";
import { createArchive, readArchive } from "../infrastructure/backupArchive";
import { validateBackup } from "../domain/backup";
import { createWorkbook } from "../infrastructure/backupWorkbook.js";
import { firebaseMediaStore } from "../infrastructure/firebaseMediaStore.js";
/** Coordena a exportação autorizada de dados e mídias locais. */
async function authorize(tenantId) {
  await repository.assertOwner(tenantId);
}
export const backupService = {
  async create(tenantId, options) {
    await authorize(tenantId);
    const full = options.format === "json" || (options.format === "zip" && options.json !== false);
    const backup = await repository.exportBackup(tenantId, {includeSpecialized:full});
    if (full) validateBackup(backup);
    if (options.format === "xlsx")
      return { blob: new Blob([createWorkbook(backup)], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name: "orbita-dados.xlsx" };
    if (options.format === "json") {
      const blob = new Blob([JSON.stringify(backup,null,2)], {type:"application/json"});
      if (blob.size > 20 * 1024 * 1024) throw Error("JSON acima de 20 MB. Use ZIP ou solicite um backup assistido.");
      return {blob,name:"orbita-backup.json"};
    }
    if (options.format === "csv")
      options = { ...options, json: false, csv: true, includeMedia: false };
    let media = [];
    if (options.includeMedia && isFirebase) {
      media = await firebaseMediaStore.snapshot(tenantId, {maxFiles:100,maxBytes:70*1024*1024});
    } else if (options.includeMedia) media = await localFileStore.snapshot(tenantId);
    const bytes = await createArchive(backup, media, options);
    return {
      blob: new Blob([bytes], { type: "application/zip" }),
      name: options.format === "csv" ? "orbita-csv.zip" : "orbita-backup.zip",
    };
  },
  async preview(file) {
    if (file.size > 70 * 1024 * 1024) throw Error("Backup acima de 70 MB.");
    if (file.name.toLowerCase().endsWith(".zip"))
      return readArchive(new Uint8Array(await file.arrayBuffer()));
    if (file.size > 20 * 1024 * 1024) throw Error("JSON acima de 20 MB.");
    const backup = JSON.parse(await file.text());
    if (importFileKind(backup) === "legacy") {
      if (file.size > 10 * 1024 * 1024)
        throw Error("Arquivo do legado acima de 10 MB.");
      return { kind: "legacy", input: backup };
    }
    validateBackup(backup);
    return { kind: "backup", backup, media: [], mediaIncluded: false };
  },
  /** Em erro de gravação dos dados, compensa mídias para o retrato anterior. */
  async restore(tenantId, prepared) {
    if (isFirebase || ["firebase-manual","firebase-device"].includes(prepared.backup?.source?.scope)) throw Error("A restauração deste backup do Firebase exige um procedimento de importação validado. Nenhum dado foi alterado.");
    await authorize(tenantId);
    validateBackup(prepared.backup);
    const original = await repository.exportBackup(tenantId),
      previous = prepared.mediaIncluded
        ? await localFileStore.snapshot(tenantId)
        : [];
    let replaced = false;
    try {
      if (prepared.mediaIncluded) {
        await localFileStore.replace(tenantId, prepared.media);
        replaced = true;
      }
      await repository.assertOwner(tenantId);
      await repository.command(tenantId, "restoreBackup", {
        backup: prepared.backup,
        expectedRevision: original.source.revision,
      });
    } catch (error) {
      if (replaced) await localFileStore.replace(tenantId, previous);
      throw error;
    }
    return true;
  },
};


