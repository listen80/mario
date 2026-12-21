import { defineConfig } from "vite";

/**
 * 打包配置（本地开发仍可走 `tools/static-server.mjs` + importmap 的零构建链路）。
 * - `npm run dev:vite`：Vite 开发服务器，按需编译 ESM；
 * - `npm run build`：产物输出到 `docs/`，相对路径引用，可直接作为 GitHub Pages 的 /docs 源；
 * - `npm run preview`：本地预览构建产物。
 *
 * melonjs 不打进业务 bundle：
 * - 构建时把 `melonjs` 标记为 external，产物里保留裸模块说明符 `import ... from "melonjs"`；
 * - 浏览器通过 importmap 把 `melonjs` 映射到外部 CDN 的 ESM 单文件；
 * - 源码 index.html 里的 importmap 指向本地 node_modules（仅供零构建开发），
 *   构建时由插件替换为 CDN 地址。
 */
const MELONJS_CDN =
  "https://cdn.jsdelivr.net/npm/melonjs@20.19.0/build/index.js";

const rewriteImportmap = {
  name: "rewrite-importmap-to-cdn",
  transformIndexHtml(html) {
    const cdnImportmap = `
    <script type="importmap">
      {
        "imports": {
          "melonjs": "${MELONJS_CDN}"
        }
      }
    </script>`;
    // 替换开发用的本地 node_modules importmap 为 CDN 映射；找不到则在 head 后插入
    return html.replace(
      /<script type="importmap">[\s\S]*?<\/script>\s*/,
      cdnImportmap
    );
  },
};

export default defineConfig({
  root: ".",
  base: "./",
  plugins: [rewriteImportmap],
  build: {
    outDir: "docs",
    // docs/ 下还保留了已提交的 ref/ 参考素材，构建时不要整体清空
    emptyOutDir: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      // melonjs 走外部 importmap，不打包进业务产物
      external: ["melonjs"],
    },
  },
  server: {
    port: 3000,
    open: false,
  },
});
