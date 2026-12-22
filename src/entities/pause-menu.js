/**
 * 暂停菜单覆盖层（floating Renderable）。
 *
 * 关键点：
 *  - `floating = true`：进入屏幕坐标系，不受世界视口横向偏移影响；
 *  - `clipping = false`：关闭默认 bounds 裁剪，半透明遮罩可铺满整个 256×240 屏幕；
 *  - `updateWhenPaused = true`：暂停状态下仍能读取输入并切换菜单项。
 *
 * 操作：↑/↓ 切换，Enter 确认；Esc/P 继续，R 重开本关，Q 返回主菜单。
 */
import * as me from "melonjs";
import Player from "./player.js";
import { bgm } from "../audio/bgm.js";

const ITEMS = [
  { label: "继续", key: "Esc/P" },
  { label: "重开本关", key: "R" },
  { label: "返回主菜单", key: "Q" },
];

const COLOR_MASK = "rgba(8, 14, 22, 0.72)";
const COLOR_TITLE = "#ffffff";
const COLOR_ITEM = "#d8e2ea";
const COLOR_SEL = "#ffd23f";
const COLOR_HINT = "#9fb6c9";

class PauseMenu extends me.Renderable {
  constructor() {
    super(0, 0, 256, 240);
    this.floating = true;
    this.clipping = false;
    this.alwaysUpdate = true;
    this.updateWhenPaused = true;
    // Renderable 默认 anchorPoint 居中，preDraw 会平移 -半宽/-半高；
    // 全屏遮罩与自绘坐标按左上角 (0,0) 定位，必须关闭锚点偏移。
    this.applyAnchorTransform = false;

    this.selection = 0;
    this.prevUp = false;
    this.prevDown = false;
    this.prevConfirm = false;

    me.input.bindKey(me.input.KEY.UP, "up");
    me.input.bindKey(me.input.KEY.DOWN, "down");
    me.input.bindKey(me.input.KEY.ENTER, "confirm");
  }

  /** 退出暂停并执行选中动作。 */
  _go(target) {
    if (me.state.isPaused()) me.state.resume();
    // 菜单覆盖了 UP 的动作映射；移除前恢复玩家原始按键绑定（retry/menu 会在
    // 场景 onResetEvent 再次重绑，resume 继续分支则靠这里恢复 UP 跳跃）。
    Player.bindKeys();
    if (target === "menu") {
      bgm.stop();
      me.state.change(me.state.MENU);
    } else if (target === "retry") {
      me.state.change(me.state.PLAY);
    } else {
      bgm.resume();
    }
    if (me.game.world.hasChild(this)) me.game.world.removeChild(this);
  }

  update() {
    if (!me.state.isPaused()) return super.update();

    const up = me.input.isKeyPressed("up");
    const down = me.input.isKeyPressed("down");
    const confirm = me.input.isKeyPressed("confirm");

    if (up && !this.prevUp) {
      this.selection = (this.selection - 1 + ITEMS.length) % ITEMS.length;
    }
    if (down && !this.prevDown) {
      this.selection = (this.selection + 1) % ITEMS.length;
    }
    if (confirm && !this.prevConfirm) {
      this._go(["resume", "retry", "menu"][this.selection]);
    }

    this.prevUp = up;
    this.prevDown = down;
    this.prevConfirm = confirm;
    return super.update();
  }

  draw(renderer) {
    const ctx = renderer.getContext();
    if (!ctx || typeof ctx.save !== "function") return;

    // 全屏半透明遮罩（floating 屏幕坐标系）
    renderer.setColor(COLOR_MASK);
    renderer.fillRect(0, 0, 256, 240);

    ctx.save();
    ctx.textBaseline = "middle";
    ctx.lineWidth = 2;

    ctx.font = "bold 16px monospace";
    ctx.textAlign = "center";
    ctx.strokeStyle = "#000000";
    ctx.fillStyle = COLOR_TITLE;
    ctx.strokeText("PAUSED", 128, 70);
    ctx.fillText("PAUSED", 128, 70);

    ctx.font = "12px monospace";
    ITEMS.forEach((item, i) => {
      const y = 104 + i * 22;
      const selected = i === this.selection;
      ctx.textAlign = "left";
      ctx.fillStyle = selected ? COLOR_SEL : COLOR_ITEM;
      const prefix = selected ? "▶ " : "  ";
      ctx.strokeText(`${prefix}${item.label}`, 76, y);
      ctx.fillText(`${prefix}${item.label}`, 76, y);
      ctx.textAlign = "right";
      ctx.fillStyle = COLOR_HINT;
      ctx.fillText(item.key, 180, y);
    });

    ctx.restore();
  }
}

export default PauseMenu;
