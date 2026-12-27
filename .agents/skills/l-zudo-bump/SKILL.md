---
name: l-zudo-bump
description: Plan reviewed @takazudo dependency updates without releasing.
---

Run node scripts/agent-workflows/resolve-bumps.mjs [all | exact package names] [--json]
[--dry-run]. Default is planning. Show the complete plan and its digest for explicit approval.
Only then repeat the same filters with --apply --approved=<reviewed SHA-256 digest>.
Use the digest from the approved output. Never auto-approve a fresh resolution. On mismatch
stop and request review of a new plan. Dry-run overrides every write, install, copy, commit and generated update.
When invoked by l-deps-bump use its existing inventory and plan once.

Read published notes and compare package diffs for consumer impact. Check peers separately,
review catalog, override, template and generated entries, ZUDO_DEPS_PINS.md and vendored
resources even with no manifest changes. Ask before graduation or resolving stale tags.
Coordinate related versions and adapt consumers and generated pins after approval only.
At every affected lock root use its pinned manager, refresh lock then frozen install,
run its tests, build and package checks (here pnpm verify and actionlint). Record previous
and new versions, reasons, tests and unresolved changes. No release or publication.
