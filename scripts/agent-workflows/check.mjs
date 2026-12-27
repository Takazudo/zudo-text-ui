import assert from "node:assert/strict";
import { lstatSync, readFileSync, writeFileSync, mkdirSync, realpathSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

export const names = [
  "l-release",
  "l-release-audit",
  "l-release-recover",
  "l-zudo-bump",
  "l-deps-bump",
];
export function check(root = ".", write = false, scopes = ["."]) {
  const path = (p) => resolve(root, p);
  function read(p) {
    assert(lstatSync(path(p)).isFile() && realpathSync(path(p)) === path(p), p);
    return readFileSync(path(p), "utf8");
  }
  for (const scope of scopes) {
    const common = read(scope + "/AGENTS.md");
    assert(common.trim() && !/^\s*@.*(?:CLAUDE|AGENTS)\.md/im.test(common));
    assert.equal(read(scope + "/CLAUDE.md"), "@AGENTS.md\n");
  }
  for (const name of [...names, "l-make-release"]) {
    const target = name === "l-make-release" ? "l-release" : name;
    const source = ".agents/skills/" + target + "/SKILL.md";
    const body = read(source);
    assert(
      body.startsWith("---\nname: " + target + "\ndescription: ") &&
        !body.includes("Read canonical source") &&
        body.length > 400,
      source,
    );
    assert(
      !lstatSync(path(".codex/skills/" + name), { throwIfNoEntry: false }),
      "duplicate " + name,
    );
    for (const client of name === target ? ["claude", "grok"] : ["agents", "claude", "grok"]) {
      const file = "." + client + "/skills/" + name + "/SKILL.md";
      const pointer = relative(dirname(file), source);
      const desc = body.split("\n")[2];
      const expected = [
        "---",
        "name: " + name,
        desc,
        "disable-model-invocation: true",
        "---",
        "",
        "Read canonical source [" + source + "](" + pointer + ") from this entry.",
        "Stop if missing. Follow it only on explicit invocation. Forward all arguments unchanged,",
        "including flags, order and quoting ($ARGUMENTS).",
        "",
      ].join("\n");
      if (write) {
        const dir = dirname(path(file));
        mkdirSync(dir, { recursive: true });
        assert.equal(realpathSync(dir), dir);
        assert(!lstatSync(path(file), { throwIfNoEntry: false })?.isSymbolicLink());
        writeFileSync(path(file), expected);
      }
      assert.equal(read(file), expected, file);
    }
  }
}
if (import.meta.main) check(".", process.argv.includes("--write"));
