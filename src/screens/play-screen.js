/**
 * PLAY 场景：主玩法场景。
 * 按 `src/data/levels.js` 当前关卡配置生成地面段、浮空平台、管道、玩家、金币与巡逻敌人，
 * 并让视口横向跟随玩家。
 */
import * as me from "melonjs";

import Player from "../entities/player.js";
import Terrain from "../entities/terrain.js";
import Goomba from "../entities/goomba.js";
import Koopa from "../entities/koopa.js";
import Piranha from "../entities/piranha.js";
import Coin from "../entities/coin.js";
import HUD from "../entities/hud.js";
import EndBanner from "../entities/end-banner.js";
import GameOverBanner from "../entities/game-over-banner.js";
import Decor from "../entities/decor.js";
import DebugOverlay from "../entities/debug-overlay.js";
import PauseMenu from "../entities/pause-menu.js";
import TouchControls from "../entities/touch-controls.js";
import { Castle, FlagPole } from "../entities/goal.js";
import { getTheme } from "../data/themes.js";
import { resetGameState, gameState } from "../data/game-state.js";
import { LEVELS, TILE } from "../data/levels.js";
import { bgm } from "../audio/bgm.js";

const VIEW_H = 240;
const GROUND_H = 24;

class PlayScreen extends me.Stage {
  onResetEvent() {
    // 0. 重置本局计数
    resetGameState();

    // 支持 URL 覆盖关卡：?level=0..9（便于验收与后续选关）
    const params = new URLSearchParams(location.search);
    const qLevel = Number(params.get("level"));
    this.levelIndex =
      Number.isInteger(qLevel) && qLevel >= 0 && qLevel < LEVELS.length
        ? qLevel
        : gameState.levelIndex;
    const levelIndex = this.levelIndex;
    const level = LEVELS[levelIndex];

    // 0.1 主题色板：天空背景与装饰配色按关卡 theme 取色，缺省地上主题
    this.theme = getTheme(level.theme);
    me.game.world.backgroundColor.setColor(
      this.theme.sky[0], this.theme.sky[1], this.theme.sky[2], 1
    );

    this.finished = false;
    this.gameOverHandled = false;
    this.tickFrames = 0;
    this.endX = level.levelW * TILE;

    // 1. 世界重力作为着地接触的维持压力（保证 adapter 每帧检测到地面接触）；
    //    玩家/敌人的上升/下落分档手感在各自 update 内手动叠加。
    me.game.world.gravity.y = 0.25;

    // 2. 绑定按键
    Player.bindKeys();

    const groundY = VIEW_H - GROUND_H;

    // 3. 分段地面（段间空隙即沟壑）
    for (const seg of level.ground) {
      me.game.world.addChild(
        new Terrain(seg.x * TILE, groundY, seg.w * TILE, GROUND_H, "ground")
      );
    }

    // 3.5 背景装饰（云 / 山丘 / 树 / 草丛，非碰撞，配色取当前主题色板）
    for (const d of level.decor || []) {
      me.game.world.addChild(
        new Decor(d.x * TILE, groundY + (d.row || -6) * TILE, d.type, this.theme)
      );
    }

    // 3.6 终点结构：旗杆在前（左）、城堡在后（右），非碰撞背景，位于关卡右端
    me.game.world.addChild(new Castle(this.endX - 96, groundY));
    me.game.world.addChild(new FlagPole(this.endX - 112, groundY));

    // 4. 浮空砖 / 问号砖行
    for (const p of level.platforms) {
      me.game.world.addChild(
        new Terrain(p.x * TILE, groundY + p.row * TILE, p.w * TILE, TILE, p.type, p.content)
      );
    }

    // 5. 管道
    for (const pipe of level.pipes) {
      me.game.world.addChild(
        new Terrain(
          pipe.x * TILE,
          groundY - pipe.h * TILE,
          pipe.w * TILE,
          pipe.h * TILE,
          "pipe"
        )
      );
    }

    // 6. 玩家出生点
    const player = new Player(
      level.playerSpawn.x * TILE,
      groundY + level.playerSpawn.y,
      {}
    );
    this.player = player;
    player.levelW = level.levelW * TILE;
    me.game.world.addChild(player);

    // 6.1 摆放金币并注入玩家用于重叠收集
    const coins = [];
    for (const c of level.coins) {
      const coin = new Coin(c.x * TILE, groundY + c.row * TILE);
      coins.push(coin);
      me.game.world.addChild(coin);
    }
    player.coins = coins;

    // 6.2 HUD（分数 / 金币计数）
    me.game.world.addChild(new HUD());

    // 6.2.1 暂停提示文字：仅在暂停时加入世界（见下方快捷键监听）

    // 6.3 调试覆盖层（?debug=1）：坐标网格 + 玩家帧/坐标读数 + 敌人状态标签
    if (gameState.debug) {
      const overlay = new DebugOverlay(level.levelW);
      me.game.world.addChild(overlay);
      me.game.world.addChild(overlay.readout);
    }

    // 7. 巡逻敌人（row 缺省为 0，即地面）
    for (const g of level.goombas) {
      const row = g.row || 0;
      me.game.world.addChild(
        new Goomba(g.x * TILE, groundY + row * TILE - 16, g.range)
      );
    }

    // 7.1 Koopa（慢慢龟），配置在 level.koopas
    for (const k of level.koopas || []) {
      const row = k.row || 0;
      me.game.world.addChild(
        new Koopa(k.x * TILE, groundY + row * TILE - 16, k.range)
      );
    }

    // 7.2 食人花：从管道口周期性伸缩，配置在 level.piranhas（row 为管口相对地面行）
    for (const p of level.piranhas || []) {
      const row = p.row || 0;
      me.game.world.addChild(
        new Piranha(p.x * TILE + TILE / 2, groundY + row * TILE)
      );
    }

    // 7.3 暂停 / 静音快捷键：Esc/P 暂停与继续，M 静音；暂停后 R 重开本关、Q 返回主菜单
    this.pauseMenu = null;
    this._onPauseKey = (e) => {
      if (e.code === "KeyM") {
        bgm.toggleMute();
        return;
      }
      if (!me.state.isPaused()) {
        if (e.code === "Escape" || e.code === "KeyP") {
          me.state.pause();
          bgm.pause();
          this.pauseMenu = new PauseMenu();
          me.game.world.addChild(this.pauseMenu);
        }
        return;
      }
      // 已暂停：响应菜单快捷键
      if (e.code === "Escape" || e.code === "KeyP") this._resume();
      else if (e.code === "KeyR") this._retryLevel();
      else if (e.code === "KeyQ") this._backToMenu();
    };
    document.addEventListener("keydown", this._onPauseKey);

    // 启动循环配乐
    bgm.start();

    // 触摸设备挂载虚拟按键（非触摸设备构造器为空操作）
    this.touchControls = new TouchControls();

    // 8. 视口跟随玩家（只锁横向，纵向保持地面基准）。
    // damping=1 硬跟随：像素风避免平滑阻尼在收敛区间产生小数位置与视口微抖。
    me.game.viewport.follow(player, me.game.viewport.AXIS.HORIZONTAL, 1);
    me.game.viewport.setBounds(0, 0, level.levelW * TILE, VIEW_H);
  }

  /** 场景销毁：停配乐、移除快捷键监听与触屏按键。 */
  onDestroyEvent() {
    bgm.stop();
    if (this._onPauseKey) document.removeEventListener("keydown", this._onPauseKey);
    if (this.touchControls) this.touchControls.destroy();
  }

  /** 继续游戏：恢复状态与配乐，移除暂停菜单并恢复玩家按键。 */
  _resume() {
    if (me.state.isPaused()) me.state.resume();
    Player.bindKeys();
    bgm.resume();
    if (this.pauseMenu) {
      me.game.world.removeChild(this.pauseMenu);
      this.pauseMenu = null;
    }
  }

  /** 重开本关：保留生命 / 分数，重新进入当前关卡。 */
  _retryLevel() {
    if (me.state.isPaused()) me.state.resume();
    this.pauseMenu = null;
    me.state.change(me.state.PLAY);
  }

  /** 返回主菜单。 */
  _backToMenu() {
    if (me.state.isPaused()) me.state.resume();
    this.pauseMenu = null;
    bgm.stop();
    me.state.change(me.state.MENU);
  }

  /** 每帧检测：倒计时；到达关卡右端推进下一关；命尽弹出游戏结束横幅。 */
  update() {
    // 暂停时世界实体由引擎统一冻结；菜单输入由 PauseMenu 实体自行处理
    if (me.state.isPaused()) return super.update();

    // 关卡倒计时：每 60 帧减 1 秒；归零时仅在刚穿过 0 的那一帧扣一次命，
    // 重生复位 time 后重新开始，避免 time 停在 0 时每秒重复扣命。
    this.tickFrames += 1;
    if (this.tickFrames >= 60) {
      this.tickFrames = 0;
      if (gameState.time > 0) {
        gameState.time -= 1;
        if (gameState.time <= 0) this.player?.loseLife();
      }
    }

    if (!this.gameOverHandled && this.player && this.player.gameOver) {
      this.gameOverHandled = true;
      gameState.gameOver = true;
      me.game.world.addChild(new GameOverBanner());
    }
    if (!this.finished && this.player && this.player.pos.x >= this.endX - TILE) {
      this.finishLevel();
    }
    return super.update();
  }

  finishLevel() {
    gameState.score += 2000; // 通关奖励分
    if (this.levelIndex < LEVELS.length - 1) {
      gameState.levelIndex = this.levelIndex + 1;
      gameState.finished = false;
      history.replaceState(null, "", location.pathname);
      me.state.change(me.state.PLAY);
    } else {
      this.finished = true;
      gameState.finished = true;
      me.game.world.addChild(new EndBanner());
    }
  }
}

export default PlayScreen;
