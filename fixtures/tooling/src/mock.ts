import type { BackendAPI, ZudoTextHost } from "./contract.js";

export function createMockAdapter() {
  let label = "Disposable tooling fixture";
  const api: BackendAPI = { readLabel: () => label };
  return {
    api,
    controls: {
      setLabel(value: string) {
        label = value;
      },
    },
  };
}
export function createMockHost(): ZudoTextHost {
  return {
    backend: createMockAdapter().api,
    capabilities: { editable: false },
    platform: "browser",
    lifecycle: { dispose() {} },
    boot: { locale: "en" },
    services: { announce() {} },
  };
}
