import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { resolve } from "node:path";

// O identificador muda a cada build e permite ao navegador instalar o novo shell.
export function offlineBuildPlugin() {
  return {
    name: "orbita-offline-shell",
    apply: "build",
    writeBundle(options) {
      const output = options.dir || resolve("dist");
      mkdirSync(resolve(output, "vendedor"), { recursive: true });
      copyFileSync(resolve(output, "index.html"), resolve(output, "vendedor/index.html"));
    },
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter((name) =>
        name.startsWith("assets/") && /\.(js|css|svg|png|jpe?g|webp|woff2?)$/i.test(name)
      ).sort().map((name) => "/" + name);
      const id = createHash("sha256").update(assets.join("\n")).digest("hex").slice(0, 16);
      const source = readFileSync(resolve("public/sw.js"), "utf8")
        .replace("__ORBITA_BUILD_ID__", id)
        .replace("/*__ORBITA_ASSETS__*/ []", JSON.stringify(assets));
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}
