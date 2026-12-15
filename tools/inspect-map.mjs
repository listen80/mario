/**
 * 探查指定地图 PNG 的调色板与 16px 网格主色（调试用）。
 * 用法：node tools/inspect-map.mjs [png]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = process.argv[2] || path.join(ROOT, "docs/ref/SMB-1-1-map.png");
const buf = fs.readFileSync(file);
const png = PNG.sync.read(buf);
const { width, height, data } = png;
console.log(`size: ${width}×${height}  cols=${width / 16} rows=${height / 16}`);

// 统计全图颜色频次（量化到 8 级以合并抗锯齿）
const freq = new Map();
const idx = (x, y) => (y * width + x) * 4;
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = idx(x, y);
    const r = data[i] & 0xf8, g = data[i + 1] & 0xf8, b = data[i + 2] & 0xf8;
    const key = `${r},${g},${b}`;
    freq.set(key, (freq.get(key) || 0) + 1);
  }
}
const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24);
console.log("\nTop colors (r,g,b : count):");
for (const [k, v] of top) console.log(`  ${k}  ${v}`);

// 逐格主色（取格内中位数近似：采样中心 8×8 平均）
const cols = Math.floor(width / 16);
const rows = Math.floor(height / 16);
console.log("\nCell dominant RGB (row,col):");
for (let ry = 0; ry < rows; ry++) {
  const line = [];
  for (let cx = 0; cx < cols; cx++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = ry * 16 + 4; y < ry * 16 + 12; y++) {
      for (let x = cx * 16 + 4; x < cx * 16 + 12; x++) {
        const i = idx(x, y);
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
    }
    line.push(`${Math.round(r / n)},${Math.round(g / n)},${Math.round(b / n)}`);
  }
  console.log(`r${ry}: ` + line.join(" | "));
}
