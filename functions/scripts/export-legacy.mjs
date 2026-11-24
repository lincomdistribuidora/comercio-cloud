/** Exportador somente leitura. Execute localmente com ADC ou GOOGLE_APPLICATION_CREDENTIALS. */
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore, FieldPath } from "firebase-admin/firestore";
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
const args = process.argv.slice(2),
  value = (key) => args[args.indexOf(key) + 1];
const projectId = args.includes("--project") ? value("--project") : null,
  output = args.includes("--output") ? resolve(value("--output")) : null;
if (!projectId || !output) {
  console.error(
    "Uso: node functions/scripts/export-legacy.mjs --project ID_ANTIGO --output exports/legado.json",
  );
  process.exit(1);
}
if (process.env.FIRESTORE_EMULATOR_HOST) {
  console.error(
    "FIRESTORE_EMULATOR_HOST definido. Remova a variável para exportar a produção.",
  );
  process.exit(1);
}
const startedAt = new Date().toISOString();
initializeApp({ credential: applicationDefault(), projectId });
const db = getFirestore();
/** Pagina por ID, preservando o identificador real do documento sobre eventual campo id antigo. */
async function readCollection(name) {
  const rows = [];
  let last = null;
  while (true) {
    let q = db.collection(name).orderBy(FieldPath.documentId()).limit(500);
    if (last) q = q.startAfter(last);
    const snap = await q.get();
    for (const doc of snap.docs)
      rows.push({
        ...doc.data(),
        ...(doc.data().id && doc.data().id !== doc.id
          ? { legacyEmbeddedId: String(doc.data().id) }
          : {}),
        id: doc.id,
      });
    if (snap.size < 500) break;
    last = snap.docs.at(-1);
  }
  return rows;
}
try {
  const produtos = await readCollection("produtos"),
    clientes = await readCollection("clientes"),
    vendas = await readCollection("vendas");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(
    output,
    JSON.stringify(
      {
        format: "orbita-legacy-v1",
        sourceProjectId: projectId,
        startedAt,
        exportedAt: new Date().toISOString(),
        produtos,
        clientes,
        vendas,
      },
      null,
      2,
    ),
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    `Exportação concluída: ${produtos.length} produtos, ${clientes.length} clientes e ${vendas.length} vendas. Arquivo: ${output}`,
  );
  console.log(
    "Somente leituras foram executadas. Confira os saldos e faça a exportação final sem alterações/vendas simultâneas no legado.",
  );
} catch (e) {
  console.error("Exportação falhou:", e.code || e.message);
  process.exitCode = 1;
} finally {
  await db.terminate();
}
