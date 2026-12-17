import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync, strFromU8 } from "fflate";
import { createWorkbook } from "../src/infrastructure/backupWorkbook.js";
import { exportFolder } from "../src/application/folderExport.js";

const backup = { format:"orbita-backup-v1", source:{tenantId:"tenant1"}, data:{
  products:[{id:"p1",name:'=SUM(A1) & <teste>',price:12.5}], customers:[],
} };
test("Excel contém abas, números e texto sem fórmulas executáveis", () => {
  const files = unzipSync(createWorkbook(backup));
  const workbook = strFromU8(files["xl/workbook.xml"]);
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  assert.match(workbook, /name="products"/);
  assert.match(sheet, /t="inlineStr"/);
  assert.match(sheet, /=SUM\(A1\) &amp; &lt;teste&gt;/);
  assert.match(sheet, /<v>12.5<\/v>/);
  assert.doesNotMatch(sheet, /<f>/);
});
class Directory {
  dirs = new Map(); files = new Map();
  async getDirectoryHandle(name, options) {
    if (!this.dirs.has(name) && options?.create) this.dirs.set(name, new Directory());
    if (!this.dirs.has(name)) throw Error("missing");
    return this.dirs.get(name);
  }
  async getFileHandle(name, options) {
    if (!this.files.has(name) && options?.create) this.files.set(name, new Blob());
    if (!this.files.has(name)) throw Error("missing");
    return { getFile: async () => this.files.get(name), createWritable: async () => ({
      write: async value => this.files.set(name, new Blob([value])),
      close: async () => {}, abort: async () => {},
    }) };
  }
  async removeEntry(name) { this.files.delete(name); }
}
test("Pasta recebe JSON, XLSX e mídia e remove somente arquivos gerenciados", async () => {
  const folder = new Directory();
  const media = [{id:"id1",category:"products",name:"foto.jpg",type:"image/jpeg",blob:new Blob(["foto"]),status:"upload"}];
  await exportFolder(folder, backup, [{action:"product"}], media);
  const root = folder.dirs.get("orbita-tenant1");
  const json = JSON.parse(await root.files.get("dados.json").text());
  assert.equal(json.pendingOperations.length, 1);
  assert.equal(json.media.length, 1);
  assert.ok(root.files.has("dados.xlsx"));
  const photos = root.dirs.get("midias");
  photos.files.set("manual.txt", new Blob(["keep"]));
  await exportFolder(folder, backup, [], []);
  assert.deepEqual([...photos.files.keys()], ["manual.txt"]);
});
