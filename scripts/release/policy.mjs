import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
export const root = "packages/zudo-text-ui";
export const json = (file) => JSON.parse(readFileSync(file));
export const manifest = json(root + "/package.json");
export const name = "@takazudo/zudo-text-ui";
export const fixture = "ztui-disposable-tooling-fixture";
export const repo = "Takazudo/zudo-text-ui";
export const registry = "https://registry.npmjs.org";
export const hash = (data, algorithm = "sha256", format = "hex") =>
  createHash(algorithm).update(data).digest(format);
export const inventory = [
  "LICENSE",
  "NOTICE.txt",
  "README.md",
  "package.json",
  "dist/style.css",
  ...["index", "mock", "contract"].flatMap((x) => ["dist/" + x + ".js", "dist/" + x + ".d.ts"]),
].sort();

function stable(v) {
  assert.equal(typeof v, "string");
  assert.match(v, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
  const parts = v.split(".").map(Number);
  assert.ok(parts.every(Number.isSafeInteger));
  return parts;
}
export function release(pkg) {
  assert.equal(pkg.name, name);
  assert.equal(pkg.private, false, "Incomplete or private package");
  stable(pkg.version);
  assert.notEqual(pkg.version, "0.0.0");
  for (const file of ["src/index.ts", "src/contract.ts", "src/mock.ts"]) {
    assert.ok(statSync(root + "/" + file).size);
    assert.doesNotMatch(
      readFileSync(root + "/" + file, "utf8"),
      /Disposable tooling fixture|fixtures\/tooling/,
    );
  }
  assert.ok(readFileSync("CHANGELOG.md", "utf8").includes("## " + pkg.version + "\n"));
}
export function metadata(pkg, synthetic = false) {
  assert.equal(pkg.name, synthetic ? fixture : name);
  assert.equal(pkg.license, "MIT");
  assert.equal(pkg.type, "module");
  assert.deepEqual(pkg.peerDependencies, { react: "^19.0.0", "react-dom": "^19.0.0" });
  assert.deepEqual(pkg.repository, {
    type: "git",
    url: "git+https://github.com/" + repo + ".git",
    directory: root,
  });
  assert.deepEqual(pkg.publishConfig, { access: "public", registry });
  for (const key of Object.keys(pkg))
    assert.ok(
      [
        "name",
        "version",
        "private",
        "description",
        "license",
        "type",
        "repository",
        "publishConfig",
        "files",
        "sideEffects",
        "peerDependencies",
        "exports",
      ].includes(key),
      "unexpected field " + key,
    );
  if (synthetic) assert.equal(pkg.private, true);
  else release(pkg);
}
export function available(doc, version) {
  const next = stable(version);
  assert.equal(doc.name, name);
  const previous = doc["dist-tags"].latest;
  stable(previous);
  assert.ok(Object.hasOwn(doc.versions, previous));
  assert.ok(
    !Object.hasOwn(doc.versions, version) && !Object.hasOwn(doc.time ?? {}, version),
    "already published",
  );
  for (const v of Object.keys(doc.versions)) {
    const prior = stable(v);
    const i = next.findIndex((x, i) => x !== prior[i]);
    assert.ok(i >= 0 && next[i] > prior[i], "version must increase");
  }
  const integrity = doc.versions[previous].dist.integrity;
  assert.match(integrity, /^sha512-[A-Za-z0-9+/]{86}==$/);
  return { previous, integrity };
}
