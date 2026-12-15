/**
 * 批量把 docs/ref/nesmaps/ 下的 NESMaps 关卡截图解码为 JSON。
 *
 * 输入：docs/ref/maps-manifest.json（32 关元数据 + 截图路径）
 * 输出：docs/ref/decoded/maps/
 *   <id>.matrix.json  逐格分类符号矩阵（按 16px 网格）+ 各类计数
 *   <id>.layout.json  由矩阵反推的结构化布局（地面段 / 管道 / 问号 / 金币 / 浮空砖 / 地面敌人，启发式近似）
 *   index.json        全部关卡汇总：来源、所选横带、网格尺寸、计数与布局摘要
 *
 * 处理要点：
 *  - 复合截图高度可能为 240 / 480 / 720（叠了多个横带 + 水印/奖励房），
 *    按 240px 切成若干横带，选“地形像素最多”的一条作为玩法横带；
 *  - 分类依据：每格内像素到参考调色板的最近距离 + 多数投票；
 *  - 对齐不干净的关卡（manifest.clean16=false）布局为近似结果，仅作人工核对参考，
 *    不直接驱动游戏；可玩关卡配置仍以 src/data/levels.js 为准。
 *
 * 用法：node tools/decode-maps-batch.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const TILE = 16;
const BAND_H = 240;
const REF_DIR = path.join(ROOT, "docs", "ref");
const OUT_DIR = path.join(REF_DIR, "decoded", "maps");
fs.mkdirSync(OUT_DIR, { recursive: true });

// 符号 → { rgb, 预览色 }
// 参考色取自 nesmaps 复合图的实采样主色桶（16px 格中心均值就近归类）。
const PALETTE = {
  sky:      { rgb: [110, 144, 255], color: "#6e90ff" },
  water:    { rgb: [34, 34, 158],   color: "#22229e" },
  cave:     { rgb: [20, 20, 20],    color: "#141414" },
  cloud:    { rgb: [248, 248, 248],  color: "#f8f8f8" },
  ground:   { rgb: [208, 80, 16],   color: "#d05010" },
  brick:    { rgb: [120, 48, 0],    color: "#783000" },
  question: { rgb: [252, 152, 56],   color: "#fc9838" },
  pipe:     { rgb: [0, 176, 0],     color: "#00b000" },
  hill:     { rgb: [128, 208, 16],  color: "#80d010" },
  coin:     { rgb: [210, 180, 40],  color: "#d2b428" },
  castle:   { rgb: [23, 119, 132],  color: "#177784" },
  enemy:    { rgb: [160, 100, 60],  color: "#a0643c" },
  other:    { rgb: [128, 128, 128], color: "#808080" },
};
const ORDER = Object.keys(PALETTE);
// 参与“地形分”计数的符号（背景 / 云 / 水印不计）
const TERRAIN = new Set(["ground", "brick", "question", "pipe", "hill", "coin", "castle", "enemy"]);

function dist2([r, g, b], [R, G, B]) {
  const dr = r - R, dg = g - G, db = b - B;
  return dr * dr + dg * dg + db * db;
}

/** 单个像素按最近调色板归类。 */
function classifyPixel(rgb) {
  let best = "other";
  let bestD = Infinity;
  for (const k of ORDER) {
    const d = dist2(rgb, PALETTE[k].rgb);
    if (d < bestD) { bestD = d; best = k; }
  }
  return best;
}

/**
 * 整格逐像素多数投票：问号/金币/砖这类带描边与高光的格子，
 * 中心均值易被轮廓拉偏，像素投票更稳；多数票占比不足归 other。
 */
function classifyCell(data, width, col, row, y0, height) {
  const votes = Object.fromEntries(ORDER.map((k) => [k, 0]));
  let px = 0;
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const sx = col * TILE + x;
      const sy = y0 + row * TILE + y;
      if (sx >= width || sy >= height) continue;
      const i = (sy * width + sx) * 4;
      votes[classifyPixel([data[i], data[i + 1], data[i + 2]])] += 1;
      px++;
    }
  }
  let label = "other";
  let top = 0;
  for (const k of ORDER) {
    if (votes[k] > top) { top = votes[k]; label = k; }
  }
  if (px > 0 && top / px < 0.30) label = "other";
  return label;
}

/** 统计某横带内地形像素数，用于挑选玩法横带。 */
function bandScore(data, width, height, y0, y1) {
  let score = 0;
  for (let sy = y0; sy < y1; sy += 4) {
    for (let sx = 0; sx < width; sx += 4) {
      const i = (sy * width + sx) * 4;
      const rgb = [data[i], data[i + 1], data[i + 2]];
      if (TERRAIN.has(classifyPixel(rgb))) score++;
    }
  }
  return score;
}

/** 由矩阵反推结构化布局（启发式，近似）。 */
function extractLayout(matrix, rows, cols) {
  const groundRow = rows - 1;

  // 地面段：最底一行的实心地面连续段（水下/地下地板可能是绿砖或深色砖）
  const FLOOR = new Set(["ground", "brick", "pipe", "hill"]);
  const ground = [];
  let run = null;
  for (let c = 0; c < cols; c++) {
    const solid = FLOOR.has(matrix[groundRow][c]);
    if (solid) {
      if (!run) run = { x: c, w: 0 };
      run.w++;
    } else if (run) {
      ground.push(run); run = null;
    }
  }
  if (run) ground.push(run);

  // 管道：自地面上沿向上的绿色连续列；先跳过底部地面/砖基座，再向上数管道格，相邻列合并为宽 2
  const pipeCols = [];
  for (let c = 0; c < cols; c++) {
    let h = 0;
    let onBase = true;
    for (let r = groundRow; r >= 0; r--) {
      const v = matrix[r][c];
      if (onBase) {
        if (v === "ground" || v === "brick" || v === "hill") continue;
        onBase = false;
      }
      if (v === "pipe") h++;
      else break;
    }
    if (h >= 1) pipeCols.push({ x: c, h });
  }
  const pipes = [];
  for (const p of pipeCols) {
    const last = pipes[pipes.length - 1];
    if (last && p.x === last.x + last.w) {
      last.w = p.x + 1 - last.x;
      last.h = Math.max(last.h, p.h);
    } else {
      pipes.push({ x: p.x, w: 2, h: p.h });
    }
  }

  // 问号 / 金币 / 浮空砖：地面行以上的对应格子
  const questions = [], coins = [], bricks = [];
  for (let r = 0; r < groundRow; r++) {
    for (let c = 0; c < cols; c++) {
      const v = matrix[r][c];
      const row = groundRow - r; // 相对地面行号
      if (v === "question") questions.push({ x: c, row });
      else if (v === "coin") coins.push({ x: c, row });
      else if (v === "brick") bricks.push({ x: c, row });
    }
  }

  // 地面敌人：最底一行的 enemy（Goomba/Koopa 多为棕色，与地面砖区分有限，标注近似）
  const enemies = [];
  for (let c = 0; c < cols; c++) {
    if (matrix[groundRow][c] === "enemy") enemies.push({ x: c, row: 0 });
  }

  return { ground, pipes, questions, coins, bricks, enemies };
}

const manifest = JSON.parse(fs.readFileSync(path.join(REF_DIR, "maps-manifest.json"), "utf8"));
const summary = {
  source: manifest.source,
  tile: TILE,
  bandHeight: BAND_H,
  generated: new Date().toISOString(),
  levels: [],
};

let ok = 0;
for (const level of manifest.levels) {
  const srcPath = path.join(REF_DIR, level.file);
  if (!fs.existsSync(srcPath)) {
    console.warn(`! 缺图：${level.file}`);
    continue;
  }
  const png = PNG.sync.read(fs.readFileSync(srcPath));
  const { width, height, data } = png;

  // 切横带，选地形最多的一条
  const bandCount = Math.max(1, Math.ceil(height / BAND_H));
  let best = { index: 0, y0: 0, y1: Math.min(BAND_H, height), score: -1 };
  for (let b = 0; b < bandCount; b++) {
    const y0 = b * BAND_H;
    const y1 = Math.min(y0 + BAND_H, height);
    const score = bandScore(data, width, height, y0, y1);
    if (score > best.score) best = { index: b, y0, y1, score };
  }

  const bandH = best.y1 - best.y0;
  const cols = Math.floor(width / TILE);
  const rows = Math.floor(bandH / TILE);

  const matrix = [];
  const counts = Object.fromEntries(ORDER.map((k) => [k, 0]));
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      const label = classifyCell(data, width, c, r, best.y0, height);
      row.push(label);
      counts[label] += 1;
    }
    matrix.push(row);
  }

  const layout = extractLayout(matrix, rows, cols);

  const matrixDoc = {
    id: level.id,
    theme: level.theme,
    source: path.basename(srcPath),
    image: { width, height },
    band: { index: best.index, y0: best.y0, y1: best.y1, terrainScore: best.score },
    tile: TILE,
    cols,
    rows,
    clean16: !!level.clean16,
    symbols: ORDER,
    counts,
    matrix,
  };
  const layoutDoc = {
    id: level.id,
    theme: level.theme,
    source: path.basename(srcPath),
    tile: TILE,
    cols,
    rows,
    clean16: !!level.clean16,
    note: "启发式近似布局，供人工核对；对齐不干净的关卡仅作参考",
    ...layout,
  };

  fs.writeFileSync(
    path.join(OUT_DIR, `${level.id}.matrix.json`),
    JSON.stringify(matrixDoc, null, 2)
  );
  fs.writeFileSync(
    path.join(OUT_DIR, `${level.id}.layout.json`),
    JSON.stringify(layoutDoc, null, 2)
  );

  summary.levels.push({
    id: level.id,
    theme: level.theme,
    file: level.file,
    band: { index: best.index, y0: best.y0, y1: best.y1 },
    cols,
    rows,
    clean16: !!level.clean16,
    counts,
    layoutSummary: {
      ground: layout.ground.length,
      pipes: layout.pipes.length,
      questions: layout.questions.length,
      coins: layout.coins.length,
      bricks: layout.bricks.length,
      enemies: layout.enemies.length,
    },
  });
  ok++;
  console.log(`✓ ${level.id.padEnd(4)} ${level.theme.padEnd(11)} ${cols}×${rows} 带${best.index} 地形分=${best.score} 地面=${layout.ground.length} 管=${layout.pipes.length} 敌=${layout.enemies.length}`);
}

fs.writeFileSync(path.join(OUT_DIR, "index.json"), JSON.stringify(summary, null, 2));
console.log(`\n完成：${ok}/${manifest.levels.length} 关 -> ${OUT_DIR}`);
