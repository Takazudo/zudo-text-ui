import { execFileSync as run } from "node:child_process";
import { mkdtempSync, writeFileSync, cpSync, renameSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";
import { inventory, metadata, fixture, root, manifest, hash, json } from "./policy.mjs";

export function inspect(file, expected, synthetic = false) {
  const packed = JSON.parse(
    run(
      "python3",
      [
        "scripts/release/archive.py",
        file,
        JSON.stringify(inventory.map((x) => "package/" + x)),
        synthetic ? "fixture" : "real",
      ],
      { stdio: "pipe" },
    ),
  );
  assert.deepEqual(packed, expected);
  metadata(packed, synthetic);
  return hash(readFileSync(file));
}
export function pack(out, synthetic = false) {
  const pkg = synthetic ? { ...manifest, name: fixture } : manifest;
  metadata(pkg, synthetic);
  const staging = mkdtempSync(join(tmpdir(), "pack-"));
  try {
    const cwd = synthetic ? staging : resolve(root);
    if (synthetic) {
      for (const path of ["LICENSE", "NOTICE.txt", "README.md"])
        cpSync(root + "/" + path, cwd + "/" + path);
      cpSync("fixtures/tooling/dist", cwd + "/dist", { recursive: true });
      writeFileSync(cwd + "/package.json", JSON.stringify(pkg));
    }
    const [result] = JSON.parse(
      run("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", out], { cwd }),
    );
    const file = join(out, "candidate.tgz");
    renameSync(join(out, result.filename), file);
    const digest = inspect(file, pkg, synthetic);
    console.log(pkg.name, digest);
    return digest;
  } finally {
    rmSync(staging, { recursive: true });
  }
}
export function consume(target, pkg) {
  const env = { ...process.env };
  delete env.GH_TOKEN;
  delete env.GITHUB_TOKEN;
  const cwd = mkdtempSync(join(tmpdir(), "installed-"));
  try {
    const versions = json("package.json").devDependencies;
    const deps = ["react", "react-dom", "@types/react", "@types/react-dom"].map(
      (k) => k + "@" + versions[k],
    );
    writeFileSync(cwd + "/package.json", '{"type":"module","private":true}');
    run(
      "npm",
      [
        "install",
        "--ignore-scripts",
        "--no-audit",
        "--no-fund",
        "--registry=https://registry.npmjs.org",
        target,
        ...deps,
      ],
      { cwd, env, stdio: "inherit" },
    );
    const source = readFileSync("fixtures/consumer.mts", "utf8").replaceAll(
      "@takazudo/zudo-text-ui",
      pkg.name,
    );
    writeFileSync(cwd + "/consumer.mts", source);
    run(
      resolve("node_modules/.bin/tsc"),
      ["--ignoreConfig", "--strict", "--noEmit", "--module", "NodeNext", "consumer.mts"],
      { cwd, env, stdio: "inherit" },
    );
    run(process.execPath, ["consumer.mts"], { cwd, env, stdio: "inherit" });
  } finally {
    rmSync(cwd, { recursive: true });
  }
}
if (import.meta.main) {
  const out = mkdtempSync(join(tmpdir(), "dry-"));
  try {
    const synthetic = !process.argv.includes("--real");
    pack(out, synthetic);
    consume(join(out, "candidate.tgz"), synthetic ? { name: fixture } : manifest);
  } finally {
    rmSync(out, { recursive: true });
  }
}
