import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { manifest, root } from "./release/policy.mjs";

// F is deliberately limited to the disposable fixture. U must change these
// checks alongside its actual build inputs and browser suites.
assert.deepEqual(
  readdirSync(root + "/src"),
  ["README.md"],
  "Product source needs integrated coverage",
);
assert.equal(manifest.private, true);
assert.equal(manifest.version, "0.0.0");
assert.deepEqual(readdirSync("packages"), ["zudo-text-ui"]);
assert.equal(readFileSync(root + "/LICENSE", "utf8"), readFileSync("LICENSE", "utf8"));
assert.doesNotMatch(
  readFileSync("fixtures/tooling/src/index.ts", "utf8"),
  /mock|fetch\(|localStorage|process\./,
);
