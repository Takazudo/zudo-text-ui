import { spawnSync } from "node:child_process";
import { inventory, plan, thirdParty } from "./resolve-bumps.mjs";

export function audit({ manager, dir }, run = spawnSync) {
  const args = {
    pnpm: ["audit", "--json"],
    npm: ["audit", "--json"],
    yarn: ["npm", "audit", "--all", "--recursive", "--json"],
    bun: ["audit", "--json"],
  }[manager];
  if (!args) throw Error("unsupported manager " + manager);
  const { status, stdout, error } = run(manager, args, {
    cwd: dir,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  if (error) throw error;
  const report = JSON.parse(stdout);
  const counts = report.metadata?.vulnerabilities;
  if (report.error || !counts || ![0, 1].includes(status))
    throw Error("unverified audit at " + dir);
  const total = counts.total ?? Object.values(counts).reduce((a, b) => a + b, 0);
  if (!Number.isInteger(total) || total < 0 || (status !== 0 && !total))
    throw Error("invalid advisory status");
  return { dir, total, report };
}
export async function composite(scan, run, lookup) {
  const before = scan.roots.map((root) => audit(root, run));
  const firstParty = await plan(scan, ["--dry-run"], lookup);
  return { before, firstParty, candidates: await thirdParty(scan, lookup) };
}
if (import.meta.main) {
  if (process.argv.slice(2).some((a) => a !== "--dry-run")) throw Error("planning only");
  console.log(JSON.stringify(await composite(inventory()), null, 2));
}
