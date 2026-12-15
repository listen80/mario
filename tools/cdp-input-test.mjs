/**
 * CDP 输入自检：验证玩家在真实事件循环里能响应方向 / 跳跃按键。
 * 用法：node tools/cdp-input-test.mjs [url]
 *
 * 流程：进入 PLAY 场景 → 记录初始位置/速度 → 按住右移约 0.7s → 再按跳跃，
 * 输出坐标与速度变化，用于判断移动 / 跳跃是否生效。
 */
import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const url = process.argv[2] || "http://localhost:3000";
const PORT = 9223;

function getJson(path) {
  return new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port: PORT, path }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve(JSON.parse(body)));
    }).on("error", reject);
  });
}

const chrome = spawn(CHROME, [
  "--headless=new",
  "--disable-gpu",
  "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`,
  "--window-size=256,240",
  "about:blank",
], { stdio: "ignore", detached: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let target;
for (let i = 0; i < 20; i++) {
  try {
    const list = await getJson("/json/list");
    target = list.find((t) => t.type === "page");
    if (target) break;
  } catch {
    /* wait */
  }
  await sleep(300);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.on("open", res);
  ws.on("error", rej);
});

let id = 0;
const pending = new Map();
const exceptions = [];

ws.on("message", (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result);
    pending.delete(msg.id);
  } else if (msg.method === "Runtime.exceptionThrown") {
    const d = msg.params.exceptionDetails;
    exceptions.push(d.exception?.description || d.text);
  }
});

function send(method, params = {}) {
  return new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

async function evalExpr(expr) {
  const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true });
  return r.result?.value;
}

await send("Runtime.enable");
await send("Page.enable");
await send("Page.navigate", { url });

// 等待玩家实体出现
let player = null;
for (let i = 0; i < 15; i++) {
  await sleep(300);
  player = await evalExpr(`(() => {
    const p = (__game?.world?.children || []).find(c => c.constructor.name === 'Player');
    return p ? { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2),
      vx: +p.body.vel.x.toFixed(2), vy: +p.body.vel.y.toFixed(2), onGround: p.onGround } : null;
  })()`);
  if (player) break;
}
console.log("INIT:", JSON.stringify(player));

// 按住右键 0.7s
await send("Input.dispatchKeyEvent", { type: "keyDown", code: "ArrowRight", windowsKeyCode: 39, key: "ArrowRight" });
await sleep(150);
const keyState = await evalExpr(`JSON.stringify({
  right: __me?.input?.isKeyPressed('right'),
  left: __me?.input?.isKeyPressed('left')
})`);
console.log("KEY_STATE_AFTER_CDP_DOWN:", keyState);

// 直接派发合成键盘事件对比
const synth = await evalExpr(`(() => {
  window.dispatchEvent(new KeyboardEvent('keydown', {
    code: 'ArrowRight', key: 'ArrowRight', keyCode: 39, which: 39, bubbles: true
  }));
  return JSON.stringify({ right: __me?.input?.isKeyPressed('right') });
})()`);
console.log("KEY_STATE_AFTER_SYNTH:", synth);
await sleep(550);
const afterRight = await evalExpr(`(() => {
  const p = (__game?.world?.children || []).find(c => c.constructor.name === 'Player');
  return p ? { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2),
    vx: +p.body.vel.x.toFixed(2), vy: +p.body.vel.y.toFixed(2), onGround: p.onGround } : null;
})()`);
console.log("AFTER_RIGHT:", JSON.stringify(afterRight));
await send("Input.dispatchKeyEvent", { type: "keyUp", code: "ArrowRight", windowsKeyCode: 39, key: "ArrowRight" });

// 跳跃（合成事件，携带 keyCode）
await evalExpr(`window.dispatchEvent(new KeyboardEvent('keydown', {
  code: 'Space', key: ' ', keyCode: 32, which: 32, bubbles: true
}))`);
await sleep(120);
const afterJump = await evalExpr(`(() => {
  const p = (__game?.world?.children || []).find(c => c.constructor.name === 'Player');
  return p ? { x: +p.pos.x.toFixed(2), y: +p.pos.y.toFixed(2),
    vx: +p.body.vel.x.toFixed(2), vy: +p.body.vel.y.toFixed(2), onGround: p.onGround } : null;
})()`);
console.log("AFTER_JUMP:", JSON.stringify(afterJump));
await evalExpr(`window.dispatchEvent(new KeyboardEvent('keyup', {
  code: 'Space', key: ' ', keyCode: 32, which: 32, bubbles: true
}))`);

console.log("EXCEPTIONS:", exceptions.length ? exceptions.join("\n") : "none");
ws.close();
chrome.kill();
process.exit(0);
