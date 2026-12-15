/**
 * 调试覆盖层（URL `?debug=1` 启用）。
 *
 * 提供两类辅助：
 *  1. 坐标标尺：16px 瓦片网格线，地面线加粗；
 *  2. 帧名 / 坐标读数：左上角浮动文本显示玩家当前动作、动画帧、世界坐标、速度与状态；
 *     并在每个敌人头顶挂一个小标签，显示其状态机（walk / shell / slide / stomped…）。
 *
 * 仅调试用，正常启动（无 `?debug=1`）不会实例化本实体。
 */
import * as me from "melonjs";
import { gameState } from "../data/game-state.js";
import { LEVELS, TILE } from "../data/levels.js";

const VIEW_H = 240;
const GROUND_Y = VIEW_H - 24;

class DebugOverlay extends me.Renderable {
  /**
   * @param {number} levelW 关卡宽度（瓦片数）
   */
  constructor(levelW) {
    super(0, 0, levelW * TILE, VIEW_H);
    this.anchorPoint.set(0, 0);
    this.floating = false;
    this.alwaysUpdate = true;
    this.levelW = levelW;

    // 左上角浮动读数（屏幕坐标固定，不随视口滚动）
    this.readout = new me.Text(8, 64, {
      font: "monospace",
      size: 9,
      fillStyle: "#ffffff",
      strokeStyle: "#000000",
      lineWidth: 2,
      textBaseline: "top",
      text: "",
    });
    this.readout.floating = true;

    // 敌人头顶标签池：key 为敌人对象引用，value 为 { label, enemy }
    this._tags = new Map();
  }

  /** 每帧刷新读数与敌人标签位置。 */
  update() {
    const world = me.game.world;
    const player = (world.children || []).find((o) => o.constructor.name === "Player");

    if (player) {
      const vx = player.body?.vel?.x ?? 0;
      const vy = player.body?.vel?.y ?? 0;
      const lines = [
        `Lv ${gameState.levelIndex} ${LEVELS[gameState.levelIndex]?.name || ""}`,
        `P ${player.action || "idle"} f${player.frameIndex}  x${Math.round(player.pos.x)} y${Math.round(player.pos.y)}`,
        `vx${vx.toFixed(2)} vy${vy.toFixed(2)}  ground${player.onGround ? 1 : 0}`,
        `big${player.big ? 1 : 0} fire${player.fire ? 1 : 0} star${player.star ? 1 : 0} inv${player.invincible || 0}`,
        `coins${gameState.coins} score${gameState.score} time${gameState.time} lives${gameState.lives}`,
      ];
      this.readout.setText(lines.join("\n"));
    }

    // 同步敌人标签：新增 / 复用 / 清理
    const enemies = (world.children || []).filter((o) =>
      ["Goomba", "Koopa"].includes(o.constructor.name)
    );
    const alive = new Set(enemies);
    for (const [enemy, entry] of this._tags) {
      if (!alive.has(enemy)) {
        world.removeChild(entry.label);
        this._tags.delete(enemy);
      }
    }
    for (const enemy of enemies) {
      let entry = this._tags.get(enemy);
      if (!entry) {
        const label = new me.Text(0, 0, {
          font: "monospace",
          size: 8,
          fillStyle: "#ffd23f",
          strokeStyle: "#000000",
          lineWidth: 1,
          textBaseline: "bottom",
          text: "",
        });
        world.addChild(label);
        entry = { label, enemy };
        this._tags.set(enemy, entry);
      }
      const state = enemy.state || "walk";
      entry.label.setText(`${enemy.constructor.name}·${state}`);
      entry.label.pos.set(enemy.pos.x - 4, enemy.pos.y - 4);
    }

    return super.update();
  }

  /** 绘制 16px 坐标网格。 */
  draw(renderer) {
    const width = this.levelW * TILE;

    // 纵向网格线（每 1 瓦片）
    renderer.setGlobalAlpha(0.22);
    renderer.setColor("#ffffff");
    for (let col = 0; col <= this.levelW; col++) {
      const x = col * TILE;
      renderer.fillRect(x, 0, 1, VIEW_H);
    }
    // 横向网格线（每 1 瓦片）
    for (let row = 0; row * TILE <= VIEW_H; row++) {
      const y = row * TILE;
      renderer.fillRect(0, y, width, 1);
    }
    // 地面线加粗
    renderer.setGlobalAlpha(0.85);
    renderer.setColor("#ffd23f");
    renderer.fillRect(0, GROUND_Y, width, 2);
    renderer.setGlobalAlpha(1);
  }
}

export default DebugOverlay;
