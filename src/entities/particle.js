/**
 * 轻量粒子实体：短寿命小色块，受重力飞出，用于踩怪 / 吃道具 / 碎砖反馈。
 */
import * as me from "melonjs";

const SIZE = 4;
const GRAVITY = 0.18;

class Particle extends me.Renderable {
  constructor(x, y, color, vx, vy, life = 24) {
    super(x, y, SIZE, SIZE);
    this.anchorPoint.set(0, 0);
    this.color = color;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.alwaysUpdate = true;
  }

  update() {
    this.vy += GRAVITY;
    this.pos.x += this.vx;
    this.pos.y += this.vy;
    this.life -= 1;
    if (this.life <= 0) me.game.world.removeChild(this);
    return super.update();
  }

  draw(renderer) {
    renderer.setColor(this.color);
    renderer.fillRect(this.pos.x, this.pos.y, SIZE, SIZE);
  }
}

/** 在 (x, y) 向外爆发 n 个粒子。 */
export function burst(x, y, color, n = 6) {
  for (let i = 0; i < n; i++) {
    const ang = (Math.PI * 2 * i) / n;
    const spd = 1 + Math.random() * 1.5;
    me.game.world.addChild(
      new Particle(x, y, color, Math.cos(ang) * spd, Math.sin(ang) * spd - 1.5)
    );
  }
}

export default Particle;
