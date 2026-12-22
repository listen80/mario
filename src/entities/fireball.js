/**
 * 火球投射实体（火焰形态专用）。
 *
 * - 沿玩家朝向水平飞行，受重力影响并在地面上弹跳；
 * - AABB 命中敌人即消灭该敌人并移除火球；
 * - 坠入沟壑 / 飞出关卡边界后移除。
 * 美术：源图无干净独立帧，由 `svg-frames.js` 内联 SVG 兜底（红橙黄三层像素块）。
 */
import * as me from "melonjs";
import { getSvgFrame, svgReady } from "../data/svg-frames.js";

const W = 12;
const H = 12;
const SPEED = 3.0;
const GRAVITY = 0.3;
const BOUNCE = -3.6;
const MAX_FALL = 8;
const PIT_Y = 264;

class Fireball extends me.Renderable {
  /**
   * @param {number} x 世界坐标 x
   * @param {number} y 世界坐标 y
   * @param {number} dir 1 右 / -1 左
   * @param {number} [levelW] 关卡世界宽度（px），超出右端移除；缺省不判右界
   */
  constructor(x, y, dir = 1, levelW = Infinity) {
    super(x, y, W, H);
    this.anchorPoint.set(0, 0);
    this.dir = dir;
    this.levelW = levelW;
    this.dead = false;

    this.body = new me.Body(this, new me.Rect(0, 0, W, H));
    this.body.collisionType = me.collision.types.NO_OBJECT;
    this.body.setMaxVelocity(SPEED, MAX_FALL);

    this.alwaysUpdate = true;
  }

  /** 世界坐标 AABB。 */
  _overlaps(o) {
    return (
      this.pos.x < o.pos.x + o.width && this.pos.x + W > o.pos.x &&
      this.pos.y < o.pos.y + o.height && this.pos.y + H > o.pos.y
    );
  }

  update() {
    if (this.dead) {
      me.game.world.removeChild(this);
      return super.update();
    }

    // 水平飞行 + 重力
    this.pos.x += this.dir * SPEED;
    this.body.vel.y += GRAVITY;
    if (this.body.vel.y > MAX_FALL) this.body.vel.y = MAX_FALL;
    this.pos.y += this.body.vel.y;

    const list = me.game.world.children;

    // 落地弹跳：与地面 / 管道 / 砖块等实心地形重叠时弹起
    for (const t of list) {
      if (t.body?.collisionType !== me.collision.types.WORLD_SHAPE) continue;
      if (this._overlaps(t)) {
        this.body.vel.y = BOUNCE;
        break;
      }
    }

    // 命中敌人
    for (const e of list) {
      if (e.body?.collisionType !== me.collision.types.ENEMY_OBJECT) continue;
      if (this._overlaps(e)) {
        e.stomp?.();
        this.dead = true;
        break;
      }
    }

    // 坠崖 / 出界移除（左端、右端、坠崖任一满足即清理）
    if (this.pos.y > PIT_Y || this.pos.x < 0 || this.pos.x > this.levelW) this.dead = true;

    return super.update();
  }

  draw(renderer) {
    const svg = getSvgFrame("fireball", 0);
    if (svg && svgReady(svg)) {
      renderer.drawImage(svg, 0, 0, 12, 12, this.pos.x, this.pos.y, W, H);
      return;
    }
    renderer.setColor("#e03020");
    renderer.fillRect(this.pos.x, this.pos.y, W, H);
    renderer.setColor("#f0c030");
    renderer.fillRect(this.pos.x + 3, this.pos.y + 3, W - 6, H - 6);
  }
}

export default Fireball;
