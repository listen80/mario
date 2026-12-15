/**
 * 第一关布局配置（瓦片单位）。
 * 场景代码只负责按配置生成实体，不直接写死坐标；后续可迁移到 JSON / Tiled。
 *
 * 坐标约定：
 *  - x / w / count 以瓦片（tile）为单位；
 *  - row 为相对地面的瓦片行数，负数表示在地面上方；
 *  - 敌人 range 为像素巡逻半径。
 */
export const LEVEL1 = {
  tile: 16,
  viewW: 256,
  viewH: 240,
  groundH: 24,
  levelW: 256 * 6,

  playerSpawn: { x: 2, y: -24 },

  // 砖块 / 问号砖排列
  blocks: [
    { x: 4, row: -4, count: 3, type: "brick" },
    { x: 8, row: -4, count: 1, type: "question" },
    { x: 10, row: -4, count: 3, type: "brick" },
    { x: 12, row: -2, count: 1, type: "question" },
  ],

  // 管道（w / h 为瓦片数）
  pipes: [
    { x: 16, w: 2, h: 3 },
    { x: 22, w: 2, h: 4 },
  ],

  // 金币所在瓦片列
  coins: [4, 6, 12, 20, 24],

  // 巡逻敌人（x 瓦片列，range 像素半径）
  goombas: [
    { x: 7, range: 48 },
    { x: 18, range: 64 },
    { x: 26, range: 64 },
  ],
};
