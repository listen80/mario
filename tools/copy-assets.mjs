/**
 * 构建后把运行时素材目录拷贝到 docs/。
 *
 * Vite 只会打包被源码 import 引用的静态资源；本项目雪碧图 / 图集 JSON
 * 由 `me.loader` 在运行时按字符串路径加载，不会被自动收集，
 * 因此在 `vite build` 之后显式复制到 `docs/assets/`。
 */
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const src = resolve(root, "assets");
const dest = resolve(root, "docs", "assets");

if (!existsSync(src)) {
  console.warn("未找到 assets/ 目录，跳过素材拷贝");
} else {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
  console.log("素材已拷贝到 docs/assets/");
}

// 外部依赖库（melonjs）随产物发布到 docs/libs/，运行时由 importmap 相对路径加载
const libsSrc = resolve(root, "libs");
const libsDest = resolve(root, "docs", "libs");
if (existsSync(libsSrc)) {
  rmSync(libsDest, { recursive: true, force: true });
  cpSync(libsSrc, libsDest, { recursive: true });
  console.log("外部依赖库已拷贝到 docs/libs/");
} else {
  console.warn("未找到 libs/ 目录，跳过依赖库拷贝");
}
