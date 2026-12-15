/**
 * 扫描候选区域内非透明（alpha>0 且非洋红标记点）像素的紧包围盒。
 * 用法：node tools/scan-bounds.mjs
 * 区域写在下方 REGIONS，输出各区域 bbox 与像素数。
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const src = PNG.sync.read(readFileSync(join(ROOT, "assets/sprites/mario.png")));

const REGIONS = {
  pole: { x: 45, y: 10, w: 25, h: 185 },
  castle: { x: 150, y: 205, w: 160, h: 110 },
};

const isBg = (i) => {
  const a = src.data[i + 3];
  if (a === 0) return true;
  const r = src.data[i], g = src.data[i + 1], b = src.data[i + 2];
  return r === 255 && g === 0 && b === 255; // 洋红透明标记
};

for (const [name, r] of Object.entries(REGIONS)) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, n = 0;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = (y * src.width + x) * 4;
      if (isBg(i)) continue;
      n++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  console.log(`${name}: bbox x=${minX} y=${minY} w=${maxX - minX + 1} h=${maxY - minY + 1} px=${n}`);
}
