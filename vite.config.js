import { defineConfig } from "vite";

/**
 * 打包配置（本地开发仍可走 `tools/static-server.mjs` + importmap 的零构建链路）。
 * - `npm run dev:vite`：Vite 开发服务器，按需编译 ESM；
 * - `npm run build`：产物输出到 `docs/`，相对路径引用，可直接作为 GitHub Pages 的 /docs 源；
 * - `npm run preview`：本地预览构建产物。
 *
 * melonjs 由 Vite 打包进业务 bundle（ESM），运行时不访问外部 CDN / node_modules，
 * 避免 GitHub Pages 在国内网络下因第三方 CDN 不可达而模块加载失败。
 * 源码 index.html 里的 importmap 仅服务零构建本地开发，构建时剥离。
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
