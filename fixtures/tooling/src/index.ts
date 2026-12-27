import { createElement } from "react";
import type { ZudoTextHost } from "./contract.js";

export function ZudoTextApp({ host }: { host: ZudoTextHost }) {
  return createElement("output", { className: "tooling" }, host.backend.readLabel());
}
