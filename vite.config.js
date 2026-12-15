import { defineConfig } from "vite";

/**
 * 可选打包配置（默认启动仍走 `tools/static-server.mjs` + importmap 的零构建链路）。
 * - `npm run dev:vite`：Vite 开发服务器，按需编译 ESM；
 * - `npm run build`：产物输出到 `dist/`，相对路径引用，可直接静态托管；
 * - `npm run preview`：本地预览构建产物。
 */
export default defineConfig({
  root: ".",
  base: "./",
  build: {
    outDir: "dist",
    assetsInlineLimit: 0,
  },
  server: {
    port: 3000,
    open: false,
  },
});
