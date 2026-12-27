// 引擎压缩打包入口：把 node_modules 里的 melonjs 整体作为命名导出重新打包。
// 由 tools/minify-engine.mjs 调用，产物为 libs/melonjs/index.min.js（ESM）。
export * from "melonjs";
