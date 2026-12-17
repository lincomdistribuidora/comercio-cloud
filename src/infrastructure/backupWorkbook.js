import { zipSync, strToU8 } from "fflate";
import { BACKUP_COLLECTIONS } from "../domain/backup.js";

// OOXML com células de texto explícitas evita executar fórmulas vindas dos cadastros.
const xml = (value) => Array.from(String(value)).filter(c => c.charCodeAt(0) >= 32 || ["\t","\n","\r"].includes(c)).join("")
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
const column = (index) => {
  let result = "";
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) result = String.fromCharCode(65 + (n - 1) % 26) + result;
  return result;
};
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const packageRel = "http://schemas.openxmlformats.org/package/2006/relationships";
export function createWorkbook(backup) {
  const sheets = BACKUP_COLLECTIONS.filter((name) => Array.isArray(backup.data[name]));
  const files = {};
  const add = (name, body) => { files[name] = strToU8(declaration + body); };
  add("[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`);
  add("_rels/.rels", `<Relationships xmlns="${packageRel}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  add("xl/workbook.xml", `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((name, i) => `<sheet name="${xml(name.slice(0,31))}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`);
  add("xl/_rels/workbook.xml.rels", `<Relationships xmlns="${packageRel}">${sheets.map((_, i) => `<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}</Relationships>`);
  sheets.forEach((name, i) => {
    const records = backup.data[name];
    const headers = [...new Set(records.flatMap(row => Object.keys(row)))];
    if (headers.length > 16384 || records.length > 1048575) throw Error("Dados excedem os limites do Excel.");
    const rows = [headers, ...records.map(row => headers.map(key => row[key]))];
    const content = rows.map((row, ri) => `<row r="${ri+1}">${row.map((value, ci) => {
      if (value == null) return "";
      const address = column(ci) + (ri+1);
      if (typeof value === "number" && Number.isFinite(value)) return `<c r="${address}"><v>${value}</v></c>`;
      const text = typeof value === "object" ? JSON.stringify(value) : String(value);
      return `<c r="${address}" t="inlineStr"><is><t xml:space="preserve">${xml(text.slice(0,32767))}</t></is></c>`;
    }).join("")}</row>`).join("");
    add(`xl/worksheets/sheet${i+1}.xml`, `<worksheet xmlns="${main}"><sheetData>${content}</sheetData></worksheet>`);
  });
  return zipSync(files, { level: 1 });
}
