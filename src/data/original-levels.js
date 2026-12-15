/**
 * 原版复刻关卡（SMB1）。
 *
 * 来源：docs/ref/SMB-1-1-map.png（官方干净横条 3584×240 = 224 列 × 15 行）。
 * 解码工具链：
 *  - tools/inspect-map.mjs   量化调色板 + 逐格平均 RGB
 *  - tools/crop-map.mjs      切段放大人工核对
 *  - tools/decode-map.mjs    16px 砖块矩阵 JSON + 对照预览
 *  - tools/extract-layout.mjs 地面段 / 管道 / 问号 / 金币 / 砖 / 敌人提取
 *
 * 坐标约定同 levels.js：TILE=16，row 0=地面、负数向上；y = groundY + row*TILE。
 *
 * 当前复刻口径（受现有引擎实体/贴图限制的已知近似，见 docs/ORIGINAL-SMB-SPEC.md）：
 *  - Koopa 暂无独立实体，按 Goomba 摆放；
 *  - 终点石块阶梯用砖块台逐级近似；旗杆 / 城堡 / 奖励房暂无实体，暂不生成；
 *  - 问号砖统一顶出蘑菇（原版首个问号为金币）；
 *  - 背景山丘 / 云 / 树为装饰，schema 中无对应实体。
 * 列坐标由颜色网格提取后人工校正，后续可随帧/实体补齐逐格精修。
 */

export const ORIGINAL_LEVELS = [
  {
    name: "World 1-1（复刻）",
    levelW: 208,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 69 },
      { x: 71, w: 15 },
      { x: 89, w: 64 },
      { x: 155, w: 53 },
    ],
    platforms: [
      // 早期砖排 + 问号（row -4）
      { x: 16, row: -4, w: 1, type: "brick" },
      { x: 20, row: -4, w: 1, type: "brick" },
      { x: 21, row: -4, w: 1, type: "question" },
      { x: 22, row: -4, w: 1, type: "brick" },
      { x: 23, row: -4, w: 1, type: "brick" },
      { x: 24, row: -4, w: 1, type: "brick" },
      // 中段砖台 + 问号
      { x: 77, row: -4, w: 1, type: "brick" },
      { x: 78, row: -4, w: 1, type: "question" },
      { x: 79, row: -4, w: 1, type: "brick" },
      { x: 94, row: -4, w: 1, type: "brick" },
      { x: 100, row: -4, w: 1, type: "brick" },
      { x: 101, row: -4, w: 1, type: "question" },
      { x: 106, row: -4, w: 1, type: "brick" },
      { x: 109, row: -4, w: 1, type: "brick" },
      { x: 112, row: -4, w: 1, type: "brick" },
      { x: 118, row: -4, w: 1, type: "brick" },
      { x: 129, row: -4, w: 1, type: "brick" },
      { x: 130, row: -4, w: 1, type: "brick" },
      // 终点简化阶梯（逐级升高，行号限 -6 内）
      { x: 160, row: -1, w: 1, type: "brick" },
      { x: 161, row: -2, w: 1, type: "brick" },
      { x: 162, row: -3, w: 1, type: "brick" },
      { x: 163, row: -4, w: 1, type: "brick" },
    ],
    pipes: [
      { x: 28, w: 2, h: 1 },
      { x: 38, w: 2, h: 2 },
      { x: 46, w: 2, h: 3 },
      { x: 57, w: 2, h: 2 },
    ],
    coins: [
      { x: 20, row: -5 },
      { x: 23, row: -5 },
      { x: 77, row: -5 },
      { x: 100, row: -5 },
    ],
    goombas: [
      { x: 22, range: 24 },
      { x: 40, range: 24 },
      { x: 51, range: 24 },
      { x: 97, range: 24 },
      { x: 114, range: 24 },
      { x: 124, range: 24 },
      { x: 128, range: 24 },
      { x: 174, range: 24 },
    ],
    koopas: [{ x: 111, range: 24 }],
    piranhas: [
      { x: 46, row: -3 },
      { x: 57, row: -2 },
    ],
    decor: [
      { x: 10, row: -8, type: "cloud" },
      { x: 36, row: -9, type: "cloud" },
      { x: 70, row: -8, type: "cloud" },
      { x: 110, row: -9, type: "cloud" },
      { x: 150, row: -8, type: "cloud" },
      { x: 6, row: -2, type: "hill" },
      { x: 140, row: -2, type: "hill" },
      { x: 30, row: -1, type: "bush" },
      { x: 120, row: -1, type: "bush" },
    ],
  },

  // ---------- World 2-1（结构近似；复合图纵向网格有压缩错位，列坐标经人工校正） ----------
  {
    name: "World 2-1（复刻·近似）",
    levelW: 190,
    playerSpawn: { x: 2, y: -24 },
    ground: [
      { x: 0, w: 91 },
      { x: 98, w: 42 },
      { x: 154, w: 36 },
    ],
    platforms: [
      // 砖台（row -3）
      { x: 16, row: -3, w: 3, type: "brick" },
      { x: 65, row: -3, w: 4, type: "brick" },
      { x: 80, row: -3, w: 5, type: "brick" },
      { x: 96, row: -3, w: 4, type: "brick" },
      { x: 118, row: -3, w: 4, type: "brick" },
      { x: 166, row: -3, w: 2, type: "brick" },
      // 问号 / 散砖（row -2）
      { x: 62, row: -2, w: 1, type: "brick" },
      { x: 74, row: -2, w: 4, type: "question" },
      { x: 84, row: -2, w: 3, type: "question" },
      { x: 129, row: -2, w: 1, type: "brick" },
      // 中段沟壑踏石
      { x: 143, row: -2, w: 1, type: "brick" },
      { x: 149, row: -2, w: 1, type: "brick" },
      // 高处问号（row -4）
      { x: 54, row: -4, w: 3, type: "question" },
      // 终点简化阶梯
      { x: 180, row: -1, w: 1, type: "brick" },
      { x: 181, row: -2, w: 1, type: "brick" },
      { x: 182, row: -3, w: 1, type: "brick" },
      { x: 183, row: -4, w: 1, type: "brick" },
    ],
    pipes: [
      { x: 45, w: 2, h: 2 },
      { x: 70, w: 2, h: 2 },
      { x: 104, w: 2, h: 2 },
      { x: 114, w: 2, h: 1 },
      { x: 120, w: 2, h: 3 },
      { x: 127, w: 2, h: 2 },
      { x: 134, w: 2, h: 3 },
      { x: 177, w: 2, h: 2 },
    ],
    coins: [
      { x: 17, row: -4 },
      { x: 66, row: -4 },
      { x: 81, row: -4 },
      { x: 119, row: -4 },
    ],
    goombas: [
      { x: 12, range: 24 },
      { x: 30, range: 24 },
      { x: 110, range: 24 },
      { x: 160, range: 24 },
      { x: 170, range: 24 },
    ],
    koopas: [{ x: 124, range: 24 }],
    piranhas: [
      { x: 120, row: -3 },
      { x: 134, row: -3 },
    ],
  },
];
