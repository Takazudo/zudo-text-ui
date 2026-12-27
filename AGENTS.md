# Contributor instructions

Read README.md, CONTRIBUTING.md and RELEASE.md. Use only public inputs and redistributable
assets. Keep work on a topic branch, preserve other work and use a PR following CONTRIBUTING.md.
Run pnpm verify and actionlint. Use non-closing issue references. Do not request reviewers,
change settings, publish, tag or deploy as part of development.

The fixture is a packaging probe, never product source. See the required integration checks
in CONTRIBUTING.md. Maintain RELEASE.md and the canonical l-release skill together.

Use Linux, Python 3 and mise.toml pins. Install with pnpm install --frozen-lockfile and
install the Playwright shell per README.md. Run pnpm build before pnpm pack:check.
Keep the archive allowlist, host boundary and private fixture unchanged for tooling work.
No dependency or product delivery is implicit. Feature and sync PRs target develop after
cutover. Only migration and reviewed release PRs target main. Use non-closing references.
Owner dispatch and explicit approval remain mandatory per RELEASE.md. First publication is
excluded.

Read .agents/skills/<name>/SKILL.md directly from the root for each explicit invocation
(Codex and Grok Build Agents Window use these sources). Apply this shared guide once.

- l-release prepares an owner-requested round (legacy l-make-release).
- l-release-audit reviews evidence without writing.
- l-release-recover resumes an interrupted delivery.
- l-zudo-bump plans first-party updates.
- l-deps-bump plans one combined dependency pass.

Regenerate Claude and Grok entries with node scripts/agent-workflows/check.mjs --write.
Run node scripts/agent-workflows/check.mjs and node --test scripts/agent-workflows/contract.test.mjs.
