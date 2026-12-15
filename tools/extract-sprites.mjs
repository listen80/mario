/**
 * 雪碧图解析脚本（Node.js + 原生 zlib，无第三方依赖）
 *
 * 输入：assets/sprites/mario.png
 * 输出：assets/sprites/mario-atlas.json
 *
 * 算法：
 *  1. 解码 PNG（支持 RGB/RGBA/灰度/灰度+Alpha，8-bit）；
 *  2. 以「纯白/全透明背景」为空白区域，做连通域包围盒提取；
 *  3. 对包围盒按主题区域归类（角色/敌人/道具/砖块/管道/场景装饰等）；
 *  4. 输出 melonjs / TexturePacker 兼容的 atlas JSON。
 *
 * 注意：原图是一张非均匀排列的素材集合，自动提取结果用于后续人工校准；
 * 若后续要固定角色动画帧，应在 atlas 中按帧名手动补齐 idle/run/jump 等序列。
 */

import { deflateSync, inflateSync } from "node:zlib";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, basename } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const SRC_IMAGE = join(ROOT, "assets", "sprites", "mario.png");
const OUT_JSON = join(ROOT, "assets", "sprites", "mario-atlas.json");

// ---------- PNG 解码 ----------

const CT_RGB = 2;
const CT_RGBA = 6;
const CT_GRAY = 0;
const CT_GRAY_ALPHA = 4;

/**
 * 解析 PNG  IHDR / IDAT，返回宽高与 RGBA Uint8Array。
 */
function decodePng(buffer) {
  if (buffer.readUInt32BE(0) !== 0x89504e47) {
    throw new Error("不是合法 PNG 文件");
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString("ascii", offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
      if (bitDepth !== 8) throw new Error(`仅支持 8-bit PNG，当前 bitDepth=${bitDepth}`);
      if (interlace !== 0) throw new Error("暂不支持隔行扫描 PNG");
    } else if (type === "IDAT") {
      idatChunks.push(data);
    } else if (type === "IEND") {
      break;
    }
  }

  const raw = inflateSync(Buffer.concat(idatChunks));

  const channelsByColor = {
    [CT_GRAY]: 1,
    [CT_RGB]: 3,
    [CT_RGBA]: 4,
    [CT_GRAY_ALPHA]: 2,
  };
  const channels = channelsByColor[colorType];
  if (!channels) throw new Error(`不支持的颜色类型 ${colorType}`);

  const stride = width * channels;
  const recon = Buffer.alloc(height * stride);

  // PNG 扫描线滤波还原
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const prevLine = y === 0 ? null : recon.subarray((y - 1) * stride, y * stride);

    for (let x = 0; x < stride; x++) {
      const rawByte = line[x];
      const left = x >= channels ? recon[y * stride + x - channels] : 0;
      const up = prevLine ? prevLine[x] : 0;
      const upLeft = prevLine && x >= channels ? prevLine[x - channels] : 0;

      let value;
      switch (filter) {
        case 0:
          value = rawByte;
          break;
        case 1:
          value = rawByte + left;
          break;
        case 2:
          value = rawByte + up;
          break;
        case 3:
          value = rawByte + ((left + up) >> 1);
          break;
        case 4: {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
          value = rawByte + predictor;
          break;
        }
        default:
          throw new Error(`未知滤波类型 ${filter}`);
      }
      recon[y * stride + x] = value & 0xff;
    }
  }

  // 统一转 RGBA
  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const src = i * channels;
    const dst = i * 4;
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 255;

    switch (colorType) {
      case CT_RGB:
        r = recon[src];
        g = recon[src + 1];
        b = recon[src + 2];
        break;
      case CT_RGBA:
        r = recon[src];
        g = recon[src + 1];
        b = recon[src + 2];
        a = recon[src + 3];
        break;
      case CT_GRAY:
        r = g = b = recon[src];
        break;
      case CT_GRAY_ALPHA:
        r = g = b = recon[src];
        a = recon[src + 1];
        break;
    }
    rgba[dst] = r;
    rgba[dst + 1] = g;
    rgba[dst + 2] = b;
    rgba[dst + 3] = a;
  }

  return { width, height, rgba };
}

// ---------- 连通域提取 ----------

function isBackground(r, g, b, a) {
  // 全透明 或 接近纯白（原素材底为白色）
  if (a === 0) return true;
  return r >= 248 && g >= 248 && b >= 248;
}

/**
 * 扫描整张图，返回所有非背景连通域的包围盒。
 */
function extractBoxes({ width, height, rgba }) {
  const visited = new Uint8Array(width * height);
  const boxes = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (visited[idx]) continue;

      const p = idx * 4;
      if (isBackground(rgba[p], rgba[p + 1], rgba[p + 2], rgba[p + 3])) {
        visited[idx] = 1;
        continue;
      }

      // BFS 收集连通域
      const queue = [idx];
      visited[idx] = 1;
      let minX = x;
      let minY = y;
      let maxX = x;
      let maxY = y;
      let count = 0;

      while (queue.length) {
        const cur = queue.pop();
        const cx = cur % width;
        const cy = (cur / width) | 0;
        count++;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [
          cur - 1,
          cur + 1,
          cur - width,
          cur + width,
        ];
        for (const n of neighbors) {
          if (n < 0 || n >= width * height) continue;
          if (visited[n]) continue;
          const nx = n % width;
          const ny = (n / width) | 0;
          if (Math.abs(nx - cx) + Math.abs(ny - cy) !== 1) continue;
          const np = n * 4;
          if (isBackground(rgba[np], rgba[np + 1], rgba[np + 2], rgba[np + 3])) {
            visited[n] = 1;
            continue;
          }
          visited[n] = 1;
          queue.push(n);
        }
      }

      // 过滤噪点（小于 4px 面积）
      if (count < 4) continue;

      boxes.push({
        x: minX,
        y: minY,
        w: maxX - minX + 1,
        h: maxY - minY + 1,
        pixels: count,
      });
    }
  }

  return boxes;
}

/**
 * 根据包围盒位置与尺寸做粗略分类，便于后续命名。
 */
function classify(box, imageWidth, imageHeight) {
  const { x, y, w, h } = box;
  const top = y < imageHeight * 0.28;
  const mid = y >= imageHeight * 0.28 && y < imageHeight * 0.5;
  const bottom = y >= imageHeight * 0.5;

  if (top) {
    if (w > 80 || h > 60) return "scenery"; // 城堡、山丘、树木、水管等大件
    if (w >= 24 || h >= 24) return "tile"; // 砖块、问号砖、地板块
    return "item"; // 蘑菇、花、星星、金币
  }

  if (mid) {
    if (w > 80 || h > 60) return "scenery";
    return "tile";
  }

  // 下半部分主要是角色与敌人
  if (w <= 16 && h <= 24) return "enemy";
  if (h >= 20) return "player";
  return "enemy";
}

// ---------- 主流程 ----------

function main() {
  const buffer = readFileSync(SRC_IMAGE);
  const { width, height, rgba } = decodePng(buffer);
  const boxes = extractBoxes({ width, height, rgba });

  const frames = {};
  const groups = {
    player: [],
    enemy: [],
    item: [],
    tile: [],
    scenery: [],
  };

  boxes.forEach((box, i) => {
    const category = classify(box, width, height);
    const frameName = `${category}_${String(i).padStart(3, "0")}`;
    frames[frameName] = {
      frame: {
        x: box.x,
        y: box.y,
        w: box.w,
        h: box.h,
      },
      rotated: false,
      trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w: box.w, h: box.h },
      sourceSize: { w: box.w, h: box.h },
      pixels: box.pixels,
    };
    groups[category].push(frameName);
  });

  const atlas = {
    meta: {
      app: "mario-remake/tools/extract-sprites.mjs",
      version: "0.1.0",
      image: "mario.png",
      format: "RGBA8888",
      size: { w: width, h: height },
      scale: "1",
      notes:
        "自动连通域提取结果；角色动画序列（idle/run/jump）需在开发阶段按帧名人工校准。",
    },
    frames,
    groups,
  };

  mkdirSync(dirname(OUT_JSON), { recursive: true });
  writeFileSync(OUT_JSON, JSON.stringify(atlas, null, 2), "utf8");

  console.log(`[sprites] image=${width}x${height}, frames=${boxes.length}`);
  console.log(`[sprites] output=${OUT_JSON}`);
  for (const [key, list] of Object.entries(groups)) {
    console.log(`  - ${key}: ${list.length}`);
  }
}

main();
