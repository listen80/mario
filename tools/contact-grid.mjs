/**
 * 生成带 16px 网格线的联系表，供人工定位星 / 龟 / 道具帧矩形。
 * 输出 tools/contact-top.png（y 0–855）、tools/contact-bottom.png（y 856–1711）。
 * 用法：node tools/contact-grid.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const png = PNG.sync.read(readFileSync(join(ROOT, "assets/sprites/mario.png")));

const bands = [
  { name: "contact-top", y0: 0, y1: Math.floor(png.height / 2) },
  { name: "contact-bottom", y0: Math.floor(png.height / 2), y1: png.height },
];

for (const b of bands) {
  const h = b.y1 - b.y0;
  const out = new PNG({ width: png.width, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < png.width; x++) {
      const si = ((b.y0 + y) * png.width + x) * 4;
      const di = (y * png.width + x) * 4;
      let r = png.data[si];
      let g = png.data[si + 1];
      let bl = png.data[si + 2];
      let a = png.data[si + 3];
      // 16px 网格线
      if (x % 16 === 0 || y % 16 === 0) {
        r = 60;
        g = 60;
        bl = 60;
        a = 220;
      }
      out.data[di] = r;
      out.data[di + 1] = g;
      out.data[di + 2] = bl;
      out.data[di + 3] = a;
    }
  }
  const dest = join(ROOT, "tools", `${b.name}.png`);
  writeFileSync(dest, PNG.sync.write(out));
  console.log(`写出 ${dest}（y ${b.y0}–${b.y1}）`);
}
