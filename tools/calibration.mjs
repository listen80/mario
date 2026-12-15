/**
 * 帧校准辅助脚本（长期保留）：
 *  - 按指定区域裁切 PNG 便于肉眼核对；
 *  - 行/列投影切出完整角色框（窄白缝可合并）。
 *
 * 用法：
 *   node tools/calibration.mjs crop <x> <y> <w> <h> [scale]
 *   node tools/calibration.mjs bands <x> <y> <w> <h> [gap]
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = PNG.sync.read(readFileSync(join(ROOT, "assets/sprites/mario.png")));

function isBg(i) {
  if (src.data[i + 3] === 0) return true;
  return src.data[i] >= 248 && src.data[i + 1] >= 248 && src.data[i + 2] >= 248;
}

const [, , cmd, ...args] = process.argv;

if (cmd === "crop") {
  const [x, y, w, h, scale = 3] = args.map(Number);
  const out = new PNG({ width: w * scale, height: h * scale });
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const si = ((y + yy) * src.width + (x + xx)) << 2;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) {
      const pi = ((yy * scale + dy) * out.width + (xx * scale + dx)) << 2;
      out.data[pi] = src.data[si]; out.data[pi + 1] = src.data[si + 1];
      out.data[pi + 2] = src.data[si + 2]; out.data[pi + 3] = src.data[si + 3];
    }
  }
  mkdirSync(join(ROOT, "tools"), { recursive: true });
  writeFileSync(join(ROOT, "tools", "_calib-crop.png"), PNG.sync.write(out));
  console.log(`[crop] x=${x} y=${y} w=${w} h=${h} -> tools/_calib-crop.png`);
} else if (cmd === "bands") {
  const [x0, y0, w, h, gap = 5] = args.map(Number);
  const colHas = new Array(w).fill(false);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    if (!isBg(((y0 + y) * src.width + (x0 + x)) << 2)) { colHas[x] = true; break; }
  }
  const segs = [];
  let s = -1;
  for (let x = 0; x <= w; x++) {
    if (colHas[x] && s < 0) s = x;
    if ((!colHas[x] || x === w) && s >= 0) { segs.push([s, x - 1]); s = -1; }
  }
  const merged = [];
  segs.forEach((seg) => {
    const last = merged[merged.length - 1];
    if (last && seg[0] - last[1] - 1 <= gap) last[1] = seg[1];
    else merged.push(seg);
  });
  merged.forEach(([a, b]) => {
    let top = h, bottom = 0;
    for (let y = 0; y < h; y++) for (let xx = a; xx <= b; xx++) {
      if (!isBg(((y0 + y) * src.width + (x0 + xx)) << 2)) { top = Math.min(top, y); bottom = Math.max(bottom, y); break; }
    }
    console.log(`x=${x0 + a} y=${y0 + top} w=${b - a + 1} h=${bottom - top + 1}`);
  });
} else {
  console.log("unknown command");
}
