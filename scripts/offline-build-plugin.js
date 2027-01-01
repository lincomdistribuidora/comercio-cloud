import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

// Vite can remove empty HTML-entry chunks after generateBundle. Produce the
// precache after output has been written, based only on files that actually exist.
export function offlineBuildPlugin() {
  return {
    name: "orbita-offline-shell",
    apply: "build",
    writeBundle(output, bundle) {
      const dir = resolve(output.dir || "dist");
      const assets = Object.keys(bundle).filter((name) =>
        name.startsWith("assets/") && /\.(js|css|svg|png|jpe?g|webp|woff2?)$/i.test(name) &&
        existsSync(resolve(dir, name))
      ).sort().map((name) => "/" + name);
      const original = readFileSync(resolve("public/sw.js"), "utf8");
      const manifest = readFileSync(resolve("public/workspace-manifest.js"), "utf8");
      const id = createHash("sha256").update(assets.join("\n")).update(original).update(manifest).digest("hex").slice(0, 16);
      const source = original.replace("__ORBITA_BUILD_ID__", id)
        .replace("/*__ORBITA_ASSETS__*/ []", JSON.stringify(assets));
      writeFileSync(resolve(dir, "sw.js"), source);
    },
  };
}
