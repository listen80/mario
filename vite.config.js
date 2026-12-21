import { defineConfig } from "vite";

/**
 * 打包配置（本地开发仍可走 `tools/static-server.mjs` + importmap 的零构建链路）。
 * - `npm run dev:vite`：Vite 开发服务器，按需编译 ESM；
 * - `npm run build`：产物输出到 `docs/`，相对路径引用，可直接作为 GitHub Pages 的 /docs 源；
 * - `npm run preview`：本地预览构建产物。
 *
 * 构建时 melonjs 由 Vite 打包进产物（ESM bundle），无需运行时访问 node_modules；
 * 因此剥离源码里仅供零构建开发使用的 importmap 映射。
 */
const stripImportmap = {
  name: "strip-dev-importmap",
  transformIndexHtml(html) {
    return html.replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, "");
  },
};

export default defineConfig({
  root: ".",
  base: "./",
  plugins: [stripImportmap],
  build: {
    outDir: "docs",
    // docs/ 下还保留了已提交的 ref/ 参考素材，构建时不要整体清空
    emptyOutDir: false,
    assetsInlineLimit: 0,
  },
  server: {
    port: 3000,
    open: false,
  },
});
