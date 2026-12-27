---
name: l-release-recover
description: Recover one interrupted release by PR, run ID or version.
---

Read RELEASE.md. Reconstruct its ledger from remote refs, PR history, exact check attempts,
artifacts and npm integrity, latest and provenance. Preserve original request, target,
version, permissions and owner gates. Stop on conflicting provenance or missing access.
Re-query unknown registry status once then park if uncertain. Never move tags or republish.

Resume only incomplete steps. For sync-only failure retry only the reviewed sync to current
develop. For transient local checks retry once at unchanged base and head. Never rerun an
Actions attempt. Require fresh owner dispatch and approval per RELEASE.md for confirmed
absent versions after repair. If already published verify only. Changes require new tests,
audit and reviewed PR, a corrective PR after merge and separate new release for corrections.
Log each outcome and blocker. Never infer approval from a prior attempt.
