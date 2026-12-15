/**
 * 游戏结束横幅：命尽后居中显示，按回车（Enter）返回关卡选择菜单。
 */
import * as me from "melonjs";

class GameOverBanner extends me.Text {
  constructor() {
    super(128, 96, {
      font: "monospace",
      size: 16,
      fillStyle: "#ffffff",
      strokeStyle: "#000000",
      lineWidth: 3,
      textAlign: "center",
      textBaseline: "middle",
      text: "游戏结束！\nEnter 返回选关",
    });
    this.floating = true;
    this.alwaysUpdate = true;
  }

  update() {
    if (me.input.isKeyPressed("confirm") || me.input.isKeyPressed("enter")) {
      history.replaceState(null, "", location.pathname);
      me.state.change(me.state.MENU);
    }
    return super.update();
  }
}

export default GameOverBanner;
