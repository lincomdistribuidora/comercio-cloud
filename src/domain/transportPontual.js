// Parser específico da exportação de itinerários do Pontual.
// Mantém a estrutura Linha > Itinerário > Vigência, sem juntar trajetos.
export const PONTUAL_FILE_LIMIT = 100 * 1024 * 1024;
export const PONTUAL_BATCH_SIZE = 15;
const XML_ENTITY = /&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi;
function xmlText(value) {
  return value.replace(XML_ENTITY, (entity) => {
    const named = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&apos;": "'" };
    if (named[entity]) return named[entity];
    const number = entity.startsWith("&#x") ? parseInt(entity.slice(3, -1), 16) : Number(entity.slice(2, -1));
    return Number.isFinite(number) && number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : entity;
  }).trim();
}
function nameFrom(block) {
  return xmlText(block.match(/<name(?:\s[^>]*)?>([^<]*)<\/name>/i)?.[1] || "");
}
export function pontualDate(value) {
  if (value === "...") return "";
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!m) throw new Error("Data de vigência inválida: " + value);
  const iso = m[3] + "-" + m[2] + "-" + m[1];
  const dt = new Date(iso + "T00:00:00Z");
  if (!Number.isFinite(dt.getTime()) || dt.toISOString().slice(0,10) !== iso) throw new Error("Data de vigência inválida: " + value);
  return iso;
}
export function normalizePontualPoint(value) {
  const parts = String(value).trim().split(",");
  if (parts.length !== 2 && parts.length !== 3) throw new Error("Coordenada inválida.");
  if (!parts.every(p => /^-?\d+(?:\.\d+)?$/.test(p))) throw new Error("Coordenada inválida.");
  const lon = Number(parts[0]), lat = Number(parts[1]);
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lon) > 180 || Math.abs(lat) > 90) throw new Error("Coordenada fora do intervalo geográfico.");
  // Altitude não faz parte da geometria viária utilizada pelo Pontual.
  return lon + "," + lat;
}
function readLeaf(block, lineCode, itineraryCode) {
  const rawName = nameFrom(block);
  const range = /^(.*?)\s+\((\.\.\.|\d{2}\/\d{2}\/\d{4})\s+-\s+(\.\.\.|\d{2}\/\d{2}\/\d{4})\)$/.exec(rawName);
  if (!range || range[1] !== itineraryCode || !lineCode) throw new Error("Estrutura de vigência não reconhecida: " + rawName);
  const startDate = pontualDate(range[2]), endDate = pontualDate(range[3]);
  if (startDate && endDate && startDate >= endDate) throw new Error("Vigência sem duração válida: " + rawName);
  const route = [...block.matchAll(/<LineString\b[^>]*>[\s\S]*?<coordinates\b[^>]*>([\s\S]*?)<\/coordinates>[\s\S]*?<\/LineString>/gi)];
  if (route.length !== 1) throw new Error("Esperado um trajeto por vigência: " + rawName);
  const coordinates = route[0][1].trim().split(/\s+/).map(normalizePontualPoint);
  if (coordinates.length < 2 || coordinates.length > 10000) throw new Error("Quantidade de coordenadas não suportada: " + rawName);
  const endpoints = {};
  for (const mark of block.matchAll(/<Placemark\b[^>]*>([\s\S]*?)<\/Placemark>/gi)) {
    const label = nameFrom(mark[1]);
    const point = mark[1].match(/<Point\b[^>]*>[\s\S]*?<coordinates\b[^>]*>([^<]+)<\/coordinates>[\s\S]*?<\/Point>/i);
    if (point && / - Ponto Inicial$/i.test(label)) endpoints.initialPoint = normalizePontualPoint(point[1]);
    if (point && / - Ponto Final$/i.test(label)) endpoints.finalPoint = normalizePontualPoint(point[1]);
  }
  if (!endpoints.initialPoint || !endpoints.finalPoint) throw new Error("Pontos inicial/final ausentes: " + rawName);
  return { lineCode, itineraryCode, startDate, endDate, coordinates, ...endpoints };
}
export function parsePontualKml(text) {
  if (typeof text !== "string" || text.length > PONTUAL_FILE_LIMIT || !/<kml\b/i.test(text) || /<!DOCTYPE|<!ENTITY/i.test(text)) throw new Error("Selecione um KML Pontual válido, de até 100 MB, sem entidades externas.");
  const stack = [], rows = [], errors = [];
  const keys = new Set();
  for (const token of text.matchAll(/<\/?Folder\b[^>]*>/gi)) {
    if (token[0][1] !== "/") {
      if (stack.length >= 3) throw new Error("O KML possui uma hierarquia diferente da exportação Pontual.");
      if (stack.length) stack.at(-1).hasChild = true;
      const contentStart = token.index + token[0].length;
      const nameEnd = text.indexOf("</name>", contentStart);
      const head = nameEnd >= contentStart && nameEnd - contentStart < 500 ? text.slice(contentStart, nameEnd + 7) : "";
      const name = nameFrom(head);
      if (!name) throw new Error("Pasta KML sem identificação.");
      stack.push({ name, contentStart, hasChild: false });
    } else {
      if (!stack.length) throw new Error("Pastas KML desequilibradas.");
      const item = stack.pop();
      if (!item.hasChild) {
        if (stack.length !== 2) throw new Error("Esperada a estrutura linha, itinerário e vigência.");
        try {
          const row = readLeaf(text.slice(item.contentStart, token.index), stack[0].name, stack[1].name);
          const key = JSON.stringify([row.lineCode, row.itineraryCode, row.startDate]);
          if (keys.has(key)) throw new Error("Vigência com início repetido: " + item.name);
          keys.add(key);
          rows.push(row);
        } catch (error) { errors.push(error.message); }
      }
    }
  }
  if (stack.length || !rows.length) throw new Error("Não foi encontrada uma exportação de itinerários Pontual completa.");
  // O catálogo é enviado em lotes e não inclui o arquivo KML bruto.
  const geometries = new Set(rows.map(row => row.coordinates.join(" ")));
  return { rows, errors, counts: { lines: new Set(rows.map(r => r.lineCode)).size, itineraries: new Set(rows.map(r => JSON.stringify([r.lineCode,r.itineraryCode]))).size, geometries: geometries.size, repeatedGeometries: rows.length-geometries.size, openEnd: rows.filter(r => !r.endDate).length, unknownStart: rows.filter(r => !r.startDate).length } };
}
