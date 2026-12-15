/**
 * 背景装饰实体（非碰撞）：云 / 山丘 / 树 / 草丛。
 *
 * 优先使用 `DECOR_FRAMES` 标定的源图矩形；该类型无干净独立帧时回退到占位色块图形。
 * 坐标与平台一致：x 为瓦片列，row 为相对地面行号（负数在上方）。
 *
 * 主题配色取自 assets/sprites/palette.json：山丘绿 #00a800、草丛亮绿 #90d800、树干棕 #603000、云白 #ffffff。
 */
import * as me from "melonjs";
import { DECOR_FRAMES, frameRect, imageReady } from "../data/frames.js";
import { getTheme } from "../data/themes.js";
import { getSvgFrame, svgReady } from "../data/svg-frames.js";

const W = 32;
const H = 32;

const FALLBACK_PALETTE = getTheme("aboveground");

class Decor extends me.Renderable {
  /**
   * @param {number} x 世界坐标 x
   * @param {number} y 世界坐标 y
   * @param {"cloud"|"hill"|"tree"|"bush"} type 装饰类型
   * @param {typeof import("../data/themes.js").THEMES.aboveground} [palette] 主题色板，缺省地上主题
   */
  constructor(x, y, type = "cloud", palette = FALLBACK_PALETTE) {
    super(x, y, W, H);
    this.anchorPoint.set(0, 0);
    this.type = type;
    this.palette = palette;
    this.floating = false;
  }

  draw(renderer) {
    const x = this.pos.x;
    const y = this.pos.y;

    // 1. 优先 atlas 标定帧：按比例缩放、底部对齐，避免宽高比被拉变形
    const rect = frameRect(DECOR_FRAMES, this.type, 0);
    const img = me.loader.getImage("mario-sprites");
    if (rect && imageReady(img)) {
      const scale = Math.min(this.width / rect.w, this.height / rect.h);
      const dw = Math.round(rect.w * scale);
      const dh = Math.round(rect.h * scale);
      const dx = x + Math.round((this.width - dw) / 2);
      const dy = y + (this.height - dh);
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, dx, dy, dw, dh);
      return;
    }

    // 2. SVG 兜底帧（云 / 树 / 草丛；hill 仅用 atlas）
    const svg = getSvgFrame(this.type, 0);
    if (svg && svgReady(svg)) {
      renderer.drawImage(svg, 0, 0, 32, 32, x, y, W, H);
      return;
    }

    // 3. 回退占位图形（颜色取当前主题色板）
    const c = this.palette;
    switch (this.type) {
      case "cloud":
        renderer.setColor(c.cloud);
        renderer.fillRect(x + 4, y + 10, 24, 12);
        renderer.fillRect(x + 8, y + 4, 16, 10);
        break;
      case "hill":
        renderer.setColor(c.hill);
        renderer.fillRect(x + 4, y + 12, 24, 20);
        renderer.fillRect(x + 10, y + 4, 12, 12);
        break;
      case "tree":
        renderer.setColor(c.tree);
        renderer.fillRect(x + 14, y + 18, 4, 14);
        renderer.setColor(c.bush);
        renderer.fillRect(x + 6, y + 2, 20, 18);
        break;
      case "bush":
        renderer.setColor(c.bush);
        renderer.fillRect(x + 2, y + 16, 10, 10);
        renderer.fillRect(x + 12, y + 12, 10, 14);
        renderer.fillRect(x + 22, y + 16, 10, 10);
        break;
      default:
        break;
    }
  }
}

export default Decor;
