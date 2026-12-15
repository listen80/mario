/**
 * 通关横幅：打通最后一关后居中显示，按回车（Enter）返回关卡选择菜单。
 */
import * as me from "melonjs";

class EndBanner extends me.Text {
  constructor() {
    super(128, 96, {
      font: "monospace",
      size: 16,
      fillStyle: "#ffffff",
      strokeStyle: "#000000",
      lineWidth: 3,
      textAlign: "center",
      textBaseline: "middle",
      text: "全部通关！\nEnter 返回选关",
    });
    this.floating = true;
    this.alwaysUpdate = true;
  }

  update() {
    if (me.input.isKeyPressed("enter") || me.input.isKeyPressed("confirm")) {
      history.replaceState(null, "", location.pathname);
      me.state.change(me.state.MENU);
    }
    return super.update();
  }
}

export default EndBanner;
