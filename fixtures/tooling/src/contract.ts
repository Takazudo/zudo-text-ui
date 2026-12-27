export interface BackendAPI {
  readLabel(): string;
}
export interface ZudoTextHost {
  readonly backend: BackendAPI;
  readonly capabilities: { readonly editable: boolean };
  readonly platform: "browser";
  readonly lifecycle: { dispose(): void };
  readonly boot: { readonly locale: string };
  readonly services: { announce(message: string): void };
}
