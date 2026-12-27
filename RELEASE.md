# Releasing the workspace

Only proceed on an explicit owner request. A merge never publishes. The foundation is
intentionally ineligible. No first publication, reservation, token fallback or deployment is
part of this procedure.

## Before first use

The owner must separately establish the npm package and trusted publishing relationship.
Configure the GitHub environment **npm-release** for main only with no reviewers. Configure
the npm trusted publisher for **Takazudo/zudo-text-ui**, workflow **publish-zudo-text-ui.yml**
and environment **npm-release** on GitHub-hosted Linux. Require PRs and the GitHub Actions
foundation check on protected main, with zero required approvals and no bypass. Verify these
settings before dispatch. Never supply an npm token or grant OIDC to verification jobs.

An absent package, inaccessible registry or missing stable predecessor blocks automation.
Stop for separate owner-directed setup in these cases. The intended first real version is
0.1.0 only if registry history permits it. Do not infer availability from a 404.

## Prepare and rehearse

1. Review all changes since the latest public release. Pick a stable semver above every public
   version, checking compatibility and migration needs. Complete CONTRIBUTING.md first.
   Update package version and private flag, CHANGELOG.md (heading `## X.Y.Z`), package README,
   examples, notices and lockfile. Explain user-facing changes and migrations in plain language.
2. Run frozen install, FULL=1 pnpm verify, node --test scripts/release/*.test.mjs, actionlint
   and node scripts/release/pack.mjs --real. Inspect the exact files and test the clean install.
   Open a version PR. Require independent review and successful foundation before a normal merge.
3. Record the resulting protected main SHA. Wait for its successful Verify push run.
   The owner dispatches Rehearse on main with that SHA and version. This read-only job runs
   the full suite, packs once, validates the inventory and installs those bytes outside the
   workspace. Record its run ID, attempt 1, artifact ID, candidate.tgz SHA-256, predecessor
   version and integrity from evidence.json. Download and independently check with
   `sha256sum candidate.tgz`. Review the archive, digest and evidence with the owner.

## Publish and recover

Only after explicit approval of the exact candidate, the owner dispatches Publish zudo-text-ui
on unchanged protected main with the revision, version, rehearsal run ID, artifact ID and
archive SHA-256. The GitHub-issued read permission retrieves evidence. Validation repeats
the consumer test. Only the npm-release job has id-token write. It checks identity, current
head, prior registry state, inventory and digest again and submits the original tarball with
public access and provenance. It performs no build or dependency install.

Confirm checks latest, SHA-512 integrity and the SLSA statement's subject, workflow, ref and
commit, then installs the public version in isolation. Inspect the public provenance link and
record the result and run URLs. On an interruption, inspect the registry first. If the version
exists, never resubmit it. Resolve evidence gaps and run read-only checks again or prepare a new
version for a correction. For a missing version resolve the failure first, then obtain a fresh
owner dispatch and approval. Never rerun a workflow attempt, reuse an expired artifact or
override moved main, a changed predecessor or ambiguous evidence.

## Branch and evidence record

After cutover use the protected develop branch for integration. Keep both workflow files on
the default branch. The owner must select main explicitly for each dispatch. Every PR runs
Verify (checks and the required foundation aggregator). PRs to main and pushes to main run
the full suite. No label or title grants release authority. No site deploy is configured.

For each owner-requested round use one open tracking record per repository and npm destination.
Record the previous verified version, integrity and source commit, main and develop snapshots,
included commits, per-target audit and skip reasons, release PR and final base/head, reviews,
checks and accepted SHA. Append run links and candidate details from the steps above, owner
decision, registry observations and sync PR. Keep incomplete steps open. Never record secrets.
Merge the frozen develop commit into a branch from main with history intact. Use a merge
commit for integration and sync. Keep later develop commits for a future round. If no package
change warrants delivery, skip the version change and both dispatches.
