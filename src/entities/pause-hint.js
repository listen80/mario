/**
 * 暂停提示文字：居中显示 PAUSED 与操作说明。
 * 非暂停帧 visible=false；复用 me.Text 的封装绘制，不直接操作原生 ctx。
 */
import * as me from "melonjs";

class PauseHint extends me.Text {
  constructor() {
    super(128, 104, {
      font: "monospace",
      size: 16,
      fillStyle: "#ffffff",
      strokeStyle: "#000000",
      lineWidth: 3,
      textAlign: "center",
      textBaseline: "middle",
      text: "PAUSED\nEsc/P 继续 · M 静音",
    });
    this.floating = true;
    this.alwaysUpdate = true;
    this.updateWhenPaused = true;
  }

  update() {
    this.visible = me.state.isPaused();
    return super.update();
  }
}

export default PauseHint;
