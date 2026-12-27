import test from "node:test";
import assert from "node:assert/strict";
import {
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
  cpSync,
  mkdirSync,
  symlinkSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, names } from "./check.mjs";
import { inventory, plan } from "./resolve-bumps.mjs";
import { audit, composite } from "./deps.mjs";
import { freeze, ready, resume } from "./round.mjs";
import { inventory as archive } from "../release/policy.mjs";

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(), "contract-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
const read = (file) => readFileSync(file, "utf8");
const write = (dir, file, text) => writeFileSync(join(dir, file), text);

test("regular local entries, legacy mapping and nested imports", (t) => {
  const dir = temp(t);
  for (const file of ["AGENTS.md", "CLAUDE.md", ".agents", ".claude", ".grok"])
    cpSync(file, join(dir, file), { recursive: true });
  check(dir);
  assert.equal(names.length, 5);
  for (let i = 0; i < 2; i++) {
    check(dir, true);
    check(dir);
  }
  const alias = ".claude/skills/l-make-release/SKILL.md";
  assert.match(read(join(dir, alias)), /\.agents\/skills\/l-release\/SKILL.md/);
  write(dir, alias, "missing $ARGUMENTS");
  assert.throws(() => check(dir));
  check(dir, true);
  mkdirSync(join(dir, "child"));
  const both = [".", "child"];
  assert.throws(() => check(dir, false, both));
  write(dir, "child/CLAUDE.md", "@AGENTS.md\n");
  write(dir, "child/AGENTS.md", "@CLAUDE.md\n");
  assert.throws(() => check(dir, false, both));
  write(dir, "child/AGENTS.md", "Only local rules.");
  check(dir, false, both);
  write(dir, "child/CLAUDE.md", "@AGENTS.md\nOnly local rules.");
  assert.throws(() => check(dir, false, both));
  rmSync(join(dir, ".agents/skills/l-release/SKILL.md"));
  assert.throws(() => check(dir, true));
});
test("docs and package isolation", () => {
  const internal = /agent-workflows|\.agents|SKILL.md|CLAUDE.md/;
  for (const file of [
    "README.md",
    "packages/zudo-text-ui/README.md",
    "fixtures/tooling/index.html",
  ])
    assert.doesNotMatch(read(file), internal);
  for (const path of archive) assert.doesNotMatch(path, internal);
});
function fixture(t) {
  const dir = temp(t);
  write(dir, "pnpm-lock.yaml", "lock");
  write(dir, "pnpm-workspace.yaml", "catalog:\n  a: 1.0.0");
  write(dir, "ZUDO_DEPS_PINS.md", "unchanged");
  const deps = Object.fromEntries(
    [
      "workspace:*",
      "npm:a@1",
      "catalog:",
      "file:../a",
      "link:a",
      "git+https://example.org",
      "https://example.org",
      "latest",
      "*",
    ].map((v, i) => ["@takazudo/x" + i, v]),
  );
  write(
    dir,
    "package.json",
    JSON.stringify({
      dependencies: { "@takazudo/a": "^1.0.0", ...deps },
      peerDependencies: { "@takazudo/a": "*" },
    }),
  );
  for (const folder of ["docs", "templates", "fixtures", "nested", "dist"]) {
    mkdirSync(join(dir, folder));
    write(dir, folder + "/package-lock.json", "lock");
    write(
      dir,
      folder + "/package.json",
      JSON.stringify({
        devDependencies: { "@takazudo/b": "~1.2.0-next.9", "@takazudo/a": "1.0.0" },
      }),
    );
  }
  write(dir, "nested/.git", "checkout");
  symlinkSync(join(dir, "docs"), join(dir, "linked"));
  return dir;
}
const registry = () => ({
  "dist-tags": { latest: "1.2.0", next: "1.2.0-next.9" },
  versions: { "1.2.0": {}, "1.2.0-next.9": {}, "1.2.0-next.10": {}, "1.3.0-next.11": {} },
});
function snapshot(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile())
    .map((x) => [x.parentPath, x.name, read(join(x.parentPath, x.name))]);
}
test("stable, same line, stale tag, graduation and independent roots", async (t) => {
  const dir = fixture(t),
    before = snapshot(dir);
  const result = await plan(inventory(dir), ["--apply", "--dry-run", "--json"], registry);
  assert.equal(result.roots.length, 2);
  assert.deepEqual(result.changes.map((c) => c.next).sort(), ["1.2.0", "^1.2.0", "~1.2.0-next.10"]);
  assert.match(result.changes.find((c) => c.name.endsWith("/b")).reason, /stale.*graduation/);
  assert.equal(result.review.filter((x) => x.kind === "preserve").length, 9);
  for (const kind of ["catalog", "peerDependencies", "template", "generated pins"])
    assert(result.review.some((x) => x.kind === kind));
  assert.deepEqual(snapshot(dir), before);
  await assert.rejects(
    plan(inventory(dir), ["--apply"], (name) =>
      name.endsWith("/a") ? registry() : Promise.reject(Error("lookup")),
    ),
  );
  assert.deepEqual(snapshot(dir), before);
  const reviewed = await plan(inventory(dir), ["@takazudo/a"], registry);
  await plan(inventory(dir), ["@takazudo/a", "--apply", "--approved=" + reviewed.digest], registry);
  assert.equal(JSON.parse(read(join(dir, "package.json"))).dependencies["@takazudo/a"], "^1.2.0");
  assert.match(read(join(dir, "docs/package.json")), /next.9/);
  assert.match(read(join(dir, "templates/package.json")), /"1.0.0"/);
});
test("composite resolves once and distinguishes errors from findings", async (t) => {
  const dir = fixture(t),
    before = snapshot(dir),
    calls = [];
  const report = (total) => () => ({
    status: total ? 1 : 0,
    stdout: JSON.stringify({ metadata: { vulnerabilities: { total } } }),
  });
  const result = await composite(inventory(dir), report(1), (name) => {
    calls.push(name);
    return registry();
  });
  assert.deepEqual(calls.sort(), ["@takazudo/a", "@takazudo/b"]);
  for (const root of result.firstParty.roots) {
    assert.equal(result.before.find((x) => x.dir === root.dir).total, 1);
    assert.equal(audit(root, report(0)).total, 0);
    assert.throws(() => audit(root, () => ({ status: 1, stdout: '{"error":"registry"}' })));
  }
  assert.deepEqual(snapshot(dir), before);
});
test("pnpm age policy", () => {
  const config = read("pnpm-workspace.yaml");
  assert.match(
    config,
    /minimumReleaseAge: 1440\nminimumReleaseAgeExclude:\n  - '@takazudo\/\*'\n$/,
  );
  const minutes = Number(config.match(/minimumReleaseAge: (\d+)/)[1]);
  const prefix = config.split("'")[1].slice(0, -1);
  const allowed = (name, hours) => name.startsWith(prefix) || hours * 60 >= minutes;
  assert(allowed("@takazudo/new", 1));
  for (const name of ["@other/new", "create-new", "create-zudo"]) assert(!allowed(name, 1));
  assert(allowed("normal", 25));
});
test("actual Verify and protected manual dispatch routing", () => {
  const yaml = (name) => read(".github/workflows/" + name + ".yml");
  const verify = yaml("verify");
  assert.match(verify, /on:\n  pull_request:\n  push:\n    branches: \[main, develop\]/);
  assert.match(verify, /github.ref == 'refs\/heads\/main' \|\| github.base_ref == 'main'/);
  assert.match(verify, /foundation:\n    if: always\(\)\n    needs: \[checks\]/);
  assert.match(verify, /\.result == "success"/);
  assert.doesNotMatch(verify, /publish|labels|title|paths:|id-token/);
  for (const file of ["rehearse", "publish-zudo-text-ui"]) {
    const doc = yaml(file);
    assert.match(doc, /on:\n  workflow_dispatch:/);
    assert.doesNotMatch(doc, /pull_request:|push:|schedule:/);
    assert.match(doc, /github.ref == 'refs\/heads\/main'/);
    assert.match(doc, /github.actor == 'Takazudo'/);
  }
});
test("freeze coalesces and evidence expires on either ref", async () => {
  const records = new Map();
  const store = {
    history: () => [...records.values()],
    createIfAbsent(key, value) {
      if (!records.has(key)) records.set(key, value);
      return records.get(key);
    },
  };
  const [a, b] = await Promise.all(
    ["first", "later"].map((develop) =>
      freeze(store, "repo", "npm", { owner: "owner", request: "round-1", main: "base", develop }),
    ),
  );
  assert.equal(a, b);
  assert.equal(a.develop, "first");
  const pr = { target: "main", head: "one", base: "base" };
  const evidence = { ...pr, reviewed: true, full: true, checks: "success", foundation: "success" };
  assert(ready(pr, evidence));
  for (const head of ["feature", "sync"])
    assert(!ready({ ...pr, target: "develop", head }, { ...evidence, head }));
  for (const change of [{ head: "bot" }, { base: "new" }, { checks: "skipped" }, { full: false }])
    assert(!ready(pr, { ...evidence, ...change }));
  assert(ready({ ...pr, head: "bot" }, { ...evidence, head: "bot" }));
});
test("interruption never resends verified targets", async () => {
  const sent = [],
    states = { one: "absent", two: "absent" };
  const inspect = (x) => states[x];
  const writer = (x) => {
    sent.push(x);
    states[x] = "verified";
  };
  const targets = Object.keys(states);
  await assert.rejects(
    resume(targets, inspect, (x) => {
      if (x === "two") throw Error("interrupted");
      writer(x);
    }),
  );
  states.two = "unknown";
  await assert.rejects(resume(targets, inspect, writer));
  states.two = "absent";
  await resume(targets, inspect, writer);
  assert.deepEqual(sent, targets);
});

test("third-party candidates exclude majors, stale latest cannot downgrade", async (t) => {
  const dir = temp(t);
  write(dir, "pnpm-lock.yaml", "lock");
  write(
    dir,
    "package.json",
    JSON.stringify({ dependencies: { other: "~1.0.0", "@takazudo/a": "2.0.0" } }),
  );
  const result = await composite(
    inventory(dir),
    () => ({ status: 0, stdout: JSON.stringify({ metadata: { vulnerabilities: { total: 0 } } }) }),
    () => ({ "dist-tags": { latest: "1.2.0" }, versions: { "1.2.0": {}, "2.0.0": {} } }),
  );
  assert.equal(result.firstParty.changes.length, 0);
  assert.equal(result.candidates[0].next, "~1.2.0");
});

test("approval binds filters, manifest bytes and resolved changes before any write", async (t) => {
  const dir = fixture(t);
  const before = snapshot(dir);
  const reviewed = await plan(inventory(dir), ["--json"], registry);
  const approved = "--approved=" + reviewed.digest;
  const drift = (name) =>
    name.endsWith("/a")
      ? { "dist-tags": { latest: "2.0.0" }, versions: { "2.0.0": {} } }
      : registry();
  for (const args of [[], [approved, approved], ["--approved=bad"], [approved, "@takazudo/a"]])
    await assert.rejects(plan(inventory(dir), ["--apply", ...args], registry), /approval/);
  await assert.rejects(plan(inventory(dir), ["--apply", approved], drift), /approval/);
  assert.deepEqual(snapshot(dir), before);
  write(dir, "docs/package.json", read(join(dir, "docs/package.json")) + "\n");
  const changed = snapshot(dir);
  await assert.rejects(plan(inventory(dir), ["--apply", approved], registry), /approval/);
  assert.deepEqual(snapshot(dir), changed);
});

test("retained claims advance only after verified completion or abandonment", async () => {
  const refs = new Map();
  const store = {
    history: () => [...refs.values()],
    createIfAbsent(key, value) {
      if (!refs.has(key)) refs.set(key, value);
      return refs.get(key);
    },
  };
  const claim = (request, owner = "owner") =>
    freeze(store, "repo", "npm", {
      owner,
      request,
      main: "base-" + request,
      develop: "tip-" + request,
    });
  const first = await claim("one");
  await assert.rejects(claim("two"), /foreign/);
  await assert.rejects(claim("one", "foreign"), /foreign/);
  first.state = "completed";
  await assert.rejects(claim("two"), /unverified/);
  first.verified = true;
  await assert.rejects(claim("one"), /reused/);
  const second = await claim("two");
  assert.equal(second.generation, 2);
  assert.equal(refs.get("repo/npm-1"), first);
  second.state = "abandoned";
  await assert.rejects(claim("three"), /unverified/);
  second.verified = true;
  const race = await Promise.allSettled([claim("three"), claim("other")]);
  assert.deepEqual(
    race.map((r) => r.status),
    ["fulfilled", "rejected"],
  );
  assert.equal(refs.size, 3);
  assert.equal(refs.get("repo/npm-3").request, "three");
});

test("hidden registrations cannot shadow canonical names or aliases", (t) => {
  const dir = temp(t);
  for (const file of ["AGENTS.md", "CLAUDE.md", ".agents", ".claude", ".grok"])
    cpSync(file, join(dir, file), { recursive: true });
  for (const client of ["codex", "agents", "claude", "grok"]) {
    const folder = join(dir, "." + client, "skills", "hidden");
    mkdirSync(folder, { recursive: true });
    const set = (field) =>
      write(folder, "SKILL.md", "---\r\ndescription: hidden\r\n" + field + "\r\n---\r\nbody");
    for (const field of [
      "name: l-release",
      "'name': 'l-release-audit' # comment",
      '"name": "l-make-release"',
    ]) {
      set(field);
      assert.throws(() => check(dir), /duplicate/);
    }
    for (const field of [
      "name: >-\n  l-release",
      "name: other\nname: l-release",
      "{name: l-release}",
    ]) {
      set(field);
      assert.throws(() => check(dir));
    }
    set("name: unrelated-" + client);
    check(dir);
  }
});
