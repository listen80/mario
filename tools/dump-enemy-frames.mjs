import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const a = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/sprites/mario-atlas.json"), "utf8"));
const g = a.groups.enemy || [];
const rows = g
  .map((n) => ({ n, f: a.frames[n] }))
  .map(({ n, f }) => ({ n, x: f.frame.x, y: f.frame.y, w: f.frame.w, h: f.frame.h }))
  .sort((p, q) => p.y - q.y || p.x - q.x);
for (const r of rows) console.log(`${r.n} x=${r.x} y=${r.y} ${r.w}x${r.h}`);
