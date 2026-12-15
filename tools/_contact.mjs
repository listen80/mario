/** 临时联系表：把给定框裁到一张图，核对是否完整（按框尺寸自适应，不裁切）。 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = PNG.sync.read(readFileSync(join(ROOT, "assets/sprites/mario.png")));
const boxes = JSON.parse(process.argv[2]);
const SCALE = 2;
const PAD = 6;
const cellW = Math.max(...boxes.map((b) => b.w)) * SCALE + PAD * 2;
const cellH = Math.max(...boxes.map((b) => b.h)) * SCALE + PAD * 2;
const out = new PNG({ width: boxes.length * cellW, height: cellH });

boxes.forEach((b, i) => {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0; x < b.w; x++) {
      const si = ((b.y + y) * src.width + (b.x + x)) << 2;
      for (let dy = 0; dy < SCALE; dy++) {
        for (let dx = 0; dx < SCALE; dx++) {
          const pi = ((y * SCALE + dy + PAD) * out.width + (i * cellW + PAD + x * SCALE + dx)) << 2;
          out.data[pi] = src.data[si];
          out.data[pi + 1] = src.data[si + 1];
          out.data[pi + 2] = src.data[si + 2];
          out.data[pi + 3] = src.data[si + 3];
        }
      }
    }
  }
});

writeFileSync(join(ROOT, "tools", "_contact.png"), PNG.sync.write(out));
boxes.forEach((b, i) => console.log(`[${i}] x=${b.x} y=${b.y} w=${b.w} h=${b.h}`));
