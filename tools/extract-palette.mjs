/**
 * 从 mario.png 抽样主色板（量化到 16 级通道，过滤透明像素），
 * 输出 assets/sprites/palette.json，供地形 / 道具配色对照。
 *
 * 用法：node tools/extract-palette.mjs [源图] [输出]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const SRC = process.argv[2] || join(ROOT, "assets", "sprites", "mario.png");
const OUT = process.argv[3] || join(ROOT, "assets", "sprites", "palette.json");
const TOP_N = 32;
const LEVEL = 24; // 量化步长（0~255 分约 11 级）

const buf = readFileSync(SRC);
const png = PNG.sync.read(buf);

const freq = new Map();
const q = (v) => Math.min(255, Math.max(0, Math.round(v / LEVEL) * LEVEL));

for (let i = 0; i < png.data.length; i += 4) {
  const a = png.data[i + 3];
  if (a < 128) continue; // 跳过透明背景
  const rgb = [q(png.data[i]), q(png.data[i + 1]), q(png.data[i + 2])];
  const key = rgb.join(",");
  freq.set(key, (freq.get(key) || 0) + 1);
}

const toHex = (rgb) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");

const colors = [...freq.entries()]
  .sort((a, b) => b[1] - a[1])
  .slice(0, TOP_N)
  .map(([key, count]) => {
    const rgb = key.split(",").map(Number);
    return { hex: toHex(rgb), rgb, count };
  });

const total = colors.reduce((s, c) => s + c.count, 0);
const out = {
  source: "assets/sprites/mario.png",
  quantizeLevel: LEVEL,
  colorCount: freq.size,
  colors,
  note: "量化后的主色板；透明背景已过滤。占位图形配色可参照本表。",
};
writeFileSync(OUT, JSON.stringify(out, null, 2));
console.log(`色板已写出: ${OUT}`);
console.log(`独立色 ${freq.size} 个，取前 ${TOP_N}；主色: ${colors.slice(0, 8).map((c) => c.hex).join(" ")}`);
