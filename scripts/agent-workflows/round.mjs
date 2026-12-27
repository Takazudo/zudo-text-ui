// Decision support only. The caller supplies current remote evidence. No credentials or dispatch.
export async function freeze(store, repository, destination, snapshot) {
  const key = repository + "/" + destination;
  if (!snapshot.owner || !snapshot.request || !snapshot.main || !snapshot.develop)
    throw Error("incomplete round identity");
  // Read every generation, including ledger entries whose branch was auto-deleted.
  const history = await store.history(key);
  const generation = history.length + 1;
  function join(record, number) {
    if (
      record?.generation !== number ||
      record.state !== "active" ||
      record.owner !== snapshot.owner ||
      record.request !== snapshot.request ||
      !record.main ||
      !record.develop
    )
      throw Error("foreign or ambiguous claim");
    return record;
  }
  for (const [index, record] of history.entries()) {
    if (record?.generation !== index + 1) throw Error("inconsistent history");
    if (record.state === "active" && index === history.length - 1) return join(record, index + 1);
    if (
      !["completed", "abandoned"].includes(record.state) ||
      record.verified !== true ||
      !record.owner ||
      !record.request ||
      record.request === snapshot.request
    )
      throw Error("unverified or reused round");
  }
  const claim = { ...snapshot, generation, state: "active" };
  return join(await store.createIfAbsent(key + "-" + generation, claim), generation);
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
