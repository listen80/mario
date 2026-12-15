/**
 * 动画帧配置（源图 mario.png 矩形，单位 px）。
 *
 * 帧位来源：对唯一拼接素材 mario.png（1188×1711）逐行放大人工标定。
 * 每个矩形为 { x, y, w, h }，直接对应 renderer.drawImage 的源区域。
 *
 * 已校准分区：
 *  - 玩家（棕色高个大马里奥一行，baseline y≈1047，格 36×64）：
 *      idle  站立正面；run  行走三帧；jump  劈腿跳跃帧。
 *  - Goomba（栗子仔，y≈1314 起）：
 *      walk  行走两帧；stomped 踩扁贴地帧。
 *
 * 已知遗留：实体碰撞盒为玩法尺寸（玩家 16×24/36、敌人/道具 16×16），
 * 与源帧原始尺寸不一致；道具/敌人帧经 fitRect 等比绘制，玩家大马力欧帧比例偏差见
 * docs/ORIGINAL-SMB-SPEC.md §4.3 对照表。
 */

// 玩家帧
export const PLAYER_FRAMES = {
  idle: [{ x: 70, y: 983, w: 36, h: 64 }],
  run: [
    { x: 165, y: 983, w: 28, h: 62 },
    { x: 206, y: 983, w: 32, h: 62 },
    { x: 255, y: 983, w: 32, h: 62 },
  ],
  jump: [{ x: 309, y: 983, w: 31, h: 56 }],
};

// 敌人帧（Goomba）
export const GOOMBA_FRAMES = {
  walk: [
    { x: 129, y: 1314, w: 32, h: 32 },
    { x: 170, y: 1314, w: 32, h: 32 },
  ],
  stomped: [{ x: 211, y: 1336, w: 19, h: 16 }],
};

// 敌人帧（Koopa / 慢慢龟）。自动切片把行走龟的头/腿/壳纵向拆散，完整行走帧待按源图网格人工标定。
// 已在源图定位到干净龟壳帧（含橙色脚）：981,872,32,30 / 1041,874,32,28；
// 龟壳缩回 / 踢壳滑行状态尚未实现，待状态机补全后再填入 shell 组。
// 留空时实体走占位色块（绿龟壳色），标定后填入 walk / shell 矩形即可。
export const KOOPA_FRAMES = {
  walk: [],
  shell: [
    { x: 981, y: 872, w: 32, h: 30 },
    { x: 1041, y: 874, w: 32, h: 28 },
  ],
  stomped: [],
};

// 地形帧（源图矩形，联系表核对）
export const TILE_FRAMES = {
  brick: [{ x: 119, y: 33, w: 34, h: 33 }],
  ground: [{ x: 119, y: 33, w: 34, h: 33 }], // 暂复用砖块底纹
  question: [{ x: 201, y: 93, w: 32, h: 32 }],
  questionOrange: [{ x: 240, y: 93, w: 32, h: 32 }],
  questionDark: [{ x: 278, y: 93, w: 32, h: 32 }],
  pipe: [{ x: 728, y: 570, w: 36, h: 65 }],
  pipeHead: [{ x: 622, y: 502, w: 65, h: 38 }], // 管道口备选
};

// 道具帧（源图矩形；蘑菇/花/金币/星已标定，火球无干净帧留占位）
export const ITEM_FRAMES = {
  mushroom: [{ x: 328, y: 33, w: 32, h: 32 }, { x: 365, y: 33, w: 32, h: 32 }],
  flower: [{ x: 375, y: 126, w: 30, h: 28 }],
  coin: [
    { x: 105, y: 116, w: 20, h: 27 },
    { x: 136, y: 116, w: 20, h: 27 },
    { x: 171, y: 116, w: 20, h: 27 },
  ],
  star: [
    { x: 334, y: 170, w: 28, h: 32 },
    { x: 368, y: 170, w: 28, h: 32 },
  ],
};

// 背景装饰帧（非碰撞）。源图中云为成对合并、树/草丛只有重复长条，无干净独立帧，暂留空走占位；
// 小山三角为可独立提取的干净帧，已标定。
export const DECOR_FRAMES = {
  cloud: [],
  hill: [{ x: 633, y: 139, w: 96, h: 41 }],
  tree: [],
  bush: [],
};

// 终点结构帧（非碰撞背景）：城堡为源图砖块合并背景；旗杆细帧在源图纵向拆散，实体内以像素形绘制。
export const GOAL_FRAMES = {
  castle: [{ x: 150, y: 220, w: 123, h: 95 }],
  pole: [],
};

/**
 * 取某动作第 index 帧矩形；索引越界按帧数量循环；无配置返回 null。
 * @param {Record<string, Array<{x:number,y:number,w:number,h:number}>>} group
 * @param {string} action
 * @param {number} index
 */
export function frameRect(group, action, index = 0) {
  const list = group[action];
  if (!list || list.length === 0) return null;
  return list[((index % list.length) + list.length) % list.length];
}

/** 兼容旧调用：取动作第一帧。 */
export function firstRect(group, action) {
  return frameRect(group, action, 0);
}

/**
 * 按目标盒等比计算源帧绘制尺寸（保持宽高比、不拉伸）。
 * 用于把源帧画进固定尺寸的实体盒：水平居中、底部对齐由调用方处理。
 * @param {{w:number,h:number}} rect 源帧矩形
 * @param {number} boxW 盒宽
 * @param {number} boxH 盒高
 * @returns {{dw:number,dh:number,scale:number}}
 */
export function fitRect(rect, boxW, boxH) {
  const scale = Math.min(boxW / rect.w, boxH / rect.h);
  return { dw: Math.round(rect.w * scale), dh: Math.round(rect.h * scale), scale };
}

/**
 * 判断加载的贴图是否可用。
 * 兼容两类后端：HTMLImageElement（有 complete/naturalWidth）与
 * createImageBitmap 返回的 ImageBitmap（只有 width/height，无 complete/naturalWidth）。
 * @param {any} img
 */
export function imageReady(img) {
  if (!img) return false;
  if (typeof img.complete === "boolean" && !img.complete) return false;
  const w = typeof img.naturalWidth === "number" ? img.naturalWidth : img.width;
  return typeof w === "number" && w > 0;
}
