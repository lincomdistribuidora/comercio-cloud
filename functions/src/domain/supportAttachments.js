// Files are opaque downloads, never rendered or executed by the application.
export const SUPPORT_FILE_LIMIT = 20 * 1024 * 1024;
export const SUPPORT_CHUNK_SIZE = 4 * 1024 * 1024;
export const SUPPORT_FILE_TYPE = "application/octet-stream";
export const LEGACY_SUPPORT_TYPES = ["image/png","image/jpeg","image/webp","application/pdf","text/plain","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
export function validSupportName(name) {
  return typeof name === "string" && name.length > 0 && name.length <= 180 &&
    !!name.trim() && !/[\\/]/.test(name) && !Array.from(name).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) && ![".", ".."].includes(name.trim());
}
export function validSupportSize(size) {
  return Number.isSafeInteger(size) && size > 0 && size <= SUPPORT_FILE_LIMIT;
}
export function supportDisposition(name) {
  if (!validSupportName(name)) throw Error("Nome de arquivo inválido.");
  const ascii = name.replace(/[^a-zA-Z0-9._-]/g, "_") || "anexo";
  return "attachment; filename=\"" + ascii + "\"; filename*=UTF-8''" +
    encodeURIComponent(name).replace(/['()*]/g, value => "%" + value.charCodeAt(0).toString(16).toUpperCase());
}
export function supportChunk(size, offset) {
  if (!validSupportSize(size) || !Number.isSafeInteger(offset) || offset < 0 ||
      offset >= size || offset % SUPPORT_CHUNK_SIZE !== 0) throw Error("Intervalo do anexo inválido.");
  return { start: offset, end: Math.min(size, offset + SUPPORT_CHUNK_SIZE) - 1 };
}
