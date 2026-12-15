/**
 * 简易 HUD：左上角显示当前金币数。
 * 文本随 `gameState.coins` 变化刷新；后续可扩展分数、生命、时间。
 */
import * as me from "melonjs";
import { gameState } from "../data/game-state.js";

class HUD extends me.Text {
  constructor() {
    super(8, 8, {
      font: "monospace",
      size: 12,
      fillStyle: "#ffffff",
      strokeStyle: "#000000",
      lineWidth: 2,
      textBaseline: "top",
      text: "0\n× 0\n♡ 3\n⏱ 300",
    });
    this._lastText = "0\n× 0\n♡ 3\n⏱ 300";
    this.floating = true; // 屏幕坐标固定，不随视口横向滚动
    this.alwaysUpdate = true;
  }

  update() {
    const next = `${gameState.score}\n× ${gameState.coins}\n♡ ${gameState.lives}\n⏱ ${gameState.time}`;
    if (this._lastText !== next) {
      this._lastText = next;
      this.setText(next);
    }
    return super.update();
  }
}

export default HUD;
