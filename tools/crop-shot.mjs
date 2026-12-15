/**
 * 裁剪已保存的截图并放大，便于目检像素。
 * 用法：node tools/crop-shot.mjs <in.png> <x> <y> <w> <h> <scale> <out.png>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const [inP, xS, yS, wS, hS, scaleS, out] = process.argv.slice(2);
const x = Number(xS), y = Number(yS), w = Number(wS), h = Number(hS), scale = Number(scaleS) || 4;
const src = PNG.sync.read(readFileSync(join(ROOT, "tools", inP)));
const outPng = new PNG({ width: w * scale, height: h * scale });
for (let py = 0; py < h * scale; py++) {
  for (let px = 0; px < w * scale; px++) {
    const sx = x + Math.floor(px / scale);
    const sy = y + Math.floor(py / scale);
    if (sx >= src.width || sy >= src.height) continue;
    const si = (sy * src.width + sx) * 4;
    const di = (py * outPng.width + px) * 4;
    outPng.data[di] = src.data[si];
    outPng.data[di + 1] = src.data[si + 1];
    outPng.data[di + 2] = src.data[si + 2];
    outPng.data[di + 3] = src.data[si + 3];
  }
}
writeFileSync(join(ROOT, "tools", out), PNG.sync.write(outPng));
console.log(`写出 tools/${out} 区域 (${x},${y},${w},${h}) ×${scale}`);
