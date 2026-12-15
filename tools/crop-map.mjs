/**
 * 把地图（干净横条或复合图）切成若干纵向段并放大，供人工逐格核对布局。
 * 用法：node tools/crop-map.mjs [png] [colsPerChunk] [scale] [topY] [cropH]
 *   topY  起始行 px（复合图主帧纵向偏移；默认 0）
 *   cropH 裁剪高度 px（默认 240，0 = 到底）
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = process.argv[2] || path.join(ROOT, "docs/ref/SMB-1-1-map.png");
const colsPer = Number(process.argv[3] || 56);
const scale = Number(process.argv[4] || 2);
const topY = Number(process.argv[5] || 0);
const cropHArg = Number(process.argv[6] || 240);
const TILE = 16;

const png = PNG.sync.read(fs.readFileSync(src));
const { width, height, data } = png;
const cropH = cropHArg > 0 ? Math.min(height - topY, cropHArg) : height - topY;
const cols = Math.floor(width / TILE);
const outDir = path.join(ROOT, "docs", "ref", "decoded");
fs.mkdirSync(outDir, { recursive: true });

const chunks = Math.ceil(cols / colsPer);
for (let c = 0; c < chunks; c++) {
  const c0 = c * colsPer;
  const c1 = Math.min(cols, c0 + colsPer);
  const w = (c1 - c0) * TILE;
  const nw = w * scale, nh = cropH * scale;
  const out = new PNG({ width: nw, height: nh });
  for (let y = 0; y < cropH; y++) {
    for (let x = 0; x < w; x++) {
      const sx = c0 * TILE + x;
      const sy = topY + y;
      const si = (sy * width + sx) * 4;
      for (let sy2 = 0; sy2 < scale; sy2++) {
        for (let sxx = 0; sxx < scale; sxx++) {
          const di = ((y * scale + sy2) * nw + x * scale + sxx) * 4;
          out.data[di] = data[si];
          out.data[di + 1] = data[si + 1];
          out.data[di + 2] = data[si + 2];
          out.data[di + 3] = 255;
        }
      }
    }
  }
  const name = `${path.basename(src, ".png")}-y${topY}-chunk${c + 1}-c${c0}-${c1}.png`;
  fs.writeFileSync(path.join(outDir, name), PNG.sync.write(out));
  console.log("saved", name, `${nw}×${nh}`);
}
