import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { available, fixture, hash, manifest, metadata, name, repo } from "./policy.mjs";
import { checkRun, head, provenance, verifyEvidence } from "./gate.mjs";
import { inspect } from "./pack.mjs";

const sha = "1".repeat(40);
const pkg = { ...manifest, name: fixture };
test("private source cannot be released", () =>
  assert.throws(() => metadata(manifest), /private package/));
test("fixture cannot use release path", () => assert.throws(() => metadata(pkg)));
test("unexpected dependencies", () =>
  assert.throws(
    () => metadata({ ...pkg, dependencies: { internal: "workspace:*" } }, true),
    /unexpected field/,
  ));
for (const member of [
  "package/extra",
  "package/../dist/index.js",
  "link",
  "missing",
  "duplicate",
]) {
  test("reject " + member, (t) => {
    const dir = mkdtempSync(join(tmpdir(), "archive-test-"));
    t.after(() => rmSync(dir, { recursive: true }));
    const file = join(dir, "bad.tgz");
    execFileSync("python3", [
      "-c",
      `
import tarfile, sys, io
with tarfile.open(sys.argv[1],'w:gz') as t:
    mode=sys.argv[2]
    if mode!='missing':
        m=tarfile.TarInfo('package/LICENSE' if mode in ('link','duplicate') else mode)
        if mode=='link':
            m.type=tarfile.SYMTYPE
            m.linkname='elsewhere'
        m.size=1
        t.addfile(m,io.BytesIO(b'x'))
        if mode=='duplicate':
            t.addfile(m,io.BytesIO(b'y'))
`,
      file,
      member,
    ]);
    assert.throws(() => inspect(file, pkg, true), /Unexpected archive entry|Missing files/);
  });
}
test("moved or unprotected main", () => {
  head({ protected: true, commit: { sha } }, sha);
  assert.throws(() => head({ protected: true, commit: { sha } }, "a".repeat(40)), /moved/);
  assert.throws(() => head({ protected: false, commit: { sha } }, sha));
});
test("workflow identity, reruns and missing evidence", () => {
  const actor = { login: "Takazudo", id: 128233 };
  const repository = { id: 1513525400, full_name: repo };
  const run = {
    repository,
    head_repository: repository,
    path: ".github/workflows/rehearse.yml",
    event: "workflow_dispatch",
    head_branch: "main",
    head_sha: sha,
    run_attempt: 1,
    status: "completed",
    conclusion: "success",
    actor,
    triggering_actor: actor,
  };
  checkRun(run, "rehearse.yml", sha, true);
  for (const change of [
    { run_attempt: 2 },
    { actor: {} },
    { path: "other" },
    { conclusion: null },
    { head_repository: {} },
  ])
    assert.throws(() => checkRun({ ...run, ...change }, "rehearse.yml", sha, true));
  const digest = hash("test");
  const record = { digest, source: 12, prior: { previous: "0.1.0" } };
  verifyEvidence(record, record, digest);
  for (const change of [{ source: 13 }, { prior: {} }, { digest: sha }])
    assert.throws(() => verifyEvidence({ ...record, ...change }, record, digest));
  assert.throws(() => verifyEvidence(record, record, hash("other")));
});
test("known, unused version above every predecessor", () => {
  const integrity = "sha512-" + hash("test", "sha512", "base64");
  const doc = {
    name,
    "dist-tags": { latest: "0.1.0" },
    versions: { "0.1.0": { dist: { integrity } } },
  };
  assert.deepEqual(available(doc, "0.2.0"), { previous: "0.1.0", integrity });
  for (const version of ["0.1.0", "0.0.9", "1.0.0-beta"])
    assert.throws(() => available(doc, version));
  assert.throws(() => available({}, "0.1.0"));
});
test("reject a historical version even after its manifest disappears", () => {
  const doc = {
    name,
    "dist-tags": { latest: "0.1.0" },
    versions: { "0.1.0": { dist: { integrity: "sha512-" + hash("test", "sha512", "base64") } } },
    time: { "0.2.0": "2026-01-01T00:00:00.000Z" },
  };
  assert.throws(() => available(doc, "0.2.0"), /already published/);
  assert.equal(available(doc, "0.3.0").previous, "0.1.0");
});
test("provenance binds package, version, workflow, revision and archive", () => {
  const version = "0.2.0";
  const subjectName = "pkg:npm/%40takazudo/zudo-text-ui@0.2.0";
  const predicateType = "https://slsa.dev/provenance/v1";
  const workflow = {
    repository: "https://github.com/" + repo,
    ref: "refs/heads/main",
    path: ".github/workflows/publish-zudo-text-ui.yml",
  };
  const buildDefinition = {
    externalParameters: { workflow },
    resolvedDependencies: [{ digest: { gitCommit: sha } }],
  };
  const statement = {
    predicateType,
    subject: [{ name: subjectName, digest: { sha512: hash("bytes", "sha512") } }],
    predicate: { buildDefinition },
  };
  const data = () => ({
    attestations: [
      {
        predicateType,
        bundle: {
          dsseEnvelope: { payload: Buffer.from(JSON.stringify(statement)).toString("base64") },
        },
      },
    ],
  });
  const verify = () => provenance(data(), "bytes", sha, version);
  verify();
  assert.throws(() => provenance(data(), "other", sha, version));
  assert.throws(() => provenance(data(), "bytes", "wrong", version));
  assert.throws(() => provenance(data(), "bytes", sha, "0.2.1"));
  const [subject] = statement.subject;
  for (const wrong of [
    "pkg:npm/%40example/other@9.0.0",
    "pkg:npm/%40example/zudo-text-ui@0.2.0",
    "pkg:npm/%40takazudo/other@0.2.0",
    "pkg:npm/%40takazudo/zudo-text-ui@0.2.1",
    undefined,
  ]) {
    subject.name = wrong;
    assert.throws(verify);
  }
  subject.name = subjectName;
  statement.subject.push(subject);
  assert.throws(verify);
  statement.subject.pop();
  verify();
  workflow.ref = "refs/heads/other";
  assert.throws(verify);
});
