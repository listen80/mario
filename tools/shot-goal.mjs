/**
 * 验收终点结构：打开指定关卡，把玩家传送到旗杆附近，等待视口跟随，截图。
 * 用法：node tools/shot-goal.mjs [level] [out.png] [endX]
 */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const level = Number(process.argv[2] || 0);
const out = process.argv[3] || "tools/smoke-goal.png";
const endX = Number(process.argv[4] || 3328);
const PORT = 9222;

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
  } catch { /* wait */ }
  await sleep(300);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });

let id = 0;
const pending = new Map();
const exceptions = [];
ws.on("message", (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
  else if (msg.method === "Runtime.exceptionThrown") exceptions.push(msg.params.exceptionDetails?.exception?.description);
});

function send(method, params = {}) {
  return new Promise((resolve) => {
    const mid = ++id;
    pending.set(mid, resolve);
    ws.send(JSON.stringify({ id: mid, method, params }));
  });
}

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 256, height: 240, deviceScaleFactor: 3, mobile: false });
await send("Page.navigate", { url: `http://localhost:3000/?level=${level}` });

for (let i = 0; i < 12; i++) {
  await sleep(1000);
  const r = await send("Runtime.evaluate", { expression: `document.getElementById('loading')?.textContent || ''`, returnByValue: true });
  if (r.result?.value !== "Loading Mario...") break;
}

const tp = await send("Runtime.evaluate", {
  expression: `(() => {
    const list = window.__game.world.children;
    const p = list.find(c => c.constructor.name === 'Player');
    if (!p) return 'no player';
    p.pos.x = ${endX} - 150;
    p.pos.y = 192;
    p.body.vel.set(0, 0);
    const goal = list.filter(c => ['Castle','FlagPole'].includes(c.constructor.name)).map(c => ({k:c.constructor.name, x:Math.round(c.pos.x), y:Math.round(c.pos.y), w:Math.round(c.width), h:Math.round(c.height)}));
    return JSON.stringify({px:Math.round(p.pos.x), goal});
  })()`,
  returnByValue: true,
});
console.log("TELEPORT:", tp.result?.value);

await sleep(500);

const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
console.log("EXCEPTIONS:", exceptions.length ? JSON.stringify(exceptions) : "none");
console.log("SHOT:", out, fs.statSync(out).size, "bytes");

ws.close();
chrome.kill();
process.exit(0);
