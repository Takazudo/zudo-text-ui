import assert from "node:assert/strict";
import {
  readdirSync,
  lstatSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  realpathSync,
} from "node:fs";
import { dirname, relative, resolve } from "node:path";

export const names = [
  "l-release",
  "l-release-audit",
  "l-release-recover",
  "l-zudo-bump",
  "l-deps-bump",
];
// Accept flat YAML with plain or quoted keys and names. Reject unsupported mappings
// instead of silently ignoring a possible registration (aliases, merges, flow syntax).
function declaredName(body, file) {
  const header = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(body);
  assert(header, "missing frontmatter: " + file);
  let name;
  for (const line of header[1].split(/\r?\n/)) {
    if (/^\s*(?:#.*)?$/.test(line)) continue;
    const field = /^(?:([\w-]+)|'([\w-]+)'|"([\w-]+)")\s*:\s+(.+)$/.exec(line);
    assert(field, "unsupported frontmatter: " + file);
    if ((field[1] ?? field[2] ?? field[3]) !== "name") continue;
    const scalar = /^(?:([a-z0-9-]+)|'([a-z0-9-]+)'|"([a-z0-9-]+)")(?:\s+#.*)?\s*$/.exec(field[4]);
    assert(!name && scalar, "ambiguous name: " + file);
    name = scalar[1] ?? scalar[2] ?? scalar[3];
  }
  assert(name, "missing name: " + file);
  return name;
}
function registrations(path, read) {
  for (const client of ["agents", "claude", "grok", "codex"]) {
    const dir = "." + client + "/skills";
    if (!lstatSync(path(dir), { throwIfNoEntry: false })) continue;
    assert.equal(realpathSync(path(dir)), path(dir));
    for (const entry of readdirSync(path(dir), { recursive: true, withFileTypes: true })) {
      const file = resolve(entry.parentPath, entry.name);
      assert(!entry.isSymbolicLink(), "ambiguous skill link: " + file);
      if (entry.name.toLowerCase() !== "skill.md") continue;
      const name = declaredName(read(file), file);
      if (names.includes(name) || name === "l-make-release")
        assert(
          client !== "codex" && file === path(dir + "/" + name + "/SKILL.md"),
          "duplicate " + name + " in " + file,
        );
    }
  }
}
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
  registrations(path, read);
}
if (import.meta.main) check(".", process.argv.includes("--write"));
