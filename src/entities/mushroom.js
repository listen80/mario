/**
 * 蘑菇道具实体。
 *
 * - 从问号砖弹出：先向上浮出一段，再水平移动并受重力落地；
 * - 不参与物理碰撞（NO_OBJECT），由玩家 AABB 重叠拾取；
 * - 拾取后从场景与道具注册表移除，触发玩家变大。
 */
import * as me from "melonjs";
import { ITEM_FRAMES, frameRect, imageReady } from "../data/frames.js";
import { gameState } from "../data/game-state.js";

const W = 16;
const H = 16;
const SPEED = 0.6;
const GRAVITY = 0.35;
const MAX_FALL = 8;
const RISE_FRAMES = 18; // 弹出上浮帧数

class Mushroom extends me.Renderable {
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
      // 弹出上浮阶段
      this.rise -= 1;
      this.body.vel.y = -0.5;
    } else {
      this.body.vel.x = this.dir * SPEED;
      this.body.vel.y += GRAVITY;
      if (this.body.vel.y > MAX_FALL) this.body.vel.y = MAX_FALL;
    }
    return super.update();
  }

  /** 被玩家拾取：注销注册表并从场景移除。 */
  collect() {
    if (this.collected) return;
    this.collected = true;
    const idx = gameState.items.indexOf(this);
    if (idx >= 0) gameState.items.splice(idx, 1);
    me.game.world.removeChild(this);
  }

  /** 拾取后对玩家施加的效果：变大。 */
  apply(player) {
    player.grow();
  }

  draw(renderer) {
    const rect = frameRect(ITEM_FRAMES, "mushroom", 0);
    const img = me.loader.getImage("mario-sprites");

    const dx = this.pos.x;
    const dy = this.pos.y;
    if (rect && imageReady(img)) {
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, dx, dy, W, H);
      return;
    }

    // 占位：橙色方块
    renderer.setColor("#f08030");
    renderer.fillRect(dx, dy, W, H);
  }
}

export default Mushroom;
