/**
 * 金币收集品实体。
 *
 * - 三帧金币贴图循环（帧位见 `src/data/frames.js`）；
 * - 不参与物理碰撞（NO_OBJECT），由玩家做 AABB 重叠判定后收集；
 * - 收集后从场景移除并累计金币数。
 */
import * as me from "melonjs";
import { ITEM_FRAMES, frameRect, imageReady, fitRect } from "../data/frames.js";

const W = 16;
const H = 16;
const FRAME_TICKS = 10; // 每帧停留帧数

class Coin extends me.Renderable {
  constructor(x, y) {
    super(x, y, W, H);
    this.anchorPoint.set(0, 0);

    this.body = new me.Body(this, new me.Rect(0, 0, W, H));
    this.body.collisionType = me.collision.types.NO_OBJECT;
    this.body.gravityScale = 0; // 金币悬浮，不受重力下落

    this.frameIndex = 0;
    this.animTimer = 0;
    this.collected = false;

    this.alwaysUpdate = true;
  }

  update() {
    this.animTimer += 1;
    if (this.animTimer >= FRAME_TICKS) {
      this.animTimer = 0;
      this.frameIndex += 1;
    }
    return super.update();
  }

  draw(renderer) {
    const rect = frameRect(ITEM_FRAMES, "coin", this.frameIndex);
    const img = me.loader.getImage("mario-sprites");

    const dx = this.pos.x;
    const dy = this.pos.y;
    if (rect && imageReady(img)) {
      const { dw, dh } = fitRect(rect, W, H);
      const fx = this.pos.x + Math.round((W - dw) / 2);
      const fy = this.pos.y + (H - dh);
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, fx, fy, dw, dh);
      return;
    }

    // 占位：金色竖条
    renderer.setColor("#f5c518");
    renderer.fillRect(dx + 3, dy, W - 6, H);
  }
}

export default Coin;
