/**
 * MENU 场景：关卡选择页（不复刻原版标题画面）。
 *
 * 展示全部 12 关的名称与难度星级，↑/↓ 移动光标、Enter 进入对应关卡；
 * 支持 URL `?level=N` 预选某一关。玩法结束 / 通关后横幅也回到本场景。
 * 菜单文字直接走渲染器 2D 上下文绘制，避免 me.Text 纹理在场景切换时不刷新。
 */
import * as me from "melonjs";
import { LEVELS, LEVEL_META } from "../data/levels.js";
import { gameState, startNewGame } from "../data/game-state.js";

const ROW_H = 14;
const ROW_TOP = 52;
const COLOR_TITLE = "#ffffff";
const COLOR_ROW = "#e8e8e8";
const COLOR_SEL = "#ffd23f";
const COLOR_HINT = "#9fb6c9";
const COLOR_BAR = "#2a3a4a";

class MenuScreen extends me.Stage {
  onResetEvent() {
    const params = new URLSearchParams(location.search);
    const qLevel = Number(params.get("level"));
    this.selection =
      Number.isInteger(qLevel) && qLevel >= 0 && qLevel < LEVELS.length
        ? qLevel
        : gameState.levelIndex;

    // 上一帧按键状态（边沿触发，避免长按连跳）
    this.prevUp = false;
    this.prevDown = false;
    this.prevConfirm = false;

    // 菜单为固定屏幕布局：显式设置视口边界
    me.game.viewport.setBounds(0, 0, 256, 240);

    // 菜单按键（up/down 为菜单专用动作；enter 复用 confirm）
    me.input.bindKey(me.input.KEY.UP, "up");
    me.input.bindKey(me.input.KEY.DOWN, "down");
    me.input.bindKey(me.input.KEY.ENTER, "confirm");
  }

  /** 进入选中关卡。 */
  _start() {
    startNewGame();
    gameState.levelIndex = this.selection;
    history.replaceState(null, "", location.pathname);
    me.state.change(me.state.PLAY);
  }

  update(dt) {
    const up = me.input.isKeyPressed("up");
    const down = me.input.isKeyPressed("down");
    const confirm = me.input.isKeyPressed("confirm");

    if (up && !this.prevUp) {
      this.selection = (this.selection - 1 + LEVELS.length) % LEVELS.length;
    }
    if (down && !this.prevDown) {
      this.selection = (this.selection + 1) % LEVELS.length;
    }
    if (confirm && !this.prevConfirm) {
      this._start();
      return super.update(dt);
    }

    this.prevUp = up;
    this.prevDown = down;
    this.prevConfirm = confirm;
    return super.update(dt);
  }

  /** 在选中行后画一条高亮底色条。 */
  draw(renderer) {
    renderer.clearColor("#101820");

    // 选中行底色
    const barY = ROW_TOP + this.selection * ROW_H - 6;
    renderer.setColor(COLOR_BAR);
    renderer.fillRect(8, barY, 240, ROW_H);

    const ctx = renderer.getContext();
    if (ctx && typeof ctx.save === "function") {
      ctx.save();
      ctx.textBaseline = "middle";
      ctx.lineWidth = 2;

      // 标题
      ctx.font = "bold 16px monospace";
      ctx.textAlign = "center";
      ctx.strokeStyle = "#000000";
      ctx.fillStyle = COLOR_TITLE;
      ctx.strokeText("SUPER MARIO REMAKE", 128, 20);
      ctx.fillText("SUPER MARIO REMAKE", 128, 20);

      // 副标题
      ctx.font = "10px monospace";
      ctx.fillStyle = COLOR_HINT;
      ctx.strokeText("— 关卡选择 —", 128, 38);
      ctx.fillText("— 关卡选择 —", 128, 38);

      // 关卡列表
      ctx.font = "10px monospace";
      ctx.textAlign = "left";
      LEVELS.forEach((_, i) => {
        const meta = LEVEL_META[i] || {};
        const stars = "★".repeat(meta.difficulty || 0);
        const prefix = i === this.selection ? "▶" : " ";
        const label = `${prefix} ${String(i + 1).padStart(2, "0")} ${meta.name || `关卡 ${i + 1}`}  ${stars}`;
        ctx.fillStyle = i === this.selection ? COLOR_SEL : COLOR_ROW;
        ctx.strokeText(label, 16, ROW_TOP + i * ROW_H);
        ctx.fillText(label, 16, ROW_TOP + i * ROW_H);
      });

      // 底部提示
      ctx.font = "10px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = COLOR_HINT;
      ctx.strokeText("↑ ↓ 选择    Enter 开始", 128, 228);
      ctx.fillText("↑ ↓ 选择    Enter 开始", 128, 228);

      ctx.restore();
    }

    super.draw(renderer);
  }
}

export default MenuScreen;
