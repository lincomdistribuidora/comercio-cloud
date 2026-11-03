/** Discrimina migração de legado de restauração nativa sem misturar suas regras de gravação. */
export function importFileKind(document) {
  if (document?.format === "orbita-legacy-v1") return "legacy";
  if (document?.format === "orbita-backup-v1") return "backup";
  throw Error(
    "Arquivo não reconhecido. Use o JSON exportado do sistema antigo ou um backup da Órbita.",
  );
}
