/**
 * 占位敌人（栗子仔 / Goomba）。
 *
 * 状态机：
 *  - walk：左右巡逻，碰壁/边缘到边界折返；
 *  - stomped：被踩扁，短暂贴地后尸体向外飞出移除；
 *  - 侧面碰撞由玩家判定并调用玩家受伤逻辑。
 *
 * 美术：行走 / 压扁帧取自 src/data/frames.js 源图矩形，取不到回退占位色块。
 */
import * as me from "melonjs";
import { GOOMBA_FRAMES, frameRect, imageReady, fitRect } from "../data/frames.js";

const W = 16;
const H = 16;
const SPEED = 0.8;
const GRAVITY = 0.35;
const MAX_FALL = 8;
const COLOR = "#8a4a22";
const STOMP_COLOR = "#b98a5a";
const STOMP_FRAMES = 18; // 踩扁贴地停留帧数
const PIT_Y = 264;

class Goomba extends me.Renderable {
  constructor(x, y, range = 64) {
    super(x, y, W, H);
    this.anchorPoint.set(0, 0);
    this.homeX = x;
    this.range = range;
    this.dir = -1;

    // 状态："walk" | "stomped" | "dead"
    this.state = "walk";
    this.stompTimer = 0;

    // 行走动画帧
    this.frameIndex = 0;
    this.animTimer = 0;
    this.vy = 0; // 垂直速度（手动积分）

    this.body = new me.Body(this, new me.Rect(0, 0, W, H));
    this.body.collisionType = me.collision.types.ENEMY_OBJECT;
    // 敌人之间不互相阻挡：只与玩家 / 地形碰撞
    this.body.collisionMask =
      me.collision.types.PLAYER_OBJECT | me.collision.types.WORLD_SHAPE;
    this.body.setMaxVelocity(SPEED, MAX_FALL);
    // 重力由 update 内手动积分，不参与世界重力（避免双重力叠加导致接触判定抖动）
    this.body.ignoreGravity = true;
    this.onGround = false;

    this.alwaysUpdate = true;
  }

  /** 被踩扁：先贴地停留，随后尸体飞出。 */
  stomp() {
    if (this.state !== "walk") return;
    this.state = "stomped";
    this.stompTimer = STOMP_FRAMES;
    this.body.vel.set(0, 0);
    // 踩扁后不再参与碰撞，玩家直接穿过
    this.body.setCollisionMask(me.collision.types.NO_OBJECT);
  }

  /**
   * 前方脚下是否还有实心地形（边缘传感器，防止走出平台）。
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

    if (this.state === "stomped") {
      this.stompTimer -= 1;
      if (this.stompTimer <= 0) {
        // 尸体向上、沿当前方向弹出
        this.state = "dead";
        this.vy = -6;
        this.body.vel.set(this.dir * 2, 0);
      }
      return super.update();
    }

    // 巡逻边界折返（范围约束）
    if (this.pos.x < this.homeX - this.range) this.dir = 1;
    if (this.pos.x > this.homeX + this.range) this.dir = -1;

    // 边缘传感器：前方悬空则折返（不依赖着地标志，避免接触丢帧时走出平台）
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
    this.body.vel.set(0, 0); // 内置 body 不再二次积分

    // 行走动画帧（每 10 帧切一帧）
    this.animTimer += 1;
    if (this.animTimer >= 10) {
      this.animTimer = 0;
      this.frameIndex += 1;
    }

    return super.update();
  }

  onCollision(response, other) {
    const type = other.body?.collisionType;
    // 撞到墙壁 / 管道折返
    if (type === me.collision.types.WORLD_SHAPE) {
      this.dir = -this.dir;
      return true;
    }
    // 与玩家的上下/侧面判定交给 Player.onCollision
    return false;
  }

  draw(renderer) {
    const action = this.state === "walk" ? "walk" : "stomped";
    const rect = frameRect(GOOMBA_FRAMES, action, this.frameIndex);
    const img = me.loader.getImage("mario-sprites");

    const dx = this.pos.x;
    const dy = this.pos.y;
    if (rect && imageReady(img)) {
      const h = action === "stomped" ? Math.floor(H / 2) : H;
      const { dw, dh } = fitRect(rect, W, h);
      const cx = Math.round(dx + (W - dw) / 2);
      const cy = dy + (H - dh);
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, cx, cy, dw, dh);
      return;
    }

    // 占位色块 + 眼睛
    renderer.setColor(this.state === "stomped" ? STOMP_COLOR : COLOR);
    const ph = this.state === "stomped" ? Math.floor(H / 2) : H;
    renderer.fillRect(dx, dy + H - ph, W, ph);
    renderer.setColor("#fff");
    renderer.fillRect(dx + 3, dy + 4, 3, 3);
    renderer.fillRect(dx + 10, dy + 4, 3, 3);
  }
}

export default Goomba;
