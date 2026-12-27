// Decision support only. The caller supplies current remote evidence. No credentials or dispatch.
export async function freeze(store, repository, destination, snapshot) {
  const key = repository + "/" + destination;
  return (await store.find(key)) ?? (await store.createIfAbsent(key, snapshot));
}
export function ready(pr, evidence) {
  return (
    pr.target === "main" &&
    pr.head === evidence.head &&
    pr.base === evidence.base &&
    !!pr.head &&
    !!pr.base &&
    evidence.reviewed === true &&
    evidence.full === true &&
    ["checks", "foundation"].every((job) => evidence[job] === "success")
  );
}
export async function resume(targets, inspect, requestOwner) {
  for (const target of targets) {
    let state = await inspect(target);
    if (state === "unknown") state = await inspect(target);
    if (state === "verified") continue;
    if (state !== "absent") throw Error("blocked delivery " + target);
    await requestOwner(target);
    if ((await inspect(target)) !== "verified") throw Error("unconfirmed delivery " + target);
  }
}
