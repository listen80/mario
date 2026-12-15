/**
 * 火焰花道具实体。
 *
 * 行为同蘑菇：弹出上浮 → 水平移动受重力落地；不参与物理碰撞，AABB 重叠拾取。
 * 拾取后玩家进入火焰形态（可发射火球）。
 */
import * as me from "melonjs";
import { ITEM_FRAMES, frameRect, imageReady, fitRect } from "../data/frames.js";
import { gameState } from "../data/game-state.js";

const W = 16;
const H = 16;
const SPEED = 0.6;
const GRAVITY = 0.35;
const MAX_FALL = 8;
const RISE_FRAMES = 18;

class Flower extends me.Renderable {
  constructor(x, y) {
    super(x, y, W, H);
    this.anchorPoint.set(0, 0);

    this.body = new me.Body(this, new me.Rect(0, 0, W, H));
    this.body.collisionType = me.collision.types.NO_OBJECT;
    this.body.setMaxVelocity(SPEED, MAX_FALL);

    this.collected = false;
    this.rise = RISE_FRAMES;
    this.dir = 1;

    gameState.items.push(this);
    this.alwaysUpdate = true;
  }

  update() {
    if (this.rise > 0) {
      this.rise -= 1;
      this.body.vel.y = -0.5;
    } else {
      this.body.vel.x = this.dir * SPEED;
      this.body.vel.y += GRAVITY;
      if (this.body.vel.y > MAX_FALL) this.body.vel.y = MAX_FALL;
    }
    return super.update();
  }

  collect() {
    if (this.collected) return;
    this.collected = true;
    const idx = gameState.items.indexOf(this);
    if (idx >= 0) gameState.items.splice(idx, 1);
    me.game.world.removeChild(this);
  }

  /** 拾取后对玩家施加的效果：进入火焰形态。 */
  apply(player) {
    player.setFire();
  }

  draw(renderer) {
    const rect = frameRect(ITEM_FRAMES, "flower", 0);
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
    // 占位：红黄方块
    renderer.setColor("#e03020");
    renderer.fillRect(dx, dy, W, H);
    renderer.setColor("#f0c030");
    renderer.fillRect(dx + 4, dy + 4, W - 8, H - 8);
  }
}

export default Flower;
