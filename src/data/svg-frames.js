/**
 * SVG 兜底帧：源图无干净独立帧的角色 / 装饰，用内联 SVG 生成图片帧。
 *
 * 取用顺序（各实体自行实现）：
 *   1. atlas 标定帧（frames.js，取自 mario.png）；
 *   2. 本模块 SVG 帧（data URL 加载的 HTMLImageElement）；
 *   3. 占位色块图形。
 *
 * SVG 以 `data:image/svg+xml` 形式内嵌，不额外请求静态文件；图片懒加载并缓存，
 * 未解码完成时 `svgReady` 返回 false，实体回退占位绘制。
 */

/** 每个逻辑帧的 SVG 源码（viewBox 与实体盒一致）。 */
const SVG_SOURCE = {
  // Koopa 行走两帧（侧面，朝右；两脚交替）
  koopaWalk: [
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">
      <rect x="4" y="4" width="9" height="8" fill="#3fae3a"/>
      <rect x="4" y="4" width="9" height="2" fill="#2f7d2c"/>
      <rect x="5" y="10" width="7" height="2" fill="#f2e6c0"/>
      <rect x="12" y="5" width="4" height="4" fill="#f0c030"/>
      <rect x="14" y="6" width="1" height="1" fill="#000"/>
      <rect x="5" y="12" width="3" height="2" fill="#f0a800"/>
      <rect x="11" y="12" width="3" height="2" fill="#f0a800"/>
    </svg>`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">
      <rect x="4" y="4" width="9" height="8" fill="#3fae3a"/>
      <rect x="4" y="4" width="9" height="2" fill="#2f7d2c"/>
      <rect x="5" y="10" width="7" height="2" fill="#f2e6c0"/>
      <rect x="12" y="5" width="4" height="4" fill="#f0c030"/>
      <rect x="14" y="6" width="1" height="1" fill="#000"/>
      <rect x="6" y="12" width="3" height="2" fill="#f0a800"/>
      <rect x="10" y="12" width="3" height="2" fill="#f0a800"/>
    </svg>`,
  ],
  // 火球（12×12）
  fireball: `<svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 12 12" shape-rendering="crispEdges">
    <rect x="1" y="1" width="10" height="10" fill="#e03020"/>
    <rect x="3" y="3" width="6" height="6" fill="#f06018"/>
    <rect x="4" y="4" width="3" height="3" fill="#f0c030"/>
  </svg>`,
  // 云（32×32）
  cloud: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">
    <rect x="6" y="14" width="20" height="10" fill="#ffffff"/>
    <rect x="10" y="8" width="12" height="8" fill="#ffffff"/>
    <rect x="4" y="18" width="4" height="6" fill="#ffffff"/>
    <rect x="24" y="18" width="4" height="6" fill="#ffffff"/>
  </svg>`,
  // 草丛（32×32）
  bush: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">
    <rect x="4" y="16" width="10" height="10" fill="#90d800"/>
    <rect x="11" y="12" width="10" height="14" fill="#90d800"/>
    <rect x="18" y="16" width="10" height="10" fill="#90d800"/>
    <rect x="4" y="16" width="24" height="2" fill="#00a800"/>
  </svg>`,
  // 树（32×32）
  tree: `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">
    <rect x="13" y="20" width="6" height="10" fill="#603000"/>
    <rect x="6" y="6" width="20" height="16" fill="#90d800"/>
    <rect x="6" y="6" width="20" height="3" fill="#00a800"/>
  </svg>`,
  // 食人花头（16×16）：红冠橙口白牙，茎由实体按伸出高度绘制
  piranha: `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">
    <rect x="3" y="2" width="10" height="11" fill="#e03020"/>
    <rect x="2" y="5" width="12" height="6" fill="#f06018"/>
    <rect x="4" y="6" width="8" height="4" fill="#ffffff"/>
    <rect x="4" y="6" width="2" height="2" fill="#000000"/>
    <rect x="10" y="6" width="2" height="2" fill="#000000"/>
    <rect x="5" y="3" width="2" height="2" fill="#000000"/>
    <rect x="9" y="3" width="2" height="2" fill="#000000"/>
    <rect x="6" y="13" width="4" height="3" fill="#2aa83a"/>
  </svg>`,
};

/** 已解码图片缓存：key = `${kind}:${index}`。 */
const cache = new Map();

/**
 * 取某类 SVG 帧的图片（懒加载）。未解码完成时返回 null，调用方回退占位。
 * @param {keyof typeof SVG_SOURCE} kind 帧类别
 * @param {number} index 帧索引（循环）
 * @returns {HTMLImageElement | null}
 */
export function getSvgFrame(kind, index = 0) {
  const raw = SVG_SOURCE[kind];
  if (!raw) return null;
  // 单帧类型存为字符串，多帧类型存为数组；这里统一成数组避免按字符串索引取字符
  const list = Array.isArray(raw) ? raw : [raw];
  const i = ((index % list.length) + list.length) % list.length;
  const key = `${kind}:${i}`;
  let img = cache.get(key);
  if (!img) {
    img = new Image();
    img.src = "data:image/svg+xml;utf8," + encodeURIComponent(list[i]);
    cache.set(key, img);
  }
  return svgReady(img) ? img : null;
}

/**
 * 判断 SVG 图片是否解码可用。
 * @param {HTMLImageElement | null} img
 */
export function svgReady(img) {
  if (!img) return false;
  if (typeof img.complete === "boolean" && !img.complete) return false;
  const w = typeof img.naturalWidth === "number" ? img.naturalWidth : img.width;
  return typeof w === "number" && w > 0;
}
