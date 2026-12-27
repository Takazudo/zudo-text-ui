import { createElement } from "react";
import { ZudoTextApp } from "@takazudo/zudo-text-ui";
import type { BackendAPI, ZudoTextHost } from "@takazudo/zudo-text-ui/contract";
import { createMockAdapter, createMockHost } from "@takazudo/zudo-text-ui/mock";
const host: ZudoTextHost = createMockHost();
const { api, controls } = createMockAdapter();
const backend: BackendAPI = api;
if (
  !controls ||
  !backend ||
  !host.backend ||
  !createElement(ZudoTextApp, { host }) ||
  !import.meta.resolve("@takazudo/zudo-text-ui/style.css").endsWith("/style.css")
)
  throw Error("bad exports");
