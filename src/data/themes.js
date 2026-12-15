/**
 * 主题色板分类：地上 / 地下 / 水下 / 高空 / 城堡。
 *
 * 配色取自 assets/sprites/palette.json（量化主色板），每个主题给出：
 *  - `sky`：天空背景 RGB（[r,g,b]）；
 *  - `cloud` / `hill` / `bush` / `tree`：背景装饰占位图形颜色（云 / 山丘 / 草丛 / 树干）。
 *
 * 关卡 schema 可选 `theme` 字段，缺省 `aboveground`；未识别主题回退地上主题。
 * 帧贴图不受主题染色影响，仅占位装饰与背景按主题取色。
 */

export const THEMES = {
  aboveground: {
    sky: [146, 144, 255],
    cloud: "#ffffff",
    hill: "#00a800",
    bush: "#90d800",
    tree: "#603000",
  },
  underground: {
    sky: [24, 24, 32],
    cloud: "#c0c0c0",
    hill: "#009000",
    bush: "#90d800",
    tree: "#603000",
  },
  underwater: {
    sky: [0, 120, 192],
    cloud: "#a8f0f0",
    hill: "#009090",
    bush: "#00a8ff",
    tree: "#004860",
  },
  sky: {
    sky: [0, 168, 255],
    cloud: "#ffffff",
    hill: "#00a800",
    bush: "#90d800",
    tree: "#603000",
  },
  castle: {
    sky: [32, 28, 40],
    cloud: "#c0c0c0",
    hill: "#787878",
    bush: "#a87800",
    tree: "#603000",
  },
};

/** 合法主题名白名单（校验器与 getTheme 共用）。 */
export const THEME_NAMES = Object.keys(THEMES);

/**
 * 按主题名取色板；未识别或缺省时回退地上主题。
 * @param {string} name 主题名
 * @returns {typeof THEMES.aboveground}
 */
export function getTheme(name) {
  return THEMES[name] || THEMES.aboveground;
}
