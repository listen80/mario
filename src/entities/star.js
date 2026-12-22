/**
 * 无敌星道具实体。
 *
 * 行为同蘑菇：弹出上浮 → 水平移动受重力落地；AABB 重叠拾取。
 * 拾取后玩家短时无敌，接触敌人直接消灭；星两帧已标定，取不到帧时回退黄色星形色块。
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
const RISE_FRAMES = 18;
const PIT_Y = 264;

class Star extends me.Renderable {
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
    this.animTimer = 0;
    this.frameIndex = 0;

    gameState.items.push(this);
    this.alwaysUpdate = true;
  }

  update() {
    if (this.rise > 0) {
      this.rise -= 1;
      this.pos.y -= 0.5;
      this.vy = 0;
    } else {
      this.vy += GRAVITY;
      if (this.vy > MAX_FALL) this.vy = MAX_FALL;
      const ground = groundUnder(this.pos, W, H);
      if (ground && this.vy >= 0) {
        this.pos.y = ground.pos.y - H;
        this.vy = 0;
      } else {
        this.pos.y += this.vy;
      }
      if (wallAhead(this.pos, W, H, this.dir)) this.dir = -this.dir;
      this.pos.x += this.dir * SPEED;
      if (this.pos.y > PIT_Y) {
        me.game.world.removeChild(this);
        return super.update();
      }
    }
    this.body.vel.set(0, 0);
    // 星星两帧闪烁
    this.animTimer += 1;
    if (this.animTimer >= 12) {
      this.animTimer = 0;
      this.frameIndex = 1 - this.frameIndex;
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

  /** 拾取后对玩家施加的效果：进入无敌状态。 */
  apply(player) {
    player.setStar();
  }

  draw(renderer) {
    const rect = frameRect(ITEM_FRAMES, "star", this.frameIndex);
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
    renderer.setColor("#f0d020");
    renderer.fillRect(dx, dy, W, H);
    renderer.setColor("#fff6b0");
    renderer.fillRect(dx + 4, dy + 4, W - 8, H - 8);
  }
}

export default Star;
