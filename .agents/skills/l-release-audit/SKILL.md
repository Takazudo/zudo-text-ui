---
name: l-release-audit
description: Audit release scope and documentation read-only before or after preparation.
---

Read RELEASE.md and CONTRIBUTING.md. Do not write, fetch into the checkout or dispatch.
Resolve the requested PR or snapshots, prior verified npm provenance commit and archive
inventory using read-only evidence. Compare git diff --name-status and actual diff from
that commit to candidate, including generated contents and all bot changes. Report missing
baseline or uncertain evidence as blocking. Check scope against the request.

For each affected target map public exports, types, defaults, peer requirements, styles,
migrations and compatibility to root and package READMEs, each maintained language guide,
examples, templates, notices, skills and package changelogs (here CHANGELOG.md). Report
path and evidence, gap, reason, suggested correction, test and publication or skip decision.
Explain inapplicable surfaces. Never require unrelated pages. Compare again after edits.
