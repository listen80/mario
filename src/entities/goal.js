/**
 * 关卡终点结构（非碰撞背景）：
 *  - Castle：通关城堡，优先使用源图砖块帧（GOAL_FRAMES.castle），缺帧时回退砖块占位图形。
 *  - FlagPole：终点旗杆，源图细帧纵向拆散，实体内以像素形绘制（绿杆 + 顶球 + 红旗）。
 *
 * 二者都不参与碰撞，仅作为关卡右端的终点标识；通关判定仍由 PlayScreen 的 endX 触发。
 */
import * as me from "melonjs";
import { GOAL_FRAMES, frameRect, imageReady } from "../data/frames.js";

const CASTLE_W = 96;
const POLE_HEIGHT = 128;
const POLE_WIDTH = 4;

// 主题色（与 palette.json / 装饰层一致）
const CASTLE_BRICK = "#a86000";
const CASTLE_DOOR = "#000000";
const POLE_COLOR = "#3fae3a";
const POLE_BALL = "#90d800";
const FLAG_COLOR = "#e03020";

/** 通关城堡背景，底部对齐地面。 */
class Castle extends me.Renderable {
  /**
   * @param {number} x 世界坐标 x（城堡左下角）
   * @param {number} groundY 地面顶边 y
   */
  constructor(x, groundY) {
    super(x, groundY - CASTLE_W, CASTLE_W, CASTLE_W);
    this.groundY = groundY;
    this.floating = false;
  }

  draw(renderer) {
    const rect = frameRect(GOAL_FRAMES, "castle", 0);
    const img = me.loader.getImage("mario-sprites");

    if (rect && imageReady(img)) {
      const h = Math.round((CASTLE_W * rect.h) / rect.w);
      const y = this.groundY - h;
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, this.pos.x, y, CASTLE_W, h);
      return;
    }

    // 回退占位：砖块城堡（垛口 + 城门）
    const x = this.pos.x;
    const y = this.groundY;
    renderer.setColor(CASTLE_BRICK);
    renderer.fillRect(x, y - 64, CASTLE_W, 64);
    // 顶部垛口
    for (let i = 0; i < 4; i++) {
      renderer.fillRect(x + i * 24, y - 76, 16, 12);
    }
    // 城门（黑色）
    renderer.setColor(CASTLE_DOOR);
    renderer.fillRect(x + 36, y - 36, 24, 36);
  }
}

/** 终点旗杆背景，底部对齐地面。 */
class FlagPole extends me.Renderable {
  /**
   * @param {number} x 世界坐标 x（旗杆左下角）
   * @param {number} groundY 地面顶边 y
   */
  constructor(x, groundY) {
    super(x, groundY - POLE_HEIGHT, POLE_WIDTH, POLE_HEIGHT);
    this.groundY = groundY;
    this.floating = false;
  }

  draw(renderer) {
    const x = this.pos.x;
    const top = this.groundY - POLE_HEIGHT;

    // 杆身
    renderer.setColor(POLE_COLOR);
    renderer.fillRect(x, top + 8, POLE_WIDTH, POLE_HEIGHT - 8);

    // 顶球
    renderer.setColor(POLE_BALL);
    renderer.fillRect(x - 2, top, 8, 8);

    // 红旗（像素块旗面，朝右侧）
    renderer.setColor(FLAG_COLOR);
    renderer.fillRect(x + POLE_WIDTH, top + 12, 14, 10);
    renderer.fillRect(x + POLE_WIDTH, top + 22, 10, 6);
  }
}

export { Castle, FlagPole };
