# Contributing

After cutover branch from current develop and open a PR to develop. Sync main back via a PR to develop. Reserve main for the routing migration and reviewed release PRs. Until develop exists hold ordinary feature integration. Include scope, non-closing issue references,
exact verification and any gaps. Keep the always-reporting foundation check and independent
technical review before integration. No account credentials or private source in CI.

## Product integration checklist

- Add the actual implementation in packages/zudo-text-ui/src. Replace the fixture targets in
  vite.config.ts, tsconfig.json, package scripts and scripts/boundary.mjs together. Source
  additions currently fail the boundary check to prevent fixture-only acceptance.
- Keep startup and workspace state in React. Inject authentication, authorization, persistence,
  sync, encryption, billing, AI and MCP execution, native IPC, network and operational behavior
  through specific typed host ports. Never add a generic RPC escape or production defaults.
- Externalize React peers. Test root imports before mounting, with no mock or test code in
  the root graph. Compile styles and assets without requiring consumer source scanning.
  Record redistribution terms in NOTICE.txt. Update the reviewed inventory deliberately.
- Keep the mock demo deterministic and offline. Replace fixture smoke and styleguide commands
  with real product checks. Add product Playwright journeys, reviewed visual baselines on main
  and rehearsal, and an installed-package browser consumer. Do not declare product readiness
  with only the tooling tests. Keep the package private until the version PR.

## Commands

Use pnpm with each of dev:mock, build, lint, typecheck, test, styleguide:check,
styleguide:build, e2e, boundary, pack:check and verify. The styleguide commands currently
typecheck the fixture and build its demonstration page. verify runs all non-interactive checks.
Run actionlint separately for workflow changes.
