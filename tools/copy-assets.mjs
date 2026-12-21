/**
 * 构建后把运行时素材目录拷贝到 docs/。
 *
 * Vite 只会打包被源码 import 引用的静态资源；本项目雪碧图 / 图集 JSON
 * 由 `me.loader` 在运行时按字符串路径加载，不会被自动收集，
 * 因此在 `vite build` 之后显式复制到 `docs/assets/`。
 */
import { cpSync, existsSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const src = resolve(root, "assets");
const dest = resolve(root, "docs", "assets");

if (!existsSync(src)) {
  console.warn("未找到 assets/ 目录，跳过素材拷贝");
  process.exit(0);
}

mkdirSync(dest, { recursive: true });
cpSync(src, dest, { recursive: true });
console.log("素材已拷贝到 docs/assets/");
