import { defineConfig } from "vite-plus";
export default defineConfig({
  build: {
    outDir: "fixtures/tooling/dist",
    lib: {
      entry: ["index", "mock", "contract"]
        .map((x) => "fixtures/tooling/src/" + x + ".ts")
        .map((path) => (path.endsWith("index.ts") ? "fixtures/tooling/index.js" : path)),
      formats: ["es"],
      fileName: (_format, name) => name + ".js",
      cssFileName: "style",
    },
    rolldownOptions: { external: [/^react(?:-dom)?(?:\/|$)/] },
  },
});
