import { PNG } from "pngjs";
import fs from "fs";

const png = PNG.sync.read(fs.readFileSync("assets/sprites/mario.png"));
const { width, height, data } = png;

const rects = {
  idle: [{ x: 70, y: 983, w: 36, h: 64 }],
  run: [
    { x: 165, y: 983, w: 28, h: 62 },
    { x: 206, y: 983, w: 32, h: 62 },
    { x: 255, y: 983, w: 32, h: 62 },
  ],
  jump: [{ x: 309, y: 983, w: 31, h: 56 }],
  goWalk: [
    { x: 129, y: 1314, w: 32, h: 32 },
    { x: 170, y: 1314, w: 32, h: 32 },
  ],
  goStomp: [{ x: 211, y: 1336, w: 19, h: 16 }],
};

function colored(px, py) {
  const i = (py * width + px) * 4;
  const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
  return a > 0 && !(r > 248 && g > 248 && b > 248);
}

for (const [k, list] of Object.entries(rects)) {
  list.forEach((r, i) => {
    let n = 0, minX = 999, minY = 999, maxX = -1, maxY = -1;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (colored(x, y)) {
          n++;
          minX = Math.min(minX, x); maxX = Math.max(maxX, x);
          minY = Math.min(minY, y); maxY = Math.max(maxY, y);
        }
      }
    }
    const bbox = n ? `${minX},${minY} ${maxX - minX + 1}x${maxY - minY + 1}` : "EMPTY";
    console.log(k, i, "px=" + n, "bbox=" + bbox);
  });
}
