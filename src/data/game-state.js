/**
 * 全局游戏状态（原型阶段简单共享模块）。
 * 后续接入正式状态管理前，用这里的字段记录金币数 / 分数。
 */
/** 每关倒计时（秒），经典 SMB 为 300。 */
export const TIME_LIMIT = 300;

export const gameState = {
  coins: 0,
  score: 0,
  /** 剩余生命数。 */
  lives: 3,
  /** 当前关卡剩余时间（秒）。 */
  time: TIME_LIMIT,
  /** 当前关卡索引（对应 `src/data/levels.js` 的 LEVELS）。 */
  levelIndex: 0,
  /** 是否已打通最后一关（通关横幅用）。 */
  finished: false,
  /** 是否已命尽（游戏结束横幅用）。 */
  gameOver: false,
  /** 场上可拾取道具（蘑菇等），由道具实体自注册、自注销。 */
  items: [],
  /** 调试开关（URL `?debug=1` 打开）：绘制碰撞盒 / 坐标辅助。 */
  debug: false,
};

/**
 * 过关 / 重生时重置：仅复位本关倒计时与场上待拾取道具。
 * 分数、金币、生命跨关累计（对齐原版 SMB：得分与金币条全程保留），
 * 只有「开新局」才由 startNewGame 清空。
 */
export function resetGameState() {
  gameState.time = TIME_LIMIT;
  gameState.items = [];
}

/** 开新局：命回 3、分数金币清零、回到第 1 关、清掉通关 / 结束标记。 */
export function startNewGame() {
  gameState.lives = 3;
  gameState.score = 0;
  gameState.coins = 0;
  gameState.levelIndex = 0;
  gameState.finished = false;
  gameState.gameOver = false;
  resetGameState();
}
