/**
 * 输出地图的紧凑 ASCII 分类网格（调试定位对象列位用）。
 * 用法：node tools/detect-ascii.mjs [png] [rowStart] [rowEnd]
 * 图例：. 天空  C 云  G 管道/山丘绿  ? 问号橙  o 金币金  # 棕(砖/地/敌人)  T 城堡青  X 黑  o 其他
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TILE = 16;
const src = process.argv[2] || path.join(ROOT, "docs/ref/SMB-1-1-map.png");
const r0 = Number(process.argv[3] ?? 8);
const r1 = Number(process.argv[4] ?? 13);

const png = PNG.sync.read(fs.readFileSync(src));
const { width, height, data } = png;
const cols = Math.floor(width / TILE);

function meanCell(col, row) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = 4; y < 12; y++) {
    for (let x = 4; x < 12; x++) {
      const sx = col * TILE + x, sy = row * TILE + y;
      if (sx >= width || sy >= height) continue;
      const i = (sy * width + sx) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    }
  }
  return [r / n, g / n, b / n];
}

function classify([r, g, b]) {
  if (r < 30 && g < 30 && b < 30) return "X";
  if (r > 225 && g > 225 && b > 225) return "C";
  if (b > 200 && r > 100 && g > 100) return ".";
  if (g > 100 && r < 120 && b < 120) return "G";
  if (r > 180 && g > 90 && g < 175 && b < 95) return "?";
  if (r > 140 && g > 120 && b < 105) return "o";
  if (b > 80 && Math.abs(g - b) < 40 && r < 120) return "T";
  if (r > g && g > b) return "#";
  return "?";
}

// 列号标尺（每 8 列标一个）
let ruler = "    ";
for (let c = 0; c < cols; c++) ruler += c % 8 === 0 ? String(Math.floor(c / 8)) : " ";
console.log(ruler);
for (let row = r0; row <= r1; row++) {
  let line = `r${row}: `;
  for (let c = 0; c < cols; c++) line += classify(meanCell(c, row));
  console.log(line);
}
