import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { offlineBuildPlugin } from "../scripts/offline-build-plugin.js";

test("precache do service worker ignora chunks HTML removidos pelo Vite", () => {
  const dir = mkdtempSync(join(tmpdir(), "orbita-precache-"));
  try {
    mkdirSync(join(dir, "assets"));
    writeFileSync(join(dir, "assets", "real.js"), "console.log('real')");
    offlineBuildPlugin().writeBundle({dir}, {"assets/real.js":{}, "assets/adm-empty.js":{}, "index.html":{}});
    const source = readFileSync(join(dir, "sw.js"), "utf8");
    assert.match(source, /const PRECACHE_ASSETS = \["\/assets\/real\.js"\]/);
    assert.doesNotMatch(source, /adm-empty\.js/);
    assert.doesNotMatch(source, /__ORBITA_BUILD_ID__/);
  } finally { rmSync(dir, {recursive:true,force:true}); }
});
