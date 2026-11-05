import { readdir } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
async function check(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const file = new URL(e.name + (e.isDirectory() ? "/" : ""), dir);
    if (e.isDirectory()) await check(file);
    else if (e.name.endsWith(".js"))
      execFileSync(process.execPath, ["--check", fileURLToPath(file)], {
        stdio: "inherit",
      });
  }
}
await check(new URL("../src/", import.meta.url));
