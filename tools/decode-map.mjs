/**
 * 原版地图解码工具：干净横条 PNG → 16px 砖块矩阵（JSON + 对照预览图）。
 *
 * 用法：
 *   node tools/decode-map.mjs [png] [outName]
 *
 * 输出（docs/ref/decoded/）：
 *   <outName>.matrix.json   逐格分类符号矩阵（rows × cols），供后续反推关卡数据
 *   <outName>-preview.png   每格填代表色的对照预览，便于核对分类是否正确
 *
 * 分类依据：对每个 16px 格子统计像素到参考调色板的最近距离，多数投票；
 * 参考色取自 tools/inspect-map.mjs 对 1-1 的量化结果。阈值偏低时会落到 other。
 * 注意：本工具只做「归类存档」，不直接生成可玩关卡——地面/砖/管道/敌人的
 * 几何拼接规则见 src/data/levels.js 的 schema 说明。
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

// 参考调色板：符号 → { rgb, 代表色(预览) }
const PALETTE = {
  sky:      { rgb: [146, 144, 255], color: "#9290ff" },
  cloud:    { rgb: [248, 248, 248], color: "#f8f8f8" },
  ground:   { rgb: [142, 82, 25],  color: "#8e5219" },
  brick:    { rgb: [100, 51, 0],   color: "#643300" },
  question: { rgb: [221, 136, 54], color: "#dd8836" },
  pipe:     { rgb: [36, 160, 0],   color: "#24a000" },
  hill:     { rgb: [11, 129, 0],   color: "#0b8100" },
  coin:     { rgb: [174, 164, 45], color: "#aea42d" },
  castle:   { rgb: [23, 119, 132], color: "#177784" },
  enemy:    { rgb: [156, 103, 62], color: "#9c673e" },
  black:    { rgb: [0, 0, 0],      color: "#000000" },
  other:    { rgb: [128, 128, 128],color: "#808080" },
};

const ORDER = Object.keys(PALETTE);

function dist2([r, g, b], [R, G, B]) {
  const dr = r - R, dg = g - G, db = b - B;
  return dr * dr + dg * dg + db * db;
}

const png = PNG.sync.read(fs.readFileSync(src));
const { width, height, data } = png;
const cols = Math.floor(width / TILE);
const rows = Math.floor(height / TILE);

const matrix = [];
const counts = Object.fromEntries(ORDER.map((k) => [k, 0]));

for (let r = 0; r < rows; r++) {
  const row = [];
  for (let c = 0; c < cols; c++) {
    const votes = Object.fromEntries(ORDER.map((k) => [k, 0]));
    let px = 0;
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const sx = c * TILE + x;
        const sy = r * TILE + y;
        if (sx >= width || sy >= height) continue;
        const i = (sy * width + sx) * 4;
        const rgb = [data[i], data[i + 1], data[i + 2]];
        let best = "other";
        let bestD = Infinity;
        for (const k of ORDER) {
          const d = dist2(rgb, PALETTE[k].rgb);
          if (d < bestD) { bestD = d; best = k; }
        }
        votes[best] += 1;
        px++;
      }
    }
    let label = "other";
    let top = 0;
    for (const k of ORDER) {
      if (votes[k] > top) { top = votes[k]; label = k; }
    }
    // 多数票占比不足时归 other
    if (px > 0 && top / px < 0.35) label = "other";
    row.push(label);
    counts[label] += 1;
  }
  matrix.push(row);
}

// 写矩阵 JSON
const meta = {
  source: path.basename(src),
  image: { width, height },
  tile: TILE,
  cols,
  rows,
  generated: new Date().toISOString(),
  symbols: ORDER,
  counts,
  matrix,
};
fs.writeFileSync(
  path.join(outDir, `${outName}.matrix.json`),
  JSON.stringify(meta, null, 2)
);

// 写预览图（每格填代表色）
const preview = new PNG({ width: cols * TILE, height: rows * TILE });
for (let r = 0; r < rows; r++) {
  for (let c = 0; c < cols; c++) {
    const [cr, cg, cb] = PALETTE[matrix[r][c]].rgb;
    for (let y = 0; y < TILE; y++) {
      for (let x = 0; x < TILE; x++) {
        const i = ((r * TILE + y) * preview.width + c * TILE + x) * 4;
        preview.data[i] = cr;
        preview.data[i + 1] = cg;
        preview.data[i + 2] = cb;
        preview.data[i + 3] = 255;
      }
    }
  }
}
fs.writeFileSync(
  path.join(outDir, `${outName}-preview.png`),
  PNG.sync.write(preview)
);

console.log(`decoded ${cols}×${rows} cells -> ${outName}.matrix.json / -preview.png`);
console.log("counts:", JSON.stringify(counts));
