import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync, readFileSync, appendFileSync } from "node:fs";
import {
  available,
  manifest,
  metadata,
  name,
  repo,
  registry,
  inventory,
  hash,
  json,
} from "./policy.mjs";
import { pack, consume, inspect } from "./pack.mjs";

const rehearsal = "rehearse.yml";
const publish = "publish-zudo-text-ui.yml";
const workflow = (file) => ".github/workflows/" + file;
const registryURL = registry + "/@takazudo%2fzudo-text-ui";
const positive = (n) => {
  assert.ok(Number.isSafeInteger(n) && n > 0);
  return n;
};
const api = (path) => JSON.parse(execFileSync("gh", ["api", "repos/" + repo + "/" + path]));
export function checkRun(run, file, sha, completed) {
  assert.equal(run.repository.id, 1513525400);
  assert.equal(run.repository.full_name, repo);
  assert.equal(run.head_repository.id, 1513525400);
  assert.equal(run.path, workflow(file));
  assert.equal(run.event, file === "verify.yml" ? "push" : "workflow_dispatch");
  assert.equal(run.head_branch, "main");
  assert.equal(run.head_sha, sha);
  assert.equal(run.run_attempt, 1);
  assert.equal(run.status, completed ? "completed" : "in_progress");
  assert.equal(run.conclusion, completed ? "success" : null);
  if (file !== "verify.yml") {
    for (const actor of [run.actor, run.triggering_actor]) {
      assert.equal(actor.login, "Takazudo");
      assert.equal(actor.id, 128233);
    }
  }
}
export function head(main, sha) {
  assert.match(sha, /^[a-f0-9]{40}$/);
  assert.equal(main.protected, true);
  assert.equal(main.commit.sha, sha, "moved main");
}
export function context(env, submitting, request = api) {
  const sha = env.REVISION;
  const file = submitting ? publish : rehearsal;
  if (submitting) {
    assert.match(env.ARTIFACT, /^[1-9]\d*$/);
    assert.match(env.REHEARSAL, /^[1-9]\d*$/);
  }
  const current = positive(Number(env.GITHUB_RUN_ID));
  const source = submitting ? positive(Number(env.REHEARSAL)) : current;
  for (const [key, value] of Object.entries({
    REPOSITORY: repo,
    REPOSITORY_ID: "1513525400",
    REF: "refs/heads/main",
    REF_PROTECTED: "true",
    EVENT_NAME: "workflow_dispatch",
    SHA: sha,
    WORKFLOW_SHA: sha,
    WORKFLOW_REF: repo + "/" + workflow(file) + "@refs/heads/main",
    RUN_ATTEMPT: "1",
    ACTOR: "Takazudo",
    TRIGGERING_ACTOR: "Takazudo",
  })) {
    assert.equal(env["GITHUB_" + key], value, key);
  }
  head(request("branches/main"), sha);
  const validate = (id, path, done) => {
    const run = request("actions/runs/" + id);
    assert.equal(run.id, id);
    const active = request("actions/workflows/" + path);
    assert.equal(active.state, "active");
    assert.equal(run.workflow_id, positive(active.id));
    checkRun(run, path, sha, done);
    return run.workflow_id;
  };
  validate(current, file, false);
  const workflowId = validate(source, rehearsal, submitting);
  const [ci] = request(
    "actions/workflows/verify.yml/runs?branch=main&event=push&head_sha=" + sha + "&per_page=1",
  ).workflow_runs;
  checkRun(ci, "verify.yml", sha, true);
  const jobs = request("actions/runs/" + positive(ci.id) + "/attempts/1/jobs");
  assert.equal(jobs.total_count, 2);
  assert.deepEqual(jobs.jobs.map((j) => j.name).sort(), ["checks", "foundation"]);
  for (const job of jobs.jobs) assert.equal(job.conclusion, "success");
  assert.ok(
    jobs.jobs
      .find((j) => j.name === "foundation")
      .steps.some((s) => s.name === "Require every job" && s.conclusion === "success"),
  );
  const artifact = "candidate-" + source + "-1";
  if (submitting) {
    const record = request("actions/artifacts/" + positive(Number(env.ARTIFACT)));
    assert.equal(record.id, Number(env.ARTIFACT));
    assert.equal(record.name, artifact);
    assert.equal(record.expired, false);
    assert.equal(record.workflow_run.id, source);
    assert.equal(record.workflow_run.head_sha, sha);
    assert.match(record.digest, /^sha256:[a-f0-9]{64}$/);
  }
  return {
    repo,
    workflowId,
    workflow: workflow(rehearsal),
    source,
    attempt: 1,
    sha,
    artifact,
    foundation: ci.id,
  };
}
async function fetchJSON(url) {
  assert.equal(new URL(url).origin, registry);
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    headers: { "cache-control": "no-cache" },
  });
  assert.equal(response.status, 200, "unconfirmed registry state");
  return response.json();
}
export function provenance(data, bytes, sha, version) {
  const kind = "https://slsa.dev/provenance/v1";
  const entries = data.attestations.filter((a) => a.predicateType === kind);
  assert.equal(entries.length, 1);
  const statement = JSON.parse(Buffer.from(entries[0].bundle.dsseEnvelope.payload, "base64"));
  assert.equal(statement.predicateType, kind);
  assert.ok(Array.isArray(statement.subject));
  assert.equal(statement.subject.length, 1);
  assert.ok(version && typeof version === "string");
  assert.equal(statement.subject[0].name, `pkg:npm/${name.replace("@", "%40")}@${version}`);
  assert.equal(statement.subject[0].digest.sha512, hash(bytes, "sha512"));
  const build = statement.predicate.buildDefinition;
  assert.deepEqual(build.externalParameters.workflow, {
    repository: "https://github.com/" + repo,
    ref: "refs/heads/main",
    path: workflow(publish),
  });
  assert.equal(build.resolvedDependencies[0].digest.gitCommit, sha);
}
export function verifyEvidence(actual, expected, digest) {
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.equal(expected.digest, digest);
  assert.deepEqual(actual, expected);
}
async function main(env, mode) {
  const submitting = mode !== "rehearse";
  assert.ok(["rehearse", "validate", "submit", "after"].includes(mode));
  metadata(manifest);
  const { version } = manifest;
  assert.equal(version, env.VERSION);
  const out = env.CANDIDATE;
  const file = out + "/candidate.tgz";
  const evidence = out + "/evidence.json";
  if (mode === "after") {
    const bytes = readFileSync(file);
    assert.equal(hash(bytes), env.DIGEST);
    const doc = await fetchJSON(registryURL);
    assert.equal(doc.name, name);
    assert.equal(doc["dist-tags"].latest, version);
    const dist = doc.versions[version].dist;
    assert.equal(dist.integrity, "sha512-" + hash(bytes, "sha512", "base64"));
    assert.ok(dist.attestations.url.startsWith(registry + "/-/npm/v1/attestations/"));
    provenance(await fetchJSON(dist.attestations.url), bytes, env.REVISION, version);
    consume(name + "@" + version, manifest);
    return;
  }
  const digest = submitting ? inspect(file, manifest) : pack(out);
  if (mode !== "submit") consume(file, manifest);
  const prior = available(await fetchJSON(registryURL), version);
  const record = {
    ...context(env, submitting),
    name,
    version,
    digest,
    inventory,
    prior,
    consumer: "passed",
  };
  if (!submitting) {
    writeFileSync(evidence, JSON.stringify(record));
    appendFileSync(env.GITHUB_STEP_SUMMARY, JSON.stringify(record) + "\n");
  } else {
    verifyEvidence(json(evidence), record, env.DIGEST);
    head(api("branches/main"), env.REVISION);
  }
}
if (import.meta.main) await main(process.env, process.argv[2]);
