---
name: l-release
description: Prepare an explicitly owner-requested zudo-text-ui release round.
---

Read RELEASE.md and CONTRIBUTING.md in full. Preserve all arguments and narrow scope.
Stop without explicit owner request, completed product integration, confirmed first-use
setup, stable public history and access. Never perform first publication.

1. Fetch origin. Search tracking records, branches, open PRs, Actions, artifacts and npm
   for this repository and destination first. Resume existing work via l-release-recover.
   For a new round record the RELEASE.md ledger including exact main and develop SHAs and
   last verified delivery per target. Reconcile all release/npm-N branches and ledger
   generations in order, including deleted branches and any legacy release/npm claim.
   Stop on gaps, conflicts or unknown ownership. A missing branch never proves completion.
   Mark a generation verified only after confirming delivery (or recorded skip), sync and
   no active jobs or PRs, or after documented owner abandonment with no pending work,
   uncertain publication or active PRs or jobs. Retain prior refs and ledger history.
   For a fresh explicit ship request use the next consecutive generation (starting at 1).
   Record the owner identity and unique owner request link with the snapshots. Atomically
   create refs/heads/release/npm-N at frozen main using create-only GitHub ref creation.
   On collision re-read the winner and ledger. Only resume the exact same verified owner
   and request using its recorded snapshots. Stop on foreign or ambiguous claims. Never
   skip a contested generation, overwrite a ref or start another round for the same request.
2. Show git log mainSHA..developSHA and proposed contents. Stop on unauthorized extras.
   Start at frozen main and git merge --no-ff the recorded develop SHA, never a moving tip.
   Run l-release-audit against delivered contents. Decide and record skip per target.
   Repair gaps on this branch only. Choose stable semver by combined compatibility above
   all public versions. Regenerate lock, build, derived docs and notes per RELEASE.md.
3. Run every preparation gate there. Open the release PR to main. Repeat audit on actual
   final diff and every bot or base change. Require fresh independent review, checks and
   foundation success for current head and base. Block stale, missing or skipped results.
   Only with integration authority use a normal merge commit. Record accepted protected
   main SHA and require its Verify push success. Stop if main moves.
4. Follow RELEASE.md for the exact rehearsal, evidence, explicit owner approval and separate
   owner-only publication dispatch, in order, only for a deliverable target. Verify latest,
   integrity, provenance, clean public install and changed exports. Record each result.
   Sync accepted main into current develop through a reviewed PR preserving concurrent work.
   Verify ancestry and checks. Leave unresolved rounds open for l-release-recover.

Use scripts/agent-workflows/round.mjs as a decision checklist. Map freeze to the remote
find and create-if-absent operations above, check ready against live PR evidence, and use
resume only after accepted SHA verification. Its requestOwner step requires the full
owner dispatch procedure. It never grants authorization.
