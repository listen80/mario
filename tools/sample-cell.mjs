/**
 * 采样地图指定格子的平均 RGB，用于校准 decode-map.mjs 的参考调色板。
 * 用法：node tools/sample-cell.mjs <col> <row> [png]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TILE = 16;
const col = Number(process.argv[2]);
const row = Number(process.argv[3]);
const src = process.argv[4] || path.join(ROOT, "docs/ref/SMB-1-1-map.png");

const png = PNG.sync.read(fs.readFileSync(src));
const { width, height, data } = png;

let r = 0, g = 0, b = 0, n = 0;
const mins = [255, 255, 255], maxs = [0, 0, 0];
for (let y = 0; y < TILE; y++) {
  for (let x = 0; x < TILE; x++) {
    const sx = col * TILE + x, sy = row * TILE + y;
    if (sx >= width || sy >= height) continue;
    const i = (sy * width + sx) * 4;
    r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    for (let k = 0; k < 3; k++) {
      const v = [data[i], data[i + 1], data[i + 2]][k];
      mins[k] = Math.min(mins[k], v); maxs[k] = Math.max(maxs[k], v);
    }
  }
}
console.log(`col=${col} row=${row} mean=(${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)}) min=(${mins}) max=(${maxs}) n=${n}`);
