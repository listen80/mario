/**
 * 关卡配置：原版复刻（`original-levels.js`）在前，自定义高难度 10 关在后，共 12 关。
 *
 * 坐标约定（单位：瓦片，TILE = 16px）：
 *  - `row` 为相对地面的行号，0 = 地面表面，负数在地面上方；
 *    实际 y = groundY + row * TILE（groundY = viewH - groundH = 216）。
 *  - `ground`：地面段列表，段与段之间的空隙即沟壑（落入即坠崖重生）。
 *  - `platforms`：浮空砖 / 砌块 / 问号砖；type ∈ brick / question / block。
 *  - `pipes`：管道，w 宽、h 高（瓦片数），立于地面段上。
 *  - `coins`：金币位置（x, row）。
 *  - `goombas`：巡逻敌人，row 缺省为 0（地面）；range 为像素巡逻半径。
 *  - `koopas`：慢慢龟，字段同 goombas；行走帧 SVG 兜底，壳/滑行走 atlas 龟壳帧。
 *
 * 跳跃包络（按 player.js 现值：步行跳初速 -7.5 / 奔跑跳 -8.5，上升重力 0.38、
 * 下落重力 0.40，水平限速步行 1.5 / 奔跑 2.5 px/帧）：
 *  奔跑顶点约 5.9 格、满速水平最远约 6.9 格；步行顶点约 4.6 格、水平约 3.6 格；
 *  保守可达：同层横跳 ≤7 格，升 1 行 ≤6 格，升 2 行 ≤5 格，升 3 行 ≤3 格。
 *  长沟壑由沟内 1~2 格窄台（踏石）接力通过，校验脚本见 tools/validate-levels.mjs。
 *
 * 已知遗留（见 PLAN.md）：敌人已带平台边缘传感器；火焰花 / 火球 / 无敌星已接入；
 * 难度由沟壑宽度、窄台间距、高度差与敌人密度构成；Koopa 缩回壳 / 踢壳滑行状态机已实现，行走帧仍占位。
 */

import { ORIGINAL_LEVELS } from "./original-levels.js";

export const TILE = 16;

/** 关卡元数据：主题、难度星级、主要危险要素。 */
export const LEVEL_META = [
  { id: 1, name: "World 1-1（复刻）", difficulty: 1, hazards: ["原版 1-1 结构", "两根短沟", "管道与砖排", "Goomba 巡逻"] },
  { id: 2, name: "World 2-1（复刻·近似）", difficulty: 2, hazards: ["长地上关", "三段沟壑", "管道集群", "砖台与问号"] },
  { id: 3, name: "窄台起步", difficulty: 1, hazards: ["5 格沟壑", "1 格踏石", "零星 Goomba"] },
  { id: 4, name: "连续沟壑", difficulty: 2, hazards: ["5~6 格连沟", "窄踏石接力", "四敌巡逻"] },
  { id: 5, name: "高墙管道", difficulty: 3, hazards: ["3 格高管道堵路", "沟内踏石", "窄地面段"] },
  { id: 6, name: "之字悬梯", difficulty: 4, hazards: ["跨长沟之字上升台", "1~2 格窄落脚", "中段高台"] },
  { id: 7, name: "兽群隘口", difficulty: 5, hazards: ["Goomba 成群贴身", "5~6 格沟壑", "问号补给岛"] },
  { id: 8, name: "高空险道", difficulty: 6, hazards: ["长沟高空 1 格踏石链", "稀疏地面", "高低交替走线"] },
  { id: 9, name: "交错管阵", difficulty: 7, hazards: ["7~8 格宽沟", "交错高墙管道", "窄踏石过渡"] },
  { id: 10, name: "碎石快跳", difficulty: 8, hazards: ["1 格碎石快连跳", "密集敌人", "8 格宽沟"] },
  { id: 11, name: "深渊断桥", difficulty: 9, hazards: ["16~19 格深渊窄砖台", "堆叠敌人", "4 格高管道"] },
  { id: 12, name: "修罗试炼", difficulty: 10, hazards: ["宽沟组合", "高空窄台长廊", "多波敌人", "问号蘑菇补给"] },
];

// 自定义关卡（原 10 关），置于原版复刻关之后。
const CUSTOM_LEVELS = [
  // ---------- 1. 窄台起步 ----------
  {
    name: "窄台起步",
    levelW: 64,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 14 },
      { x: 19, w: 16 },
      { x: 40, w: 24 },
    ],
    platforms: [
      { x: 15, row: -2, w: 1, type: "block" },
      { x: 25, row: -3, w: 2, type: "brick" },
      { x: 30, row: -3, w: 1, type: "question", content: "coin" },
      { x: 36, row: -2, w: 1, type: "block" },
      { x: 46, row: -3, w: 1, type: "question", content: "star" },
    ],
    pipes: [
      { x: 21, w: 2, h: 2 },
      { x: 44, w: 2, h: 3 },
    ],
    coins: [
      { x: 16, row: -3 },
      { x: 37, row: -3 },
      { x: 26, row: -4 },
      { x: 47, row: -4 },
    ],
    goombas: [
      { x: 7, range: 24 },
      { x: 27, range: 24 },
      { x: 50, range: 24 },
    ],
  },

  // ---------- 2. 连续沟壑 ----------
  {
    name: "连续沟壑",
    theme: "underground",
    levelW: 72,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 12 },
      { x: 18, w: 14 },
      { x: 36, w: 12 },
      { x: 54, w: 18 },
    ],
    platforms: [
      { x: 14, row: -2, w: 1, type: "block" },
      { x: 22, row: -3, w: 2, type: "brick" },
      { x: 33, row: -2, w: 1, type: "block" },
      { x: 49, row: -2, w: 1, type: "block" },
      { x: 58, row: -3, w: 2, type: "brick" },
    ],
    pipes: [
      { x: 20, w: 2, h: 2 },
      { x: 38, w: 2, h: 3 },
    ],
    coins: [
      { x: 15, row: -3 },
      { x: 33, row: -3 },
      { x: 50, row: -3 },
      { x: 23, row: -4 },
      { x: 59, row: -4 },
    ],
    decor: [
      { x: 8, row: -8, type: "cloud" },
      { x: 34, row: -9, type: "cloud" },
    ],
    goombas: [
      { x: 7, range: 22 },
      { x: 24, range: 22 },
      { x: 40, range: 22 },
      { x: 60, range: 22 },
    ],
  },

  // ---------- 3. 高墙管道 ----------
  {
    name: "高墙管道",
    levelW: 80,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 10 },
      { x: 16, w: 10 },
      { x: 30, w: 10 },
      { x: 44, w: 10 },
      { x: 58, w: 22 },
    ],
    platforms: [
      { x: 12, row: -3, w: 1, type: "block" },
      { x: 26, row: -3, w: 2, type: "brick" },
      { x: 40, row: -3, w: 1, type: "block" },
      { x: 54, row: -3, w: 2, type: "question" },
    ],
    pipes: [
      { x: 17, w: 2, h: 3 },
      { x: 31, w: 2, h: 3 },
      { x: 45, w: 2, h: 3 },
      { x: 60, w: 2, h: 4 },
    ],
    coins: [
      { x: 13, row: -4 },
      { x: 27, row: -4 },
      { x: 41, row: -4 },
      { x: 55, row: -4 },
    ],
    goombas: [
      { x: 20, range: 16 },
      { x: 34, range: 16 },
      { x: 48, range: 16 },
      { x: 66, range: 24 },
    ],
  },

  // ---------- 4. 之字悬梯 ----------
  {
    name: "之字悬梯",
    theme: "sky",
    levelW: 76,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 12 },
      { x: 34, w: 12 },
      { x: 58, w: 18 },
    ],
    platforms: [
      { x: 14, row: -2, w: 2, type: "brick" },
      { x: 19, row: -3, w: 2, type: "brick" },
      { x: 24, row: -4, w: 2, type: "brick" },
      { x: 29, row: -3, w: 2, type: "question" },
      { x: 48, row: -2, w: 2, type: "brick" },
      { x: 53, row: -3, w: 2, type: "brick" },
    ],
    pipes: [{ x: 37, w: 2, h: 2 }],
    coins: [
      { x: 15, row: -3 },
      { x: 20, row: -4 },
      { x: 25, row: -5 },
      { x: 30, row: -4 },
      { x: 49, row: -3 },
      { x: 54, row: -4 },
    ],
    decor: [
      { x: 10, row: -9, type: "cloud" },
    ],
    goombas: [
      { x: 8, range: 22 },
      { x: 38, range: 22 },
      { x: 62, range: 28 },
    ],
  },

  // ---------- 5. 兽群隘口 ----------
  {
    name: "兽群隘口",
    levelW: 84,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 18 },
      { x: 24, w: 18 },
      { x: 48, w: 18 },
      { x: 72, w: 12 },
    ],
    platforms: [
      { x: 8, row: -4, w: 2, type: "brick" },
      { x: 12, row: -4, w: 1, type: "question" },
      { x: 30, row: -4, w: 2, type: "brick" },
      { x: 56, row: -4, w: 1, type: "question" },
      { x: 76, row: -3, w: 2, type: "brick" },
    ],
    pipes: [
      { x: 27, w: 2, h: 2 },
      { x: 51, w: 2, h: 3 },
    ],
    coins: [
      { x: 20, row: -2 },
      { x: 44, row: -2 },
      { x: 68, row: -2 },
      { x: 9, row: -5 },
      { x: 57, row: -5 },
    ],
    goombas: [
      { x: 5, range: 20 },
      { x: 9, range: 20 },
      { x: 15, range: 20 },
      { x: 28, range: 20 },
      { x: 33, range: 20 },
      { x: 52, range: 20 },
      { x: 57, range: 20 },
      { x: 77, range: 20 },
    ],
  },

  // ---------- 6. 高空险道 ----------
  {
    name: "高空险道",
    levelW: 90,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 10 },
      { x: 40, w: 10 },
      { x: 80, w: 10 },
    ],
    platforms: [
      { x: 13, row: -3, w: 1, type: "brick" },
      { x: 18, row: -4, w: 1, type: "brick" },
      { x: 23, row: -3, w: 1, type: "question" },
      { x: 28, row: -4, w: 1, type: "brick" },
      { x: 33, row: -3, w: 1, type: "brick" },
      { x: 53, row: -3, w: 1, type: "brick" },
      { x: 58, row: -4, w: 1, type: "brick" },
      { x: 63, row: -3, w: 1, type: "question" },
      { x: 68, row: -4, w: 1, type: "brick" },
      { x: 73, row: -3, w: 1, type: "brick" },
    ],
    pipes: [{ x: 42, w: 2, h: 2 }],
    coins: [
      { x: 14, row: -4 },
      { x: 19, row: -5 },
      { x: 24, row: -4 },
      { x: 29, row: -5 },
      { x: 34, row: -4 },
      { x: 54, row: -4 },
      { x: 59, row: -5 },
      { x: 64, row: -4 },
      { x: 69, row: -5 },
      { x: 74, row: -4 },
    ],
    goombas: [
      { x: 6, range: 20 },
      { x: 44, range: 20 },
      { x: 84, range: 20 },
    ],
  },

  // ---------- 7. 交错管阵 ----------
  {
    name: "交错管阵",
    theme: "underwater",
    levelW: 88,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 14 },
      { x: 22, w: 14 },
      { x: 44, w: 14 },
      { x: 66, w: 22 },
    ],
    platforms: [
      { x: 16, row: -3, w: 1, type: "block" },
      { x: 28, row: -5, w: 2, type: "brick" },
      { x: 38, row: -3, w: 1, type: "block" },
      { x: 48, row: -5, w: 2, type: "question" },
      { x: 60, row: -3, w: 1, type: "block" },
    ],
    pipes: [
      { x: 24, w: 2, h: 2 },
      { x: 46, w: 2, h: 3 },
      { x: 68, w: 2, h: 2 },
    ],
    coins: [
      { x: 17, row: -4 },
      { x: 29, row: -6 },
      { x: 39, row: -4 },
      { x: 49, row: -6 },
      { x: 61, row: -4 },
    ],
    decor: [
      { x: 12, row: -6, type: "bush" },
      { x: 66, row: -6, type: "bush" },
    ],
    goombas: [
      { x: 8, range: 24 },
      { x: 26, range: 24 },
      { x: 48, range: 24 },
      { x: 70, range: 24 },
    ],
  },

  // ---------- 8. 碎石快跳 ----------
  {
    name: "碎石快跳",
    levelW: 92,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 12 },
      { x: 20, w: 12 },
      { x: 40, w: 12 },
      { x: 60, w: 12 },
      { x: 80, w: 12 },
    ],
    platforms: [
      { x: 13, row: -3, w: 1, type: "brick" },
      { x: 16, row: -4, w: 1, type: "brick" },
      { x: 33, row: -3, w: 1, type: "brick" },
      { x: 36, row: -4, w: 1, type: "question" },
      { x: 53, row: -3, w: 1, type: "brick" },
      { x: 56, row: -4, w: 1, type: "brick" },
      { x: 73, row: -3, w: 1, type: "brick" },
      { x: 76, row: -4, w: 1, type: "question" },
    ],
    pipes: [
      { x: 22, w: 2, h: 2 },
      { x: 42, w: 2, h: 2 },
      { x: 62, w: 2, h: 3 },
    ],
    coins: [
      { x: 14, row: -4 },
      { x: 17, row: -5 },
      { x: 34, row: -4 },
      { x: 37, row: -5 },
      { x: 54, row: -4 },
      { x: 57, row: -5 },
      { x: 74, row: -4 },
      { x: 77, row: -5 },
    ],
    goombas: [
      { x: 6, range: 20 },
      { x: 26, range: 20 },
      { x: 30, range: 20 },
      { x: 46, range: 20 },
      { x: 50, range: 20 },
      { x: 66, range: 20 },
      { x: 70, range: 20 },
      { x: 86, range: 20 },
    ],
  },

  // ---------- 9. 深渊断桥 ----------
  {
    name: "深渊断桥",
    levelW: 96,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 10 },
      { x: 30, w: 10 },
      { x: 60, w: 10 },
      { x: 86, w: 10 },
    ],
    platforms: [
      { x: 13, row: -3, w: 1, type: "brick" },
      { x: 18, row: -4, w: 1, type: "brick" },
      { x: 23, row: -3, w: 1, type: "brick" },
      { x: 43, row: -3, w: 1, type: "brick" },
      { x: 48, row: -4, w: 1, type: "brick" },
      { x: 53, row: -3, w: 1, type: "question" },
      { x: 73, row: -3, w: 1, type: "brick" },
      { x: 78, row: -4, w: 1, type: "brick" },
    ],
    pipes: [
      { x: 32, w: 2, h: 3 },
      { x: 62, w: 2, h: 4 },
    ],
    coins: [
      { x: 14, row: -4 },
      { x: 19, row: -5 },
      { x: 24, row: -4 },
      { x: 44, row: -4 },
      { x: 49, row: -5 },
      { x: 54, row: -4 },
      { x: 74, row: -4 },
      { x: 79, row: -5 },
    ],
    goombas: [
      { x: 7, range: 20 },
      { x: 33, range: 20 },
      { x: 37, range: 20 },
      { x: 63, range: 20 },
      { x: 67, range: 20 },
      { x: 88, range: 20 },
    ],
  },

  // ---------- 10. 修罗试炼 ----------
  {
    name: "修罗试炼",
    theme: "castle",
    levelW: 108,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 14 },
      { x: 22, w: 12 },
      { x: 40, w: 12 },
      { x: 60, w: 12 },
      { x: 82, w: 26 },
    ],
    platforms: [
      { x: 16, row: -3, w: 1, type: "block" },
      { x: 33, row: -3, w: 1, type: "brick" },
      { x: 37, row: -3, w: 1, type: "question" },
      { x: 54, row: -2, w: 1, type: "brick" },
      { x: 57, row: -3, w: 1, type: "brick" },
      { x: 74, row: -2, w: 1, type: "brick" },
      { x: 77, row: -3, w: 1, type: "question" },
    ],
    pipes: [
      { x: 25, w: 2, h: 2 },
      { x: 43, w: 2, h: 3 },
      { x: 63, w: 2, h: 4 },
      { x: 85, w: 2, h: 2 },
    ],
    coins: [
      { x: 17, row: -4 },
      { x: 34, row: -4 },
      { x: 38, row: -4 },
      { x: 55, row: -3 },
      { x: 58, row: -4 },
      { x: 75, row: -3 },
      { x: 78, row: -4 },
      { x: 86, row: -3 },
    ],
    decor: [
      { x: 10, row: -6, type: "bush" },
      { x: 92, row: -6, type: "bush" },
    ],
    goombas: [
      { x: 8, range: 24 },
      { x: 12, range: 20 },
      { x: 27, range: 20 },
      { x: 45, range: 20 },
      { x: 50, range: 20 },
      { x: 65, range: 20 },
      { x: 70, range: 20 },
      { x: 88, range: 24 },
      { x: 96, range: 24 },
    ],
  },
];

/** 最终关卡表：原版复刻在前，自定义在后。 */
export const LEVELS = [...ORIGINAL_LEVELS, ...CUSTOM_LEVELS];
