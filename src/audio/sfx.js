/**
 * 轻量合成音效（WebAudio 振荡器，无外部音频资源）。
 *
 * 浏览器要求首次用户手势后才能出声；AudioContext 懒初始化，
 * 页面任意按键 / 点击后首次调用即唤醒。
 */

let ctx = null;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

/** 播放单个音符。 */
function tone(freq, dur = 0.12, type = "square", vol = 0.08, slideTo = null) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

export const sfx = {
  jump() { tone(320, 0.15, "square", 0.07, 620); },
  stomp() { tone(180, 0.12, "triangle", 0.09, 90); },
  coin() { tone(988, 0.08, "square", 0.07); tone(1319, 0.18, "square", 0.07); },
  powerup() { tone(392, 0.1, "square", 0.08); tone(523, 0.1, "square", 0.08); tone(659, 0.2, "square", 0.08); },
  fire() { tone(600, 0.1, "sawtooth", 0.06, 240); },
  kick() { tone(240, 0.1, "triangle", 0.08, 120); },
  bump() { tone(120, 0.08, "square", 0.08); },
  hit() { tone(220, 0.2, "sawtooth", 0.09, 80); },
  die() { tone(440, 0.5, "square", 0.09, 110); },
  gameover() { tone(330, 0.2, "square", 0.08); tone(262, 0.2, "square", 0.08); tone(196, 0.4, "square", 0.08); },
};
