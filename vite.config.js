import { defineConfig } from "vite";

/**
 * 打包配置（本地开发走 `tools/static-server.mjs` / `serve.js` + importmap 的零构建链路）。
 * - `npm run dev:vite`：Vite 开发服务器，按需编译 ESM；
 * - `npm run build`：产物输出到 `dist/`（本地构建，不入库），相对路径引用；
 * - `npm run preview`：本地预览构建产物。
 *
 * melonjs 作为外部依赖（external）：不打进业务 bundle，库文件随仓库放在 `libs/melonjs/`，
 * 由 index.html 里的 importmap 在运行时按相对路径加载。构建产物只打包游戏自身代码。
 * `tools/copy-assets.mjs` 会把 `assets/`、`libs/` 一并复制到 `dist/`。
 */
export default defineConfig({
  root: ".",
  base: "./",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: {
      // 第三方库不进 bundle，运行时由 importmap 从本地 libs/ 加载
      external: ["melonjs"],
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
