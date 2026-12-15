/**
 * 批量抓取 NESMaps 上 SMB1 全部 32 关背景平面地图，读取 PNG IHDR 尺寸，
 * 按 16px 元砖块换算砖块列数 / 屏数，输出 docs/ref/maps-manifest.json。
 *
 * 用法：node tools/fetch-reference-maps.mjs
 * 说明：NESMaps 背景-only 图部分高度有 240/480/720 堆叠口径，宽度若不能被 16
 * 整除，clean 标记为 false，砖块数仅作量级参考，不作为精确复刻坐标。
 */
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = path.join(ROOT, "docs", "ref", "nesmaps");
const MANIFEST = path.join(ROOT, "docs", "ref", "maps-manifest.json");

const BASE = "https://nesmaps.com/maps/SuperMarioBrothers/";

// 主题：overworld 地上 / underground 地下 / underwater 水下 / athletic 高空 / castle 城堡
const LEVELS = [
  ["1-1", "overworld"], ["1-2", "underground"], ["1-3", "athletic"], ["1-4", "castle"],
  ["2-1", "overworld"], ["2-2", "underwater"], ["2-3", "athletic"], ["2-4", "castle"],
  ["3-1", "overworld"], ["3-2", "underground"], ["3-3", "athletic"], ["3-4", "castle"],
  ["4-1", "overworld"], ["4-2", "underground"], ["4-3", "athletic"], ["4-4", "castle"],
  ["5-1", "overworld"], ["5-2", "underground"], ["5-3", "athletic"], ["5-4", "castle"],
  ["6-1", "overworld"], ["6-2", "underground"], ["6-3", "athletic"], ["6-4", "castle"],
  ["7-1", "overworld"], ["7-2", "underwater"], ["7-3", "athletic"], ["7-4", "castle"],
  ["8-1", "overworld"], ["8-2", "overworld"], ["8-3", "overworld"], ["8-4", "castle"],
];

function get(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(get(res.headers.location));
      }
      const chunks = [];
      res.on("data", (c) => chunks.push(c));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    }).on("error", reject);
  });
}

function ihdr(buf) {
  // PNG: 8 字节签名后 IHDR，宽高在 16..24 字节，大端
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

fs.mkdirSync(OUT_DIR, { recursive: true });

const manifest = {
  source: "https://nesmaps.com/maps/SuperMarioBrothers/SuperMarioBrothersBG.html",
  tilePx: 16,
  screenTiles: 16,
  exportedAt: new Date().toISOString(),
  levels: [],
};

for (const [slug, theme] of LEVELS) {
  const file = `SuperMarioBrosMap${slug}BG.png`;
  const url = BASE + file;
  const buf = await get(url);
  const { w, h } = ihdr(buf);
  const tilesW = w / 16;
  const clean = Number.isInteger(tilesW);
  const entry = {
    id: slug,
    theme,
    file: `nesmaps/${file}`,
    imagePx: { w, h },
    tilesW: clean ? tilesW : Math.round(tilesW),
    screens: clean ? +(tilesW / 16).toFixed(2) : null,
    clean16: clean,
    bytes: buf.length,
  };
  fs.writeFileSync(path.join(OUT_DIR, file), buf);
  manifest.levels.push(entry);
  console.log(`${slug}  ${w}×${h}  砖块=${entry.tilesW}  屏=${entry.screens ?? "~"}  clean=${clean}`);
}

fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
console.log("\n清单已写入:", path.relative(ROOT, MANIFEST));
