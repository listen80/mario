/**
 * 玩家实体。
 *
 * 当前实现：
 *  - 左右移动、地面摩擦、跳跃（小跳/大跳）、重力、落地判定；
 *  - 与敌人碰撞：从上方踩扁敌人并回弹，侧面接触则受伤；
 *  - 受伤后短暂无敌帧；死亡后弹出并在出生点重生。
 *
 * 美术：idle/run/jump 帧取自 src/data/frames.js 源图矩形，取不到回退占位色块。
 */
import * as me from "melonjs";
import { PLAYER_FRAMES, frameRect, imageReady, fitRect } from "../data/frames.js";
import { gameState, TIME_LIMIT } from "../data/game-state.js";
import Fireball from "./fireball.js";
import { sfx } from "../audio/sfx.js";
import { burst } from "./particle.js";

const PLAYER_COLOR = "#e23b22";
const PLAYER_W = 16;
const PLAYER_H_SMALL = 24;
const PLAYER_H_BIG = 36;
const PLAYER_H = PLAYER_H_SMALL;

// 手感参数（60fps 基准，单位 px / 帧）
// 参照 NES SMB1 实测：走速 1.5、跑速 2.5 px/帧；重力分上升（按键保持）与下落（松开）两档；
// 终端下落速度约 4.0 px/帧。数值为贴合现有可玩度的近似值，完整对照见 docs/ORIGINAL-SMB-SPEC.md。
const MOVE_ACCEL = 0.14;
const MOVE_MAX = 1.5;
const RUN_ACCEL = 0.16;
const RUN_MAX = 2.5; // 按住奔跑键（Shift）时的最高速度
const AIR_ACCEL = 0.12;
const JUMP_VELOCITY_WALK = -7.5; // 步行起跳初速（≈3.5 格）
const JUMP_VELOCITY_RUN = -8.5; // 奔跑起跳初速（≈4.5 格）
const GRAVITY_HELD = 0.38; // 上升且跳跃键保持时的重力（轻档，托住上升弧线）
const GRAVITY_FALL = 0.40; // 松开跳跃键 / 下落时的重重力
const MAX_FALL = 4.2; // 终端下落速度
const FRICTION = 0.12; // 地面松开方向后的减速
const PIT_Y = 264; // 坠崖判定线（画面高 240 + 地面高 24），越过即重生
const STEP_HEIGHT = 16; // 单格台阶自动跨越的最大抬升高度（1 个瓦片）

// 受伤 / 死亡参数
const INVINCIBLE_FRAMES = 90; // 受击后无敌帧数
const DEAD_POP_VELOCITY = -6; // 死亡弹出初速度
const DEAD_RESPAWN_FRAMES = 90; // 死亡到重生帧数
const STAR_FRAMES = 600; // 无敌星持续帧数（约 10 秒）

class Player extends me.Sprite {
  constructor(x, y, settings = {}) {
    super(x, y, {
      image: "mario-sprites",
      anchorPoint: { x: 0, y: 0 },
    });

    // Renderable 尺寸显式锁定为碰撞盒大小：Sprite 未传帧尺寸时会按整张图集
    // （1188×1711）撑大 bounds，影响视口剔除与后续按 this.width 的逻辑。
    this.width = PLAYER_W;
    this.height = PLAYER_H_SMALL;

    // 物理体
    this.body = new me.Body(this, new me.Rect(0, 0, PLAYER_W, PLAYER_H));
    this.body.collisionType = me.collision.types.PLAYER_OBJECT;
    // 纵向上限放宽到 ±10：上跳初速需要超过 MAX_FALL；终端下落速度仍由 update 内手动封顶
    this.body.setMaxVelocity(RUN_MAX, 10);
    // 玩家重力完全由 update 内手动分档积分，不参与世界重力（避免双重力叠加）
    this.body.ignoreGravity = true;

    // 朝向：1 右，-1 左
    this.facing = 1;
    this.onGround = false;
    this._groundGrace = 0; // 着地宽限帧：接触检测丢帧时短暂保持着地（兼土狼时间）

    // 状态
    this.spawnPoint = { x, y };
    this.invincible = 0;
    this.dead = false;
    this.gameOver = false;
    this.deadTimer = 0;
    this.big = false; // 大形态标记
    this.fire = false; // 火焰形态标记
    this.star = false; // 无敌星状态
    this.starTimer = 0; // 无敌剩余帧数
    this.fireCooldown = 0; // 发射火球冷却帧数

    // 动画帧
    this.frameIndex = 0;
    this.animTimer = 0;
    this.action = "idle";

    // 场景内金币实例（由 PlayScreen 注入）
    this.coins = [];
    // 关卡世界宽度（px），由 PlayScreen 注入，供火球判定右界
    this.levelW = Infinity;

    this.alwaysUpdate = true;
  }

  /** 绑定键盘按键（在场景 onResetEvent 中调用一次）。 */
  static bindKeys() {
    me.input.bindKey(me.input.KEY.LEFT, "left");
    me.input.bindKey(me.input.KEY.A, "left");
    me.input.bindKey(me.input.KEY.RIGHT, "right");
    me.input.bindKey(me.input.KEY.D, "right");
    // jump 为“按住保持”动作，不能用一次性锁：否则按住时后续帧读不到按键，上升会被提前切重重力
    me.input.bindKey(me.input.KEY.SPACE, "jump", false);
    me.input.bindKey(me.input.KEY.W, "jump", false);
    me.input.bindKey(me.input.KEY.UP, "jump", false);
    me.input.bindKey(me.input.KEY.ENTER, "confirm");
    me.input.bindKey(me.input.KEY.X, "fire");
    me.input.bindKey(me.input.KEY.J, "fire");
    me.input.bindKey(me.input.KEY.SHIFT, "run");
  }

  /** 松开跳跃键截断上升速度，实现小跳 / 大跳。 */
  onKeyUp(action) {
    if (action === "jump" && this.body.vel.y < -2) {
      this.body.vel.y = -2;
    }
  }

  /** 受伤：火焰形态先退回大形态，大形态缩回小形态；小形态进入死亡流程。 */
  hit() {
    if (this.dead || this.invincible > 0) return;
    if (this.star) return; // 无敌状态不受伤害
    if (this.fire) {
      this.loseFire();
      sfx.hit();
      return;
    }
    if (this.big) {
      this.shrink();
      sfx.hit();
      return;
    }
    this.dead = true;
    this.deadTimer = DEAD_RESPAWN_FRAMES;
    this.body.vel.set(0, DEAD_POP_VELOCITY);
    sfx.die();
  }

  /** 回到出生点并解除死亡状态，给予短暂无敌。 */
  respawn() {
    this.dead = false;
    this.deadTimer = 0;
    this.pos.set(this.spawnPoint.x, this.spawnPoint.y);
    this.body.vel.set(0, 0);
    this.invincible = INVINCIBLE_FRAMES;
    gameState.time = TIME_LIMIT; // 重生后倒计时复位
  }

  /**
   * 扣一条命：仍有余命则回出生点重生；命尽进入游戏结束状态（停止控制与碰撞）。
   */
  loseLife() {
    gameState.lives -= 1;
    if (gameState.lives <= 0) {
      this.gameOver = true;
      this.dead = false;
      this.body.vel.set(0, 0);
      this.body.setCollisionMask(me.collision.types.NO_OBJECT);
    } else {
      this.respawn();
    }
  }

  /**
   * 单格台阶自动跨越：着地且朝某方向移动时，若前方实心块顶面距脚底不超过一格，
   * 且上方有足够站立空间，就抬升到台阶顶面；高于一格的墙（管道等）保持被挡住。
   * @returns {boolean} 本帧是否完成了抬升
   */
  _tryStepUp(dir) {
    const h = this.currentH();
    const feetY = this.pos.y + h;
    // 前探传感器向前多伸 3px：侧面碰撞把玩家推出前就先探测到台阶，避免被挡在砖外
    const aheadX = dir === 1 ? this.pos.x + PLAYER_W : this.pos.x - 8;
    const probe = { x: aheadX, y: this.pos.y, w: 8, h };

    for (const o of me.game.world.children) {
      if (o.body?.collisionType !== me.collision.types.WORLD_SHAPE) continue;
      if (o.type === "oneway") continue; // 单向平台侧面不构成台阶
      const ox = o.pos.x;
      const oy = o.pos.y;
      const ow = o.width;
      const oh = o.height;
      const hit =
        probe.x < ox + ow && probe.x + probe.w > ox &&
        probe.y < oy + oh && probe.y + probe.h > oy;
      if (!hit) continue;

      const rise = feetY - oy; // 正值=向上抬脚；负值=顶面高于脚底（头顶方向）
      // 只允许跨越有实际抬升（>1px）的单格台阶；平地不触发，避免每帧重新吸附造成抖动
      if (rise < 1 || rise > STEP_HEIGHT) continue;

      // 站立空间：玩家落到该顶面后，身体不能压进别的实心块
      const stand = { x: this.pos.x, y: oy - h, w: PLAYER_W, h };
      let headroom = true;
      for (const p of me.game.world.children) {
        if (p === o || p.body?.collisionType !== me.collision.types.WORLD_SHAPE) continue;
        if (p.type === "oneway") continue;
        if (
          stand.x < p.pos.x + p.width && stand.x + stand.w > p.pos.x &&
          stand.y < p.pos.y + p.height && stand.y + stand.h > p.pos.y
        ) {
          headroom = false;
          break;
        }
      }
      if (!headroom) continue;

      this.pos.y = oy - h;
      this.body.vel.y = 0;
      this.onGround = true;
      return true;
    }
    return false;
  }

  /** 当前碰撞盒高度（随大小形态切换）。 */
  currentH() {
    return this.big ? PLAYER_H_BIG : PLAYER_H_SMALL;
  }

  /**
   * 脚下实心地形探针（不含单向平台）。用于在引擎接触检测单帧丢帧时
   * 自行判断是否仍站在实心上，避免着地标志闪烁导致每帧下坠-托回振荡。
   * @returns {object|null} 脚下实心地形实体
   */
  _groundUnder() {
    const h = this.currentH();
    const bottom = this.pos.y + h;
    for (const o of me.game.world.children) {
      if (o.body?.collisionType !== me.collision.types.WORLD_SHAPE) continue;
      if (o.type === "oneway") continue;
      const overlapX = this.pos.x < o.pos.x + o.width && this.pos.x + PLAYER_W > o.pos.x;
      const overlapY = bottom >= o.pos.y - 1 && this.pos.y < o.pos.y + o.height;
      if (overlapX && overlapY) return o;
    }
    return null;
  }

  /** 世界坐标 AABB 重叠判定（与给定 Renderable 道具/金币）。 */
  _overlaps(other) {
    const ax = this.pos.x;
    const ay = this.pos.y;
    const aw = PLAYER_W;
    const ah = this.currentH();
    const bx = other.pos.x;
    const by = other.pos.y;
    const bw = other.width;
    const bh = other.height;
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  /** 拾取蘑菇：进入大形态，加高碰撞盒并上移保持脚底不变。 */
  grow() {
    if (this.big) return;
    this.big = true;
    const shape = this.body.getShape(0);
    if (shape && typeof shape.resize === "function") {
      shape.resize(PLAYER_W, PLAYER_H_BIG);
    }
    this.height = PLAYER_H_BIG;
    this.pos.y -= PLAYER_H_BIG - PLAYER_H_SMALL;
    gameState.score += 1000;
  }

  /** 拾取火焰花：确保大形态并进入火焰形态。 */
  setFire() {
    if (!this.big) this.grow();
    this.fire = true;
    gameState.score += 1000;
  }

  /** 火焰形态受击：退回大形态并给无敌帧，保留大碰撞盒。 */
  loseFire() {
    this.fire = false;
    this.invincible = INVINCIBLE_FRAMES;
  }

  /** 拾取无敌星：进入限时无敌。 */
  setStar() {
    this.star = true;
    this.starTimer = STAR_FRAMES;
    gameState.score += 1000;
  }

  /** 无敌结束。 */
  loseStar() {
    this.star = false;
    this.starTimer = 0;
  }

  /** 大形态受击：缩回小形态，降低碰撞盒并下移保持脚底，给短暂无敌帧。 */
  shrink() {
    if (!this.big) return;
    this.big = false;
    this.fire = false;
    const shape = this.body.getShape(0);
    if (shape && typeof shape.resize === "function") {
      shape.resize(PLAYER_W, PLAYER_H_SMALL);
    }
    this.height = PLAYER_H_SMALL;
    this.pos.y += PLAYER_H_BIG - PLAYER_H_SMALL;
    this.invincible = INVINCIBLE_FRAMES;
  }

  update(dt) {
    // 死亡流程：弹出上升，计时后扣命
    if (this.dead) {
      this.action = "jump";
      this.body.vel.y += GRAVITY_FALL;
      this.deadTimer -= 1;
      if (this.deadTimer <= 0) this.loseLife();
      return super.update(dt);
    }

    // 命尽：停止控制与移动
    if (this.gameOver) {
      return super.update(dt);
    }

    // 坠入沟壑：越过坠崖线直接扣命
    if (this.pos.y > PIT_Y) {
      this.loseLife();
      return super.update(dt);
    }

    if (this.invincible > 0) this.invincible -= 1;

    // 无敌星倒计时
    if (this.star) {
      this.starTimer -= 1;
      if (this.starTimer <= 0) this.loseStar();
    }

    const runKey = me.input.isKeyPressed("run");
    const maxV = runKey ? RUN_MAX : MOVE_MAX;
    const accel = this.onGround ? (runKey ? RUN_ACCEL : MOVE_ACCEL) : AIR_ACCEL;
    let dir = 0;

    if (me.input.isKeyPressed("left")) dir -= 1;
    if (me.input.isKeyPressed("right")) dir += 1;

    if (dir !== 0) {
      this.facing = dir;
      this.body.vel.x += dir * accel;
      if (this.body.vel.x > maxV) this.body.vel.x = maxV;
      if (this.body.vel.x < -maxV) this.body.vel.x = -maxV;
    } else if (this.onGround) {
      const friction = FRICTION;
      if (this.body.vel.x > 0) this.body.vel.x = Math.max(0, this.body.vel.x - friction);
      else if (this.body.vel.x < 0) this.body.vel.x = Math.min(0, this.body.vel.x + friction);
    }

    // 着地态：adapter 每帧做接触检测，静止贴合时可能丢帧；接触消失后保留宽限帧，
    // 避免着地标志/垂直速度逐帧闪烁，同时作为短土狼时间（走出边缘一小段内仍可起跳）。
    // 引擎接触单帧丢帧时，用自有脚下探针兜底：脚下仍有实心块就保持着地，不进入下落分支。
    const adapter = me.game.world.adapter;
    const adapterGrounded = adapter?.isGrounded
      ? adapter.isGrounded(this)
      : this.body.onSurface && !this.body.falling && !this.body.jumping;
    const groundUnder = this._groundUnder();
    if (adapterGrounded) {
      this.onGround = true;
      this._groundGrace = 10;
    } else if (this._groundGrace > 0) {
      this._groundGrace -= 1;
      this.onGround = true;
    } else if (this.onGround && groundUnder && this.body.vel.y >= 0) {
      this.onGround = true;
      this._groundGrace = 6;
    } else {
      this.onGround = false;
    }

    // 跳跃（仅着地时触发）；初速随步行 / 奔跑分档
    // jump 状态每帧只读一次，供触发与“是否按住保持轻重力”两处复用，避免重复读取
    const jumpKey = me.input.isKeyPressed("jump");
    const runHeld = runKey || Math.abs(this.body.vel.x) > MOVE_MAX;
    if (jumpKey && this.onGround) {
      this.body.vel.y = runHeld ? JUMP_VELOCITY_RUN : JUMP_VELOCITY_WALK;
      this.onGround = false;
      this._groundGrace = 0;
      sfx.jump();
    }

    // 重力：地面上清零残留垂直速度，保持静止（避免落地后上下抖动）；
    // 空中上升且按键保持用轻重力，松开 / 下落用重重力，并限制终端下落速度
    if (this.onGround) {
      this.body.vel.y = 0;
      // 托底对齐：脚底贴到脚下实心块顶面，消除残留下坠导致的像素级微振荡
      const g = this._groundUnder();
      if (g) this.pos.y = g.pos.y - this.currentH();
    } else {
      const holdingJump = jumpKey;
      const gravity = holdingJump && this.body.vel.y < 0 ? GRAVITY_HELD : GRAVITY_FALL;
      this.body.vel.y += gravity;
      if (this.body.vel.y > MAX_FALL) this.body.vel.y = MAX_FALL;
    }

    // 单格台阶自动跨越：非跳跃上升且有水平输入时探测前方台阶
    // （贴墙时内置着地标志可能短暂失效，故不以 onGround 为唯一前提；探测内部仍限制抬升不超过一格）
    if (dir !== 0 && !this.body.jumping) this._tryStepUp(dir);

    // 火焰形态：发射火球（带冷却）
    if (this.fireCooldown > 0) this.fireCooldown -= 1;
    if (this.fire && me.input.isKeyPressed("fire") && this.fireCooldown <= 0) {
      const fx = this.facing === 1 ? this.pos.x + PLAYER_W : this.pos.x - 12;
      const fb = new Fireball(fx, this.pos.y + 4, this.facing, this.levelW);
      me.game.world.addChild(fb);
      sfx.fire();
      this.fireCooldown = 20;
    }

    // 动作状态与动画帧（run 每 8 帧切一帧）
    const running = this.onGround && Math.abs(this.body.vel.x) > 0.2;
    this.action = !this.onGround ? "jump" : running ? "run" : "idle";
    if (this.action === "run") {
      this.animTimer += 1;
      if (this.animTimer >= 8) {
        this.animTimer = 0;
        this.frameIndex += 1;
      }
    } else {
      this.animTimer = 0;
      this.frameIndex = 0;
    }

    // 金币重叠收集：AABB 命中即移除并计数
    // 注意：v20 的 body.bounds 为局部坐标，不能直接相互 overlaps；
    // 这里用世界坐标 pos + 碰撞盒尺寸手工做 AABB 判断。
    for (const coin of this.coins) {
      if (coin.collected) continue;
      if (this._overlaps(coin)) {
        coin.collected = true;
        gameState.coins += 1;
        gameState.score += 100;
        sfx.coin();
        burst(coin.pos.x + 8, coin.pos.y + 8, "#f0c030", 4);
        // 每累计 100 金币奖励一条命
        if (gameState.coins >= 100) {
          gameState.coins -= 100;
          gameState.lives += 1;
        }
        me.game.world.removeChild(coin);
      }
    }

    // 道具拾取（蘑菇等）：重叠即收集并变大。
    // 遍历拷贝一份注册表：collect()/removeItem 会 splice 原数组，直接遍历可能跳过同帧后续道具。
    for (const item of [...gameState.items]) {
      if (item.collected) continue;
      if (this._overlaps(item)) {
        item.collect();
        item.apply?.(this);
        sfx.powerup();
        burst(this.pos.x + 8, this.pos.y + 8, "#ffffff", 8);
      }
    }

    return super.update(dt);
  }

  /**
   * 碰撞回调。
   * 地形实心；敌人按上下方位区分踩扁 / 受伤。
   * @returns {boolean} true 表示实心碰撞响应
   */
  onCollision(response, other) {
    const type = other.body?.collisionType;

    if (type === me.collision.types.WORLD_SHAPE) {
      if (other.type === "oneway") {
        // 单向平台：只有从上方落下时才算站立，侧面 / 下方可穿过
        if (response.overlapN.y < 0) {
          this.onGround = true;
          return true;
        }
        return false;
      }
      if (response.overlapN.y < 0) {
        this.onGround = true;
      } else if (response.overlapN.y > 0) {
        // 头顶撞到砖块 / 问号砖：触发顶砖回弹
        other.bump?.();
      }
      return true;
    }

    if (type === me.collision.types.ENEMY_OBJECT) {
      // 静止龟壳：玩家侧触踢，龟壳弹出滑行，玩家不受伤
      if (other.state === "shell" && !other.sliding) {
        other.kick(this.facing);
        sfx.kick();
        return false;
      }
      // 滑行龟壳：侧面撞到玩家，造成伤害
      if (other.state === "slide") {
        this.hit();
        return false;
      }
      // 无敌状态：接触即消灭敌人，不受伤害
      if (this.star) {
        other.stomp?.();
        gameState.score += 100;
        sfx.stomp();
        burst(other.pos.x + 8, other.pos.y + 8, "#ffe080", 6);
        return false;
      }
      // 从上方落到敌人身上：法线指向上方（overlapN.y < 0）→ 踩扁并回弹
      const stomp = response.overlapN.y < 0;
      if (stomp) {
        other.stomp?.();
        gameState.score += 100; // 踩怪计分
        sfx.stomp();
        burst(other.pos.x + 8, other.pos.y + 8, "#ffe080", 6);
        this.body.vel.y = JUMP_VELOCITY_RUN * 0.6;
        this.onGround = false;
      } else {
        this.hit();
      }
      return false;
    }

    return false;
  }

  /** 绘制：优先取 atlas 源图矩形，取不到回退占位色块。 */
  draw(renderer) {
    // 无敌帧闪烁：每 4 帧跳过绘制
    if (this.invincible > 0 && !this.dead && Math.floor(this.invincible / 4) % 2 === 0) {
      return;
    }

    const action = this.action || "idle";
    const rect = frameRect(PLAYER_FRAMES, action, this.frameIndex);
    const img = me.loader.getImage("mario-sprites");

    const h = this.currentH();
    const dx = this.pos.x;
    const dy = this.pos.y;
    if (rect && imageReady(img)) {
      // 等比缩放、水平居中、底部对齐，避免源帧被强拉变形
      const { dw, dh } = fitRect(rect, PLAYER_W, h);
      const cx = Math.round(dx + (PLAYER_W - dw) / 2);
      const cy = dy + (h - dh);
      renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, cx, cy, dw, dh);
    } else {
      // 占位：色块 + 朝向眼睛
      renderer.setColor(PLAYER_COLOR);
      renderer.fillRect(dx, dy, PLAYER_W, h);
      renderer.setColor("#ffffff");
      const eyeX = this.facing === 1 ? dx + PLAYER_W - 6 : dx + 3;
      renderer.fillRect(eyeX, dy + 6, 3, 3);
    }

    // 调试：碰撞盒轮廓（URL ?debug=1），无论取到源图还是占位都绘制
    if (gameState.debug) {
      renderer.setColor("#ff00ff");
      renderer.strokeRect(dx, dy, PLAYER_W, h);
    }
  }
}

export default Player;
