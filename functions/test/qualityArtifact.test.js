import test from "node:test";
import assert from "node:assert/strict";
import { deflateRawSync } from "node:zlib";
import { readQualityArtifact } from "../src/domain/qualityArtifact.js";

function archive(report, method = 8) {
  const name = Buffer.from("development-quality-report.json");
  const raw = Buffer.from(JSON.stringify(report));
  const data = method === 8 ? deflateRawSync(raw) : raw;
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50);
  central.writeUInt16LE(method, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(raw.length, 24);
  central.writeUInt16LE(name.length, 28);
  const body = Buffer.concat([local, name, data]);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(body.length, 16);
  return Buffer.concat([body, central, name, end]);
}

test("lê relatório compactado e sem compactação", () => {
  const report = {id:"1-1", commit:"abc", checks:{}, lint:{}};
  for (const method of [0, 8]) assert.deepEqual(readQualityArtifact(archive(report, method)), report);
});
test("rejeita conteúdo inválido ou incompleto", () => {
  assert.throws(() => readQualityArtifact(Buffer.from("invalid")));
  assert.throws(() => readQualityArtifact(archive({id:"1"})));
});
