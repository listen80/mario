/**
 * 把 melonjs 引擎压缩打包成单文件 ESM，供根目录 index.html 的 importmap 运行时加载。
 *
 * 背景：npm 包 melonjs@20.19.0 只发布未压缩的 build/index.js（约 3.19MB），
 * GitHub Pages 不做 gzip，弱网下要十几秒甚至更久才能进入游戏。
 * 这里用仓库已安装的 rolldown 做一次打包 + 压缩（treeshake + minify），
 * 产出 libs/melonjs/index.min.js，对外仍是完整命名导出。
 *
 * 用法：node tools/minify-engine.mjs
 */
import { build } from "rolldown";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

await build({
  input: path.join(root, "tools", "engine-entry.mjs"),
  treeshake: true,
  output: {
    file: path.join(root, "libs", "melonjs", "index.min.js"),
    format: "es",
    exports: "named",
    minify: true,
    sourcemap: false,
  },
});

console.log("[minify-engine] -> libs/melonjs/index.min.js");
