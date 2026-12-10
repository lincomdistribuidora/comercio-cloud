import { gzipSync } from "node:zlib";
import { readdir, readFile, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const distDir = path.join(root, "dist");
const outDir = path.join(root, "temp", "quality-reports");

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(async entry => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(fullPath) : [fullPath];
  }));
  return nested.flat();
}

const paths = await walk(distDir);
const assets = await Promise.all(paths.map(async filePath => {
  const content = await readFile(filePath);
  return {
    name: path.relative(distDir, filePath).replaceAll("\\", "/"),
    bytes: content.byteLength,
    gzipBytes: gzipSync(content, { level: 9 }).byteLength,
  };
}));
const total = key => assets.reduce((sum, asset) => sum + asset[key], 0);
const byExtension = extension => assets.filter(asset => asset.name.toLowerCase().endsWith(extension));
const sumAssets = (items, key) => items.reduce((sum, item) => sum + item[key], 0);
const report = {
  measuredAt: new Date().toISOString(),
  assetCount: assets.length,
  totalBytes: total("bytes"),
  totalGzipBytes: total("gzipBytes"),
  javascript: {
    assetCount: byExtension(".js").length,
    bytes: sumAssets(byExtension(".js"), "bytes"),
    gzipBytes: sumAssets(byExtension(".js"), "gzipBytes"),
  },
  styles: {
    assetCount: byExtension(".css").length,
    bytes: sumAssets(byExtension(".css"), "bytes"),
    gzipBytes: sumAssets(byExtension(".css"), "gzipBytes"),
  },
  largestAssets: [...assets].sort((a, b) => b.bytes - a.bytes).slice(0, 8),
};
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, "build-metrics.json"), JSON.stringify(report, null, 2) + "\n", "utf8");
console.log("Métricas do build registradas em temp/quality-reports/build-metrics.json");
console.log(`Total: ${report.totalBytes} bytes · gzip ${report.totalGzipBytes} bytes · ${report.assetCount} arquivos`);
