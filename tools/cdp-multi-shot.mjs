/**
 * 多机位复测：加载关卡后，把玩家依次传送到指定世界 x（px），各截一张图。
 * 用法：node tools/cdp-multi-shot.mjs [url] [outPrefix] [x1,x2,...]
 */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const url = process.argv[2] || "http://localhost:3000/?level=0";
const outPrefix = process.argv[3] || "tools/ms";
const xs = (process.argv[4] || "256,736,1600,2560").split(",").map(Number);
const PORT = 9223;

function getJson(p) {
  return new Promise((res, rej) => {
    http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => {
      let b = "";
      r.on("data", (c) => (b += c));
      r.on("end", () => res(JSON.parse(b)));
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
  try { target = (await getJson("/json/list")).find((t) => t.type === "page"); if (target) break; } catch {}
  await sleep(300);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });

let id = 0;
const pending = new Map();
const exceptions = [];
ws.on("message", (d) => {
  const m = JSON.parse(d.toString());
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  else if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
});
const send = (method, params = {}) => new Promise((res) => {
  const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params }));
});

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 256, height: 240, deviceScaleFactor: 3, mobile: false });
await send("Page.navigate", { url });

for (let i = 0; i < 12; i++) {
  await sleep(1000);
  const r = await send("Runtime.evaluate", { expression: `!document.getElementById('loading')`, returnByValue: true });
  if (r.result?.value) break;
}

for (const x of xs) {
  await send("Runtime.evaluate", {
    expression: `(() => {
      const p = (window.__game.world.children || []).find(c => c.constructor.name === 'Player');
      if (p) { p.pos.x = ${x}; p.pos.y = 192; if (p.body) p.body.vel.set(0,0); }
    })()`,
    returnByValue: true,
  });
  await sleep(400);
  const info = await send("Runtime.evaluate", {
    expression: `JSON.stringify((() => { const l=window.__game.world.children; const c={}; let fallen=[]; for(const o of l){const k=o.constructor.name;c[k]=(c[k]||0)+1; if(k==='Goomba'&&o.pos.y>264)fallen.push(Math.round(o.pos.x));} return {counts:c,fallen}; })())`,
    returnByValue: true,
  });
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  const out = `${outPrefix}-${x}.png`;
  fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
  console.log(`x=${x}`, info.result?.value, "->", out, fs.statSync(out).size, "bytes");
}
console.log("EXCEPTIONS:", exceptions.length ? JSON.stringify(exceptions) : "none");
ws.close(); chrome.kill(); process.exit(0);
