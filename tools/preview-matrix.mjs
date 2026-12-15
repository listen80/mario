/**
 * 把 decoded/maps/<id>.matrix.json 渲染成配色预览 PNG，便于核对分类是否正确。
 * 用法：node tools/preview-matrix.mjs <id> [out.png]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const id = process.argv[2] || "1-1";
const out = process.argv[3] || path.join(ROOT, "tools", "shots", `map-${id}.png`);

const doc = JSON.parse(
  fs.readFileSync(path.join(ROOT, "docs/ref/decoded/maps", `${id}.matrix.json`), "utf8")
);
const TILE = doc.tile;
const PAL = {
  sky: [110, 144, 255], water: [34, 34, 158], cave: [20, 20, 20],
  cloud: [248, 248, 248], ground: [208, 80, 16], brick: [120, 48, 0],
  question: [252, 152, 56], pipe: [0, 176, 0], hill: [128, 208, 16],
  coin: [210, 180, 40], castle: [23, 119, 132], enemy: [160, 100, 60],
  other: [128, 128, 128],
};

const preview = new PNG({ width: doc.cols * TILE, height: doc.rows * TILE });
for (let r = 0; r < doc.rows; r++) {
  for (let c = 0; c < doc.cols; c++) {
    const [cr, cg, cb] = PAL[doc.matrix[r][c]] || PAL.other;
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const i = ((r * TILE + y) * preview.width + c * TILE + x) * 4;
        preview.data[i] = cr; preview.data[i + 1] = cg;
        preview.data[i + 2] = cb; preview.data[i + 3] = 255;
      }
    }
  }
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, PNG.sync.write(preview));
console.log("preview:", out, `${doc.cols}×${doc.rows}`);
