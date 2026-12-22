import test from "node:test";
import assert from "node:assert/strict";
import { developerCommands, developerPrompt, formatDeveloperDate, quoteShell } from "../src/domain/developerGuide.js";
test("commands safely interpolate branch and directory for PowerShell, Git Bash, CMD and Unix",()=>{
  const branch="dev-orbita-yuri";
  assert.match(developerCommands("powershell","D:/Area de trabalho/Órbita",branch).update,/Set-Location -LiteralPath 'D:\/Area de trabalho\/Órbita'/);
  assert.match(developerCommands("gitbash","D:\\Área de trabalho",branch).update,/cd -- '\/d\/Área de trabalho'/);
  assert.match(developerCommands("cmd","D:\\Área de trabalho",branch).update,/cd \/d "D:\\Área de trabalho"/);
  assert.match(developerCommands("mac","/Users/te'st",branch).clone,/te'"'"'st/);
  assert.throws(()=>developerCommands("linux","/tmp","main"));
  assert.throws(()=>quoteShell("C:/%PATH%","cmd"));
  assert.match(developerPrompt(branch,"Corrija checkout"),/dev-orbita-yuri/);
  assert.equal(formatDeveloperDate("2026-12-22T15:27:00Z"),"22/12/2026 12:27:00");
});
