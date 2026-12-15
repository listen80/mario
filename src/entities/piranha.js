/**
 * 食人花（Piranha Plant）敌人实体。
 *
 * - 从所在管道口周期性伸缩：升起停留 → 缩回停留，循环往复；
 * - 完全缩回管内时不参与碰撞 / 伤害；露出足够高度后接触玩家造成受伤；
 * - 可被火球命中消灭（复用 `stomp()` 入口）。
 *
 * 美术：源图无干净独立帧，花头由 `svg-frames.js` 内联 SVG 兜底，茎按伸出高度绘制。
 * 移动为垂直手动控制，不依赖内置 Body 重力（与 Goomba/Koopa 一致）。
 */
import * as me from "melonjs";
import { getSvgFrame, svgReady } from "../data/svg-frames.js";
import { gameState } from "../data/game-state.js";
import { burst } from "./particle.js";
import { sfx } from "../audio/sfx.js";

const W = 16;
const H = 24; // 花头 16 + 茎 8
const UP_FRAMES = 80; // 升起并停留帧数
const DOWN_FRAMES = 55; // 缩回停留帧数
const REACH = 8; // 露出超过此高度才判定碰撞 / 伤害
const GRAVITY = 0.35;
const MAX_FALL = 8;
const PIT_Y = 264;

class Piranha extends me.Renderable {
  /**
   * @param {number} x 世界坐标 x（与管道居中对齐）
   * @param {number} pipeTopY 管口世界 y（管道顶面）
   */
  constructor(x, pipeTopY) {
    super(x, pipeTopY - H, W, H);
    this.anchorPoint.set(0, 0);
    this.pipeTop = pipeTopY;

    this.state = "open"; // "open" | "dead"
    this.phase = 0;
    this.extend = 0; // 当前伸出高度（px）
    this.out = false; // 是否露出可碰撞
    this.vy = 0;

    this.body = new me.Body(this, new me.Rect(0, 0, W, H));
    this.body.collisionType = me.collision.types.ENEMY_OBJECT;
    // 只与玩家碰撞，不阻挡其他敌人；垂直位置由 update 手动控制
    this.body.collisionMask = me.collision.types.PLAYER_OBJECT;
    this.body.setMaxVelocity(0, MAX_FALL);
    this.body.ignoreGravity = true;

    this.alwaysUpdate = true;
  }

  /** 被火球 / 无敌星消灭：进入尸体飞出流程。 */
  stomp() {
    if (this.state === "dead") return;
    this.state = "dead";
    this.vy = -5;
    gameState.score += 100;
    burst(this.pos.x + 8, this.pos.y + 8, "#e03020", 6);
    sfx.stomp();
  }

  update() {
    // 尸体飞出：手动积分脱离管口，坠出画面移除
    if (this.state === "dead") {
      this.vy += GRAVITY;
      if (this.vy > MAX_FALL) this.vy = MAX_FALL;
      this.pos.y += this.vy;
      this.body.vel.set(0, 0);
      if (this.pos.y > PIT_Y) me.game.world.removeChild(this);
      return super.update();
    }

    // 周期伸缩：前半段升起，后半段缩回
    const total = UP_FRAMES + DOWN_FRAMES;
    this.phase = (this.phase + 1) % total;
    let t;
    if (this.phase < UP_FRAMES) {
      t = this.phase / UP_FRAMES;
      this.extend = H * t;
    } else {
      t = (this.phase - UP_FRAMES) / DOWN_FRAMES;
      this.extend = H * (1 - t);
    }

    this.pos.y = this.pipeTop - this.extend;
    this.out = this.extend >= REACH;
    this.body.vel.set(0, 0);

    return super.update();
  }

  /** 碰撞回调：伸出状态下接触玩家造成受伤。 */
  onCollision(response, other) {
    if (other.body?.collisionType === me.collision.types.PLAYER_OBJECT && this.out) {
      other.hit();
      return false;
    }
    return false;
  }

  draw(renderer) {
    if (this.extend <= 2) return; // 完全缩回管内，不可见

    const dx = this.pos.x;
    const headH = 16;
    const headY = this.pos.y;

    // 茎：管口向上到花头底部的绿色段
    const stemTop = headY + headH;
    const stemBottom = this.pipeTop;
    if (stemBottom > stemTop) {
      renderer.setColor("#2aa83a");
      renderer.fillRect(dx + 4, stemTop, W - 8, stemBottom - stemTop);
    }

    // 花头（SVG 兜底，取不到回退红色占位块）
    const svg = getSvgFrame("piranha", 0);
    if (svg && svgReady(svg)) {
      renderer.drawImage(svg, 0, 0, 16, 16, dx, headY, W, headH);
    } else {
      renderer.setColor("#e03020");
      renderer.fillRect(dx, headY, W, headH);
      renderer.setColor("#ffffff");
      renderer.fillRect(dx + 3, headY + 6, W - 6, 4);
    }

    // 调试：碰撞盒轮廓（?debug=1）
    if (gameState.debug) {
      renderer.setColor("#ff00ff");
      renderer.strokeRect(dx, this.pos.y, W, H);
    }
  }
}

export default Piranha;
