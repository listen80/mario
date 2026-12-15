/**
 * 落地抖动探针：把玩家从空中丢下，逐帧采样 y/vel.y/着地标志/视口位置，
 * 用于判断落地后是否存在位置振荡（抖动）。
 * 用法：node tools/probe-landing.mjs [level]
 */
import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const level = process.argv[2] || "0";
const PORT = 9231;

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
  "--headless=new", "--disable-gpu", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`, "--window-size=256,240", "about:blank",
], { stdio: "ignore", detached: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 20; i++) {
  try { target = (await getJson("/json/list")).find((t) => t.type === "page"); if (target) break; } catch {}
  await sleep(300);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });

let id = 0;
const pending = new Map();
ws.on("message", (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
});
function send(method, params = {}) {
  return new Promise((resolve) => {
    const mid = ++id; pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 256, height: 240, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: `http://localhost:3000/?level=${level}` });

await sleep(2000);

// 安装采样器：上抛 48px 后自由下落并落地，记录 100 帧
await send("Runtime.evaluate", {
  expression: `(() => {
    const list = window.__game.world.children;
    const p = list.find(c => c.constructor.name === 'Player');
    if (!p) return 'NO_PLAYER';
    p.pos.y -= 48; p.body.vel.set(0, 0);
    window.__frames = [];
    const vp = window.__game.viewport;
    window.__timer = setInterval(() => {
      const b = p.body;
      window.__frames.push({
        y: Math.round(p.pos.y * 100) / 100,
        vy: Math.round(b.vel.y * 100) / 100,
        onGround: !!p.onGround,
        surf: !!b.onSurface, fall: !!b.falling, jump: !!b.jumping,
        fY: Math.round((b.force?.y ?? 0) * 100) / 100,
        vpx: Math.round(vp.pos.x * 100) / 100,
      });
      if (window.__frames.length >= 100) clearInterval(window.__timer);
    }, 16);
    return 'OK';
  })()`,
  returnByValue: true,
});

for (let i = 0; i < 10; i++) {
  await sleep(300);
  const r = await send("Runtime.evaluate", { expression: `window.__frames?.length || 0`, returnByValue: true });
  if (r.result.value >= 100) break;
}

const r = await send("Runtime.evaluate", {
  expression: `JSON.stringify(window.__frames)`,
  returnByValue: true,
});
const frames = JSON.parse(r.result.value || "[]");
console.log("FRAMES:", frames.length);
// 落地后（onGround=true 且其后连续 20 帧）统计 y / vy 振荡
const land = frames.findIndex((f) => f.onGround);
console.log("first onGround frame:", land);
const settled = frames.slice(land + 10, land + 40);
if (settled.length) {
  const ys = settled.map((f) => f.y);
  const vys = settled.map((f) => f.vy);
  const vpxs = settled.map((f) => f.vpx);
  console.log("settled y min/max:", Math.min(...ys), Math.max(...ys), "amp:", Math.max(...ys) - Math.min(...ys));
  console.log("settled vy min/max:", Math.min(...vys), Math.max(...vys));
  console.log("settled vpx min/max:", Math.min(...vpxs), Math.max(...vpxs), "amp:", Math.max(...vpxs) - Math.min(...vpxs));
}
console.log("tail:", JSON.stringify(frames.slice(-12)));

ws.close(); chrome.kill(); process.exit(0);
