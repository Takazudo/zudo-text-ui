# zudo-text-ui

Portable React writing workspace, under construction. MIT licensed.

The single planned package is `@takazudo/zudo-text-ui`. Its manifest is deliberately private at
`0.0.0`. This checkout builds **only** a disposable packaging fixture. There is no usable
application, release or production service here yet.

## Development

Use Linux with Git, Python 3, Node 26.15.0 and pnpm 12.29.0 (see mise.toml).

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install --with-deps --only-shell chromium
pnpm verify
```

Run `pnpm dev:mock` for the fixture page. Run `pnpm build` before `pnpm pack:check`.
The latter makes a temporary archive named for the fixture, checks its inventory, installs it
in a temporary directory outside the checkout and exercises its declarations and runtime.
It needs read access to the public npm registry. `FULL=1 pnpm e2e` adds visual stability checks.

## Planned integration

Consumers will supply React and React DOM 19, import the compiled stylesheet at
`@takazudo/zudo-text-ui/style.css` and mount the root export `ZudoTextApp` with a stable
`host` prop. The contract subpath will expose `BackendAPI` and `ZudoTextHost`.
The mock subpath will expose `createMockAdapter()` returning `{api, controls}` and
`createMockHost()`. The host supplies capabilities, platform, lifecycle, boot information,
service ports and the typed backend. See [contributing](CONTRIBUTING.md) and [releases](RELEASE.md).
