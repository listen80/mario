/**
 * 循环背景音乐（WebAudio 合成，无外部音频资源）。
 *
 * 一段原创、轻快的 8 分音符循环：方波主旋律 + 三角波低音，lookahead 调度避免计时漂移。
 * 与 `sfx.js` 共用懒初始化约定：浏览器需首次用户手势后才能出声，`start()` 首次调用即唤醒。
 *
 * API：
 *  - `start()`  开始循环（已在播放则忽略）；
 *  - `stop()`   停止并清空调度；
 *  - `pause()`  挂起调度（暂停游戏用）；
 *  - `resume()` 从挂起继续；
 *  - `toggleMute()` / `isMuted()` 全局静音开关（主音量节点置 0，不清除调度）。
 */

let ctx = null;
let master = null;
let timer = null;
let step = 0;
let nextTime = 0;
let muted = false;
let running = false;

/** 单步时长（秒），八分音符 ≈ 120BPM。 */
const STEP = 0.22;

/** 主旋律 MIDI 音高（0 休止）。 */
const MELODY = [
  72, 76, 79, 76, 81, 79, 76, 74,
  72, 76, 79, 81, 79, 76, 74, 72,
];

/** 低音 MIDI 音高（0 休止）。 */
const BASS = [
  48, 48, 55, 55, 48, 48, 55, 55,
  48, 48, 55, 55, 53, 53, 55, 55,
];

/** MIDI → 频率。 */
function midi(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return true;
}

/** 在指定时刻播放一个带包络的音符。 */
function note(freq, dur, type, vol, when) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.linearRampToValueAtTime(vol, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(gain).connect(master);
  osc.start(when);
  osc.stop(when + dur + 0.02);
}

/** lookahead：把未来一小段时间内要响的音符排进音频时钟。 */
function schedule() {
  if (!ctx) return;
  while (nextTime < ctx.currentTime + 0.15) {
    const m = MELODY[step % MELODY.length];
    if (m) note(midi(m), STEP * 0.9, "square", 0.045, nextTime);
    const b = BASS[step % BASS.length];
    if (b) note(midi(b), STEP * 0.9, "triangle", 0.06, nextTime);
    nextTime += STEP;
    step += 1;
  }
}

export const bgm = {
  /** 开始循环配乐；已在播放则直接返回。 */
  start() {
    if (running || !ensureCtx()) return;
    running = true;
    step = 0;
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 100);
  },

  /** 停止配乐并清空调度（切关 / 结束 / 回菜单用）。 */
  stop() {
    running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  },

  /** 挂起调度（暂停游戏用），保留当前进度。 */
  pause() {
    running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  },

  /** 从挂起继续循环。 */
  resume() {
    if (running || !ensureCtx()) return;
    nextTime = ctx.currentTime + 0.05;
    timer = setInterval(schedule, 100);
    running = true;
  },

  /** 切换全局静音，返回当前是否静音。 */
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 1;
    return muted;
  },

  /** 当前是否静音。 */
  isMuted() {
    return muted;
  },

  /** 当前是否正在播放。 */
  playing() {
    return running;
  },
};
