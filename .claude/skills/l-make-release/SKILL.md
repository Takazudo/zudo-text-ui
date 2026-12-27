---
name: l-make-release
description: Prepare and verify an owner-requested zudo-text-ui release.
---

Read RELEASE.md and CONTRIBUTING.md. Stop without an explicit owner request or if first-use
setup, product readiness or registry history is uncertain.

1. Choose semver from public history and compatibility. Write human-readable release notes,
   update docs, notices and lockfile, run the full checks and prepare a version PR.
2. Wait for independent review, normal integration and successful foundation on protected
   main. Record the exact commit. Have the owner dispatch the read-only rehearsal.
3. Check the outside-workspace consumer, run and attempt, predecessor, artifact ID and exact
   archive SHA-256. Report them for explicit approval. Never publish from a merge or rebuild.
4. Only the owner triggers the separate npm-release OIDC job. Verify registry integrity,
   provenance and a clean public install. Follow RELEASE.md on interruptions.
