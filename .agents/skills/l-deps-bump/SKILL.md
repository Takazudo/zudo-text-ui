---
name: l-deps-bump
description: Combine advisory review and first and third party dependency planning.
---

Invoke node scripts/agent-workflows/deps.mjs [--dry-run] once. It inventories lock roots,
captures native advisory baselines and includes the local l-zudo-bump resolver exactly
once. Follow that skill's review steps on these results without rerunning resolution.
Dry-run ends at reporting, with no installs, file writes, copies or commits.

Check advisory IDs and published remediation versions against the affected dependency paths.
Merge those fixes with compatible third-party patch/minor candidates and the first-party
plan per lock root. Review peer ranges, co-version pins, consumer changes and remaining
risks. Stop on failed reports, network/auth errors, missing pins or ambiguous ownership.
Never force fixes, suppress findings, relax age or trust rules, add blanket overrides or
include unrelated majors. Preserve scoped exceptions. Never npm install in a pnpm workspace.

Only with explicit approval apply the reviewed edits together once per root, using the
saved plan, then install and test as in l-zudo-bump. Run the same native audit again
(pnpm audit --json here, npm audit --json for npm) and compare IDs, severity and paths.
Record old/new versions, rationale, checks, fixed and outstanding advisories and blockers.
No release is implied.
