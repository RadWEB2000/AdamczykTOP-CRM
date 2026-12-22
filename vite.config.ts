import { defineConfig } from "vite";
export default defineConfig({
  server: { host: "127.0.0.1", proxy: { "/api": "http://127.0.0.1:8000" } },
  esbuild: { jsx: "automatic" },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          motion: ["gsap", "lenis"],
          editor: ["react-markdown", "remark-gfm"],
        },
      },
    },
  },
});
