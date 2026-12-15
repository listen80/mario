/**
 * 注入一枚火球到玩家前方，截图核对 SVG 火球渲染。
 * 用法：node tools/check-fireball.mjs [level] [out.png]
 */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const level = Number(process.argv[2] || 0);
const out = process.argv[3] || "tools/check-fireball.png";
const PORT = 9228;

function getJson(p) {
  return new Promise((res, rej) => {
    http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => {
      let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b)));
    }).on("error", rej);
  });
}
const chrome = spawn(CHROME, [
  "--headless=new", "--disable-gpu", "--hide-scrollbars",
  `--remote-debugging-port=${PORT}`, "--window-size=256,240", "about:blank",
], { stdio: "ignore", detached: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 20; i++) {
  try { const l = await getJson("/json/list"); target = l.find((t) => t.type === "page"); if (target) break; } catch { /* wait */ }
  await sleep(300);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });
let id = 0; const pending = new Map(); const exceptions = [];
ws.on("message", (d) => {
  const m = JSON.parse(d.toString());
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  else if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails?.exception?.description);
});
function send(method, params = {}) {
  return new Promise((resolve) => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); });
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
await sleep(500);
const inj = await send("Runtime.evaluate", {
  expression: `(() => {
    const list = window.__game.world.children;
    const p = list.find(c => c.constructor.name === 'Player');
    const fb = new window.__game.Fireball(p.pos.x + 24, p.pos.y - 4, 1);
    window.__game.world.addChild(fb);
    return JSON.stringify({ x: Math.round(fb.pos.x), y: Math.round(fb.pos.y) });
  })()`,
  returnByValue: true,
});
console.log("FIREBALL:", inj.result?.value);
await sleep(300);
const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
console.log("EXCEPTIONS:", exceptions.length ? JSON.stringify(exceptions) : "none");
console.log("SHOT:", out, fs.statSync(out).size, "bytes");
ws.close(); chrome.kill(); process.exit(0);
