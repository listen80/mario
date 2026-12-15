/**
 * 地形实体：地面、砖块、问号砖、管道等静态实心块。
 *
 * - 贴图取自 `src/data/frames.js` 源图矩形，取不到回退占位色块；
 * - 砖块 / 问号砖支持被玩家头顶撞击：上顶回弹动画；
 * - 问号砖首次被顶出金币（金币 +1、分数 +100），随后转为已用砖。
 */
import * as me from "melonjs";
import { TILE_FRAMES, frameRect, imageReady } from "../data/frames.js";
import { gameState } from "../data/game-state.js";
import Mushroom from "./mushroom.js";
import Flower from "./flower.js";
import Star from "./star.js";
import { sfx } from "../audio/sfx.js";
import { burst } from "./particle.js";

// 地形类型 → 已标定地砖帧键（未列出的类型走占位色块）
const TILE_KEY_BY_TYPE = {
  ground: "ground",
  brick: "brick",
  question: "question",
  pipe: "pipe",
  block: "block",
  oneway: "block",
};

const COLOR_BY_TYPE = {
  ground: "#9a5a2c",
  brick: "#c15a2a",
  question: "#e0a030",
  pipe: "#2aa83a",
  block: "#a86838",
  oneway: "#b08040",
};

const BUMP_FRAMES = 12; // 顶砖回弹总帧数
const BUMP_HEIGHT = 4; // 上顶峰值（px）

class Terrain extends me.Renderable {
  /**
   * @param {number} x 世界坐标 x
   * @param {number} y 世界坐标 y
   * @param {number} w 宽
   * @param {number} h 高
   * @param {"ground"|"brick"|"question"|"pipe"|"block"|"oneway"} type 地形类型
   * @param {string} [content] 问号砖内容："coin" 出金币；缺省按玩家形态出花/蘑菇
   */
  constructor(x, y, w, h, type = "ground", content) {
    super(x, y, w, h);
    this.anchorPoint.set(0, 0);
    this.type = type;
    this.content = content;
    this.isStatic = true;

    // 顶砖状态
    this.used = false; // 问号砖是否已被顶过
    this.bumpTimer = 0;

    this.body = new me.Body(this, new me.Rect(0, 0, w, h));
    this.body.collisionType = me.collision.types.WORLD_SHAPE;
    this.body.setStatic(true);
  }

  /** 被玩家头顶撞击：问号砖出金币 / 道具；大形态碎砖；其余回弹动画。 */
  bump() {
    const player = me.game.world.children.find((c) => c.constructor.name === "Player");

    if (this.type === "question" && !this.used) {
      this.used = true;
      if (this.content === "coin") {
        gameState.coins += 1;
        gameState.score += 100;
      } else if (this.content === "star") {
        me.game.world.addChild(new Star(this.pos.x, this.pos.y - this.height));
      } else {
        const item = player?.big
          ? new Flower(this.pos.x, this.pos.y - this.height)
          : new Mushroom(this.pos.x, this.pos.y - this.height);
        me.game.world.addChild(item);
      }
    } else if (this.type === "brick" && player?.big) {
      // 大形态顶碎砖块：碎屑粒子 + 移除
      burst(this.pos.x + 8, this.pos.y + 8, "#c15a2a", 8);
      sfx.kick();
      me.game.world.removeChild(this);
      return;
    }

    sfx.bump();
    this.bumpTimer = BUMP_FRAMES;
  }

  /** 当前回弹偏移（向上为负）。 */
  bumpOffset() {
    if (this.bumpTimer <= 0) return 0;
    const t = (BUMP_FRAMES - this.bumpTimer) / BUMP_FRAMES;
    return BUMP_HEIGHT * Math.sin(Math.PI * t);
  }

  update() {
    if (this.bumpTimer > 0) this.bumpTimer -= 1;
    return super.update();
  }

  draw(renderer) {
    // 已用问号砖按砖块底纹绘制
    const tileKey = this.used ? "brick" : TILE_KEY_BY_TYPE[this.type];
    const rect = tileKey ? frameRect(TILE_FRAMES, tileKey, 0) : null;
    const img = me.loader.getImage("mario-sprites");
    const dx = this.pos.x;
    const dy = this.pos.y - this.bumpOffset();

    if (rect && imageReady(img)) {
      const T = 16;
      const tileable = this.type === "brick" || this.type === "ground" || this.type === "oneway";
      if (tileable && this.width > T) {
        // 宽砖/地面按 16px 格平铺重复，避免拉伸变形
        for (let cx = 0; cx < this.width; cx += T) {
          const cw = Math.min(T, this.width - cx);
          renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, dx + cx, dy, cw, this.height);
        }
      } else {
        renderer.drawImage(img, rect.x, rect.y, rect.w, rect.h, dx, dy, this.width, this.height);
      }
      return;
    }

    // 占位色块 + 简单纹理线
    renderer.setColor(COLOR_BY_TYPE[this.type] ?? COLOR_BY_TYPE.block);
    renderer.fillRect(dx, dy, this.width, this.height);

    if (this.type === "block") {
      // 硬砖块：顶部高光 + 底部阴影，避免纯灰占位像报错
      renderer.setColor("#c88848");
      renderer.fillRect(dx, dy, this.width, 3);
      renderer.setColor("#7a4a22");
      renderer.fillRect(dx, dy + this.height - 3, this.width, 3);
      renderer.setColor("#5a3a18");
      renderer.fillRect(dx, dy, 1, this.height);
      renderer.fillRect(dx + this.width - 1, dy, 1, this.height);
    }

    renderer.setColor("rgba(0,0,0,0.25)");
    if (this.type === "brick" || this.type === "ground") {
      for (let yy = 16; yy < this.height; yy += 16) {
        renderer.fillRect(dx, dy + yy, this.width, 1);
      }
    }
  }
}

export default Terrain;
