/**
 * 蘑菇道具实体。
 *
 * - 从问号砖弹出：先向上浮出一段，再水平移动并受重力落地；
 * - 不参与物理碰撞（NO_OBJECT），由玩家 AABB 重叠拾取；
 * - 拾取后从场景与道具注册表移除，触发玩家变大。
 */
import * as me from "melonjs";
import { ITEM_FRAMES, frameRect, imageReady, fitRect } from "../data/frames.js";
import { gameState } from "../data/game-state.js";
import { groundUnder, wallAhead } from "./item-physics.js";

const W = 16;
const H = 16;
const SPEED = 0.6;
const GRAVITY = 0.35;
const MAX_FALL = 8;
const RISE_FRAMES = 18; // 弹出上浮帧数
const PIT_Y = 264;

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
    this.vy = 0;

    gameState.items.push(this);
    this.alwaysUpdate = true;
  }

  update() {
    if (this.rise > 0) {
      // 弹出上浮阶段（手动上移）
      this.rise -= 1;
      this.pos.y -= 0.5;
      this.vy = 0;
    } else {
      // 重力落地托住
      this.vy += GRAVITY;
      if (this.vy > MAX_FALL) this.vy = MAX_FALL;
      const ground = groundUnder(this.pos, W, H);
      if (ground && this.vy >= 0) {
        this.pos.y = ground.pos.y - H;
        this.vy = 0;
      } else {
        this.pos.y += this.vy;
      }
      // 遇墙折返，贴地行走
      if (wallAhead(this.pos, W, H, this.dir)) this.dir = -this.dir;
      this.pos.x += this.dir * SPEED;
      // 坠崖移除
      if (this.pos.y > PIT_Y) {
        me.game.world.removeChild(this);
        return super.update();
      }
    }
    this.body.vel.set(0, 0); // 手动步进，避免 body 二次积分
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
      const { dw, dh } = fitRect(rect, W, H);
      const cx = Math.round(dx + (W - dw) / 2);
      const cy = dy + (H - dh);
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, cx, cy, dw, dh);
      return;
    }

    // 占位：橙色方块
    renderer.setColor("#f08030");
    renderer.fillRect(dx, dy, W, H);
  }
}

export default Mushroom;
