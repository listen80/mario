/**
 * 分辨率/响应式回归：在默认 256×240、宽屏 800×600、移动 375×812 三档视口下，
 * 读取画布 CSS 尺寸与内部分辨率，确认 melonjs 按比例自适应、无异常抛出。
 * 用法：node tools/shot-resize.mjs [level]
 */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const level = Number(process.argv[2] || 0);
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

async function readCanvas() {
  const r = await send("Runtime.evaluate", {
    expression: `(() => {
      const c = document.querySelector('canvas');
      if (!c) return null;
      const b = c.getBoundingClientRect();
      return JSON.stringify({
        css: [Math.round(b.width), Math.round(b.height)],
        backing: [c.width, c.height],
        ratio: Math.round((b.width / b.height) * 100) / 100,
        imageRendering: getComputedStyle(c).imageRendering
      });
    })()`,
    returnByValue: true,
  });
  return r.result?.value;
}

await send("Runtime.enable");
await send("Page.enable");
await send("Page.navigate", { url: `http://localhost:3000/?level=${level}` });

for (let i = 0; i < 12; i++) {
  await sleep(1000);
  const r = await send("Runtime.evaluate", { expression: `document.getElementById('loading')?.textContent || ''`, returnByValue: true });
  if (r.result?.value !== "Loading Mario...") break;
}

const cases = [
  { name: "default", w: 256, h: 240 },
  { name: "wide", w: 800, h: 600 },
  { name: "mobile", w: 375, h: 812 },
];

for (const c of cases) {
  await send("Emulation.setDeviceMetricsOverride", { width: c.w, height: c.h, deviceScaleFactor: 1, mobile: c.w < 500 });
  await sleep(350);
  const info = await readCanvas();
  console.log(`[${c.name}] viewport ${c.w}×${c.h} canvas=${info}`);
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  fs.writeFileSync(`tools/resize-${c.name}.png`, Buffer.from(shot.data, "base64"));
}

console.log("EXCEPTIONS:", exceptions.length ? JSON.stringify(exceptions) : "none");
ws.close();
chrome.kill();
process.exit(0);
