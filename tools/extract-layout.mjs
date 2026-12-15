/**
 * 从解码后的颜色网格提取结构化布局（地面段 / 管道 / 问号 / 金币 / 浮空砖 / 地面敌人）。
 * 输出 docs/ref/decoded/<name>.layout.json + 控制台可读摘要。
 *
 * 分类沿用 detect-ascii.mjs 的启发式；本结果用于人工核对后转成 levels.js schema，
 * 不直接驱动游戏。敌人(Goomba)与浮空砖在网格里同为棕色 #，按所在行区分：
 *  - row 12 = 地面敌人；row 9~11 = 浮空砖。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TILE = 16;
const src = process.argv[2] || path.join(ROOT, "docs/ref/SMB-1-1-map.png");
const outName = process.argv[3] || "1-1";
const outDir = path.join(ROOT, "docs/ref/decoded");
fs.mkdirSync(outDir, { recursive: true });

const png = PNG.sync.read(fs.readFileSync(src));
const { width, height, data } = png;
const cols = Math.floor(width / TILE);
const rows = Math.floor(height / TILE);

function meanCell(col, row) {
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = 4; y < 12; y++) {
    for (let x = 4; x < 12; x++) {
      const sx = col * TILE + x, sy = row * TILE + y;
      if (sx >= width || sy >= height) continue;
      const i = (sy * width + sx) * 4;
      r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
    }
  }
  return [r / n, g / n, b / n];
}

function classify([r, g, b]) {
  if (r < 30 && g < 30 && b < 30) return "black";
  if (r > 225 && g > 225 && b > 225) return "cloud";
  if (b > 200 && r > 100 && g > 100) return "sky";
  if (g > 100 && r < 120 && b < 120) return "green";
  if (r > 180 && g > 90 && g < 175 && b < 95) return "question";
  if (r > 140 && g > 120 && b < 105) return "coin";
  if (b > 80 && Math.abs(g - b) < 40 && r < 120) return "castle";
  if (r > g && g > b) return "brown";
  return "other";
}

// 网格
const grid = [];
for (let r = 0; r < rows; r++) {
  const row = [];
  for (let c = 0; c < cols; c++) row.push(classify(meanCell(c, r)));
  grid.push(row);
}

// 地面：最底两行（r13、r14）的棕色连续段
const groundRow = rows - 2;
const ground = [];
let run = null;
for (let c = 0; c < cols; c++) {
  const solid = grid[groundRow][c] === "brown" || grid[groundRow + 1][c] === "brown";
  if (solid) {
    if (!run) run = { x: c, w: 0 };
    run.w++;
  } else if (run) {
    ground.push(run); run = null;
  }
}
if (run) ground.push(run);

// 管道：绿色在 r9~r12 纵向连续，列汇总
const pipeCols = [];
for (let c = 0; c < cols; c++) {
  let h = 0;
  for (let r = rows - 3; r >= 8; r--) {
    if (grid[r][c] === "green") h++;
    else break;
  }
  if (h >= 1) pipeCols.push({ x: c, h });
}
// 合并相邻列（管道宽 2）
const pipes = [];
for (const p of pipeCols) {
  const last = pipes[pipes.length - 1];
  if (last && p.x === last.x + last.w) { last.w = p.x + 1 - last.x; last.h = Math.max(last.h, p.h); }
  else pipes.push({ x: p.x, w: 2, h: p.h });
}

// 问号 / 金币 / 浮空砖（r9~r11）
const questions = [], coins = [], bricks = [];
for (let r = 9; r <= 11; r++) {
  for (let c = 0; c < cols; c++) {
    const v = grid[r][c];
    if (v === "question") questions.push({ x: c, row: groundRow - r });
    else if (v === "coin") coins.push({ x: c, row: groundRow - r });
    else if (v === "brown") bricks.push({ x: c, row: groundRow - r });
  }
}

// 地面敌人（r12 的棕色）
const enemies = [];
for (let c = 0; c < cols; c++) {
  if (grid[rows - 3][c] === "brown") enemies.push({ x: c, row: 0 });
}

const layout = {
  source: path.basename(src),
  tile: TILE,
  cols,
  rows,
  ground,
  pipes,
  questions,
  coins,
  bricks,
  enemies,
};
fs.writeFileSync(
  path.join(outDir, `${outName}.layout.json`),
  JSON.stringify(layout, null, 2)
);

console.log("ground :", JSON.stringify(ground));
console.log("pipes  :", JSON.stringify(pipes));
console.log("questions:", questions.map((q) => `${q.x}(r${q.row})`).join(" "));
console.log("coins  :", coins.map((q) => `${q.x}(r${q.row})`).join(" "));
console.log("bricks :", bricks.map((q) => `${q.x}(r${q.row})`).join(" "));
console.log("enemies:", enemies.map((e) => e.x).join(" "));
