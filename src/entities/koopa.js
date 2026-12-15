/**
 * Koopa（慢慢龟）敌人实体。
 *
 * 状态机：
 *  - walk：左右巡逻，碰壁 / 边缘折返；
 *  - shell：被踩后缩回静止龟壳，玩家侧触踢后高速滑行；
 *  - slide：龟壳滑行，撞墙反弹、撞敌消灭、坠崖移除；
 *  - dead：尸体飞出移除（保留分支，当前龟壳不进入）。
 *
 * 美术：walk 行走帧在素材中被纵向拆散，由 `svg-frames.js` 内联 SVG 兜底；静止壳 / 踢壳滑行走 atlas 标定龟壳帧。
 * 碰撞盒暂用 16×16（原版龟 16×24），盒体对齐列入待办。
 */
import * as me from "melonjs";
import { KOOPA_FRAMES, frameRect, imageReady, fitRect } from "../data/frames.js";
import { getSvgFrame, svgReady } from "../data/svg-frames.js";

const W = 16;
const H = 16;
const SPEED = 0.6;
const KICK_SPEED = 3.6;
const GRAVITY = 0.35;
const MAX_FALL = 8;
const COLOR = "#3fae3a";
const STOMP_COLOR = "#8fc97a";
const PIT_Y = 264;

class Koopa extends me.Renderable {
  constructor(x, y, range = 64) {
    super(x, y, W, H);
    this.anchorPoint.set(0, 0);
    this.homeX = x;
    this.range = range;
    this.dir = -1;

    this.state = "walk"; // "walk" | "shell" | "slide" | "dead"
    this.sliding = false; // 是否为被踢出的滑行龟壳

    this.frameIndex = 0;
    this.animTimer = 0;
    this.vy = 0; // 垂直速度（手动积分）

    this.body = new me.Body(this, new me.Rect(0, 0, W, H));
    this.body.collisionType = me.collision.types.ENEMY_OBJECT;
    // 敌人之间不互相阻挡（滑行龟壳由 update 内主动判定撞敌）
    this.body.collisionMask =
      me.collision.types.PLAYER_OBJECT | me.collision.types.WORLD_SHAPE;
    this.body.setMaxVelocity(KICK_SPEED, MAX_FALL);
    // 重力由 update 内手动积分，不参与世界重力（避免双重力叠加导致接触判定抖动）
    this.body.ignoreGravity = true;
    this.onGround = false;

    this.alwaysUpdate = true;
  }

  /** 被踩：walk → 静止龟壳。 */
  stomp() {
    if (this.state !== "walk") return;
    this.state = "shell";
    this.sliding = false;
    this.body.vel.set(0, 0);
  }

  /** 玩家踢龟壳：进入滑行状态，沿给定方向高速弹出。 */
  kick(facing = 1) {
    if (this.state !== "shell") return;
    this.state = "slide";
    this.sliding = true;
    this.dir = facing;
    this.vy = -2.5;
    this.body.vel.set(0, 0);
  }

  /**
   * 前方脚下是否还有实心地形（边缘传感器）。
   * 前探一条从脚底向下延伸的窄竖条，容忍着地接触丢帧；不依赖 onGround。
   */
  _groundAhead() {
    const probeX = this.dir === 1 ? this.pos.x + W + 2 : this.pos.x - 6;
    const footY = this.pos.y + H - 4;
    for (const o of me.game.world.children) {
      if (o.body?.collisionType !== me.collision.types.WORLD_SHAPE) continue;
      const overlapX = probeX < o.pos.x + o.width && probeX + 4 > o.pos.x;
      const overlapY = footY < o.pos.y + o.height && footY + 16 > o.pos.y;
      if (overlapX && overlapY) return true;
    }
    return false;
  }

  /** 脚下当前是否有实心地形（用于手动托住脚底）。 */
  _groundUnder() {
    const bottom = this.pos.y + H;
    for (const o of me.game.world.children) {
      if (o.body?.collisionType !== me.collision.types.WORLD_SHAPE) continue;
      const overlapX = this.pos.x < o.pos.x + o.width && this.pos.x + W > o.pos.x;
      const overlapY = bottom >= o.pos.y && this.pos.y < o.pos.y + o.height;
      if (overlapX && overlapY) return o;
    }
    return null;
  }

  /** 滑行中命中其他敌人：踩扁对方。 */
  _hitEnemies() {
    for (const e of me.game.world.children) {
      if (e === this) continue;
      if (e.body?.collisionType !== me.collision.types.ENEMY_OBJECT) continue;
      if (
        this.pos.x < e.pos.x + e.width && this.pos.x + W > e.pos.x &&
        this.pos.y < e.pos.y + e.height && this.pos.y + H > e.pos.y
      ) {
        e.stomp?.();
      }
    }
  }

  update() {
    // 尸体飞出：手动积分脱离地面，坠出画面移除
    if (this.state === "dead") {
      this.vy += GRAVITY;
      if (this.vy > MAX_FALL) this.vy = MAX_FALL;
      this.pos.x += this.body.vel.x;
      this.pos.y += this.vy;
      this.body.vel.set(0, 0);
      if (this.pos.y > PIT_Y) me.game.world.removeChild(this);
      return super.update();
    }

    // 滑行龟壳：恒定水平速度 + 重力，主动撞敌判定
    if (this.state === "slide") {
      this.pos.x += this.dir * KICK_SPEED;
      this.vy += GRAVITY;
      if (this.vy > MAX_FALL) this.vy = MAX_FALL;
      this.pos.y += this.vy;
      this.body.vel.set(0, 0);
      this._hitEnemies();
      if (this.pos.y > PIT_Y) me.game.world.removeChild(this);
      return super.update();
    }

    // 静止龟壳：仅受重力保持贴地，不移动
    if (this.state === "shell") {
      this.vy += GRAVITY;
      if (this.vy > MAX_FALL) this.vy = MAX_FALL;
      const ground = this._groundUnder();
      if (ground && this.vy >= 0) {
        this.pos.y = ground.pos.y - H;
        this.vy = 0;
      } else {
        this.pos.y += this.vy;
      }
      this.body.vel.set(0, 0);
      return super.update();
    }

    // walk 巡逻：范围约束 + 边缘折返
    if (this.pos.x < this.homeX - this.range) this.dir = 1;
    if (this.pos.x > this.homeX + this.range) this.dir = -1;
    if (!this._groundAhead()) this.dir = -this.dir;

    // 水平手动步进（不依赖内置 body 速度，避免速度/方向不同步）
    this.pos.x += this.dir * SPEED;

    // 垂直重力 + 脚下地形托住
    this.vy += GRAVITY;
    if (this.vy > MAX_FALL) this.vy = MAX_FALL;
    const ground = this._groundUnder();
    if (ground && this.vy >= 0) {
      this.pos.y = ground.pos.y - H;
      this.vy = 0;
    } else {
      this.pos.y += this.vy;
    }
    this.onGround = !!ground;
    this.body.vel.set(0, 0);

    this.animTimer += 1;
    if (this.animTimer >= 10) {
      this.animTimer = 0;
      this.frameIndex += 1;
    }

    return super.update();
  }

  onCollision(response, other) {
    const type = other.body?.collisionType;
    if (type === me.collision.types.WORLD_SHAPE) {
      // 滑行龟壳撞墙反弹
      if (this.state === "slide") {
        this.dir = -this.dir;
        this.body.vel.y = Math.min(this.body.vel.y, 0);
      } else {
        this.dir = -this.dir;
      }
      return true;
    }
    return false;
  }

  draw(renderer) {
    const shell = this.state === "shell" || this.state === "slide";
    const rect = shell
      ? frameRect(KOOPA_FRAMES, "shell", this.frameIndex)
      : frameRect(KOOPA_FRAMES, "walk", this.frameIndex);
    const img = me.loader.getImage("mario-sprites");

    const dx = this.pos.x;
    const dy = this.pos.y;
    if (rect && imageReady(img)) {
      const { dw, dh } = fitRect(rect, W, H);
      const fx = dx + Math.round((W - dw) / 2);
      const fy = dy + (H - dh);
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, fx, fy, dw, dh);
      return;
    }

    // 行走帧 SVG 兜底（龟壳帧走 atlas）
    if (!shell) {
      const svg = getSvgFrame("koopaWalk", this.frameIndex);
      if (svg && svgReady(svg)) {
        renderer.drawImage(svg, 0, 0, 16, 16, dx, dy, W, H);
        return;
      }
    }

    renderer.setColor(shell ? COLOR : STOMP_COLOR);
    renderer.fillRect(dx, dy, W, H);
    renderer.setColor("#fff");
    renderer.fillRect(dx + 3, dy + 4, 3, 3);
    renderer.fillRect(dx + 10, dy + 4, 3, 3);
  }
}

export default Koopa;
