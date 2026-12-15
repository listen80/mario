/**
 * 从 mario.png 裁出指定区域并放大，供人工核对装饰 / 角色帧矩形。
 * 用法：node tools/zoom-region.mjs <x> <y> <w> <h> <scale> <out.png>
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const [xS, yS, wS, hS, scaleS, out] = process.argv.slice(2);
const x = Number(xS), y = Number(yS), w = Number(wS), h = Number(hS), scale = Number(scaleS) || 3;

const src = PNG.sync.read(readFileSync(join(ROOT, "assets/sprites/mario.png")));
const outPng = new PNG({ width: w * scale, height: h * scale });
for (let py = 0; py < h * scale; py++) {
  for (let px = 0; px < w * scale; px++) {
    const sx = x + Math.floor(px / scale);
    const sy = y + Math.floor(py / scale);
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
