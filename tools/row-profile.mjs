/**
 * 扫描复合图每行的“非天空”像素数，定位主游玩帧所在的横向带。
 * 用法：node tools/row-profile.mjs [png]
 * 输出：每行活跃像素数，以及连续活跃行带（起/止行）。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = process.argv[2] || path.join(ROOT, "docs/ref/nesmaps/SuperMarioBrosMap2-1BG.png");
const png = PNG.sync.read(fs.readFileSync(src));
const { width, height, data } = png;

// 天空色取左上角
const sky = [data[0], data[1], data[2]];
const active = [];
for (let y = 0; y < height; y++) {
  let n = 0;
  for (let x = 0; x < width; x += 4) {
    const i = (y * width + x) * 4;
    const d = Math.abs(data[i] - sky[0]) + Math.abs(data[i + 1] - sky[1]) + Math.abs(data[i + 2] - sky[2]);
    if (d > 60) n++;
  }
  active.push(n);
}

// 连续活跃带（阈值：活跃像素 > 宽/40）
const thr = Math.floor(width / 40);
let bands = [];
let start = null;
for (let y = 0; y < height; y++) {
  if (active[y] > thr) { if (start === null) start = y; }
  else if (start !== null) { bands.push([start, y - 1]); start = null; }
}
if (start !== null) bands.push([start, height - 1]);

console.log(`size ${width}×${height} sky=${sky} thr=${thr}`);
console.log("bands:", JSON.stringify(bands));
for (let y = 0; y < height; y += 8) {
  console.log(`y=${String(y).padStart(3)} ${active[y]}`);
}
