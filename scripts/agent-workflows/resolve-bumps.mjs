import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync, lstatSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";

const locks = new Map([
  ["pnpm-lock.yaml", "pnpm"],
  ["package-lock.json", "npm"],
  ["npm-shrinkwrap.json", "npm"],
  ["yarn.lock", "yarn"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
]);
const ignore =
  /^(?:\.git|\.cache|\.next|\.turbo|\.pnpm-store|node_modules|dist|build|site-build|coverage|out|test-results|playwright-report|__fixtures__|fixtures?|vendor)$/;
export function inventory(root = ".") {
  const roots = [],
    manifests = [],
    review = [];
  function walk(dir, owner, template = false) {
    const files = readdirSync(dir, { withFileTypes: true });
    if (dir !== root && files.some((f) => f.name === ".git")) return;
    const found = files.filter((f) => f.isFile() && locks.has(f.name));
    if (found.length && !template) {
      assert.equal(found.length, 1, "ambiguous lock root " + dir);
      owner = { dir, manager: locks.get(found[0].name) };
      roots.push(owner);
    }
    for (const f of files) {
      const file = join(dir, f.name);
      if (f.isDirectory() && !ignore.test(f.name))
        walk(file, owner, template || /^(templates?|examples?|generated|scaffolds?)$/.test(f.name));
      if (!f.isFile()) continue;
      if (template) {
        if (f.name === "package.json" || locks.has(f.name)) review.push({ file, kind: "template" });
        continue;
      }
      if (f.name === "pnpm-workspace.yaml") review.push({ file, kind: "catalogs and overrides" });
      if (/PINS|generated|vendored/i.test(f.name)) review.push({ file, kind: "generated pins" });
      if (f.name !== "package.json") continue;
      const raw = readFileSync(file, "utf8"),
        pkg = JSON.parse(raw);
      assert(pkg && typeof pkg === "object" && !Array.isArray(pkg), file);
      manifests.push({ file, owner, raw, pkg });
      for (const key of [
        "peerDependencies",
        "overrides",
        "resolutions",
        "pnpm",
        "catalog",
        "catalogs",
      ])
        if (pkg[key]) review.push({ file, kind: key, value: pkg[key] });
    }
  }
  walk(root);
  return { roots, manifests, review };
}

// Only complete SemVer versions, with an optional simple range prefix in manifests.
function parse(v) {
  const m =
    typeof v === "string" &&
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.-]+))?(?:\+[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*)?$/.exec(
      v,
    );
  if (!m) return;
  const pre = m[4]?.split(".") ?? [];
  if (pre.some((x) => !x || x.includes("_") || /^0\d+$/.test(x))) return;
  return { core: m.slice(1, 4), pre, v };
}
function compare(a, b) {
  for (const [left, right] of [
    [a.core, b.core],
    [a.pre, b.pre],
  ]) {
    if ((left.length === 0) !== (right.length === 0)) return left.length ? -1 : 1;
    for (let i = 0; i < Math.min(left.length, right.length); i++) {
      const x = left[i],
        y = right[i];
      if (x === y) continue;
      const n = /^\d+$/.test(x),
        m = /^\d+$/.test(y);
      if (n !== m) return n ? -1 : 1;
      return (n ? BigInt(x) < BigInt(y) : x < y) ? -1 : 1;
    }
    if (left.length !== right.length) return left.length - right.length;
  }
  return 0;
}
function select(from, doc) {
  const tags = doc["dist-tags"],
    latest = parse(tags.latest);
  assert(
    latest && !latest.pre.length && Object.hasOwn(doc.versions, latest.v),
    "invalid stable latest",
  );
  if (!from.pre.length) return [latest, "stable latest"];
  const channel = from.pre[0];
  const candidates = Object.keys(doc.versions)
    .map(parse)
    .filter((v) => v && v.core.join(".") === from.core.join(".") && v.pre[0] === channel)
    .sort(compare);
  const next = candidates.at(-1) ?? from;
  const reasons = ["same prerelease line"];
  if (tags[channel] !== next.v) reasons.push("stale or divergent tag");
  if (compare(latest, from) > 0 || Object.hasOwn(doc.versions, from.core.join(".")))
    reasons.push("graduation requires decision");
  return [next, reasons.join(", ")];
}
async function registry(name) {
  const response = await fetch("https://registry.npmjs.org/" + encodeURIComponent(name), {
    signal: AbortSignal.timeout(15000),
  });
  assert(response.ok, name + " registry " + response.status);
  const doc = await response.json();
  assert.equal(doc.name, name);
  return doc;
}
export async function plan(scan, args = [], lookup = registry) {
  const approvals = args.filter((x) => x.startsWith("--approved="));
  const filters = args.filter(
    (x) => !approvals.includes(x) && !["--apply", "--json", "--dry-run"].includes(x),
  );
  assert(
    filters.every((x) => x === "all" || /^@takazudo\/[a-z0-9._-]+$/.test(x)),
    "expected exact package name or all",
  );
  const cache = new Map(),
    changes = [],
    review = [...scan.review],
    edits = new Map();
  for (const item of scan.manifests) {
    const { file, owner } = item;
    const pkg = structuredClone(item.pkg);
    for (const section of ["dependencies", "devDependencies", "optionalDependencies"]) {
      const deps = pkg[section] ?? {};
      assert(typeof deps === "object" && !Array.isArray(deps), file);
      for (const [name, spec] of Object.entries(deps)) {
        assert.equal(typeof spec, "string");
        if (spec.startsWith("catalog:")) review.push({ file, name, kind: "catalog", spec });
        if (
          !name.startsWith("@takazudo/") ||
          (filters.length && !filters.includes("all") && !filters.includes(name))
        )
          continue;
        const prefix = /^[~^]/.exec(spec)?.[0] ?? "",
          from = parse(spec.slice(prefix.length));
        if (!from) {
          review.push({ file, name, kind: "preserve", spec });
          continue;
        }
        if (!cache.has(name)) cache.set(name, await lookup(name));
        const [to, reason] = select(from, cache.get(name));
        if (compare(to, from) <= 0) {
          review.push({ file, name, spec, kind: reason + " (no increase)" });
          continue;
        }
        const next = prefix + to.v;
        changes.push({ file, root: owner?.dir, section, name, spec, next, reason });
        deps[name] = next;
        edits.set(item, pkg);
      }
    }
  }
  const result = { roots: scan.roots, changes, review };
  const inputs = scan.manifests.map(({ file, raw }) => [file, raw]);
  const digest = createHash("sha256")
    .update(JSON.stringify({ filters, inputs, result }))
    .digest("hex");
  if (args.includes("--apply") && !args.includes("--dry-run")) {
    assert(
      approvals.length === 1 && approvals[0] === "--approved=" + digest,
      "Missing or stale approval. Review the current plan and pass its exact --approved=<digest>.",
    );

    for (const item of edits.keys()) {
      assert(item.owner, "no lock root");
      assert(lstatSync(item.file).isFile());
      assert.equal(readFileSync(item.file, "utf8"), item.raw);
    }
    for (const [{ file, raw }, pkg] of edits)
      writeFileSync(file, JSON.stringify(pkg, null, /\n([ \t]+)/.exec(raw)?.[1] ?? 2) + "\n");
  }
  return { ...result, digest };
}
if (import.meta.main) {
  const args = process.argv.slice(2);
  const result = await plan(inventory(), args);
  if (args.includes("--json")) console.log(JSON.stringify(result, null, 2));
  else console.dir(result, { depth: null });
}

// Restrict automatic third-party suggestions to published stable versions
// in the same major. For 0.x keep the minor too. Review advisories separately.
export async function thirdParty(scan, lookup = registry) {
  const cache = new Map(),
    proposals = [];
  for (const { file, owner, pkg } of scan.manifests) {
    for (const section of ["dependencies", "devDependencies", "optionalDependencies"]) {
      for (const [name, spec] of Object.entries(pkg[section] ?? {})) {
        if (name.startsWith("@takazudo/")) continue;
        const prefix = /^[~^]/.exec(spec)?.[0] ?? "",
          from = parse(spec.slice(prefix.length));
        if (!from || from.pre.length) continue;
        if (!cache.has(name)) cache.set(name, await lookup(name));
        const doc = cache.get(name);
        const [latest] = select(from, doc);
        const target = Object.keys(doc.versions)
          .map(parse)
          .filter(
            (v) =>
              v &&
              !v.pre.length &&
              v.core[0] === from.core[0] &&
              (v.core[0] !== "0" || v.core[1] === from.core[1]) &&
              compare(v, latest) <= 0 &&
              compare(v, from) > 0 &&
              !doc.versions[v.v].deprecated,
          )
          .sort(compare)
          .at(-1);
        if (target)
          proposals.push({
            file,
            root: owner?.dir,
            section,
            name,
            spec,
            next: prefix + target.v,
            reason: "patch/minor candidate pending advisory, peer and age review",
          });
      }
    }
  }
  return proposals;
}
