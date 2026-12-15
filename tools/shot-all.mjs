/**
 * 逐关跑通 12 个关卡并截图存档：tools/shots/level-N.png。
 * 每关导航后等待加载完成，读取实体统计 / 坠落敌人 / 异常，记录截图。
 * 用法：node tools/shot-all.mjs
 */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9226;
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SHOT_DIR = path.join(ROOT, "tools", "shots");
fs.mkdirSync(SHOT_DIR, { recursive: true });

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
  else if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text);
});
function send(method, params = {}) {
  return new Promise((resolve) => { const mid = ++id; pending.set(mid, resolve); ws.send(JSON.stringify({ id: mid, method, params })); });
}
await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 256, height: 240, deviceScaleFactor: 3, mobile: false });

const LEVELS = 12;
const report = [];
for (let n = 0; n < LEVELS; n++) {
  exceptions.length = 0;
  await send("Page.navigate", { url: `http://localhost:3000/?level=${n}` });
  // 等加载标记消失，最多 10 秒
  for (let i = 0; i < 10; i++) {
    await sleep(1000);
    const r = await send("Runtime.evaluate", { expression: `document.getElementById('loading')?.textContent || ''`, returnByValue: true });
    if (r.result?.value !== "Loading Mario...") break;
  }
  await sleep(1500); // 等首帧物理 / 生成落位并巡逻一段，便于观察坠崖
  const info = await send("Runtime.evaluate", {
    expression: `JSON.stringify((() => {
      const list = window.__game?.world?.children || [];
      const counts = {}; let fallen = []; let player = null;
      for (const c of list) {
        const k = c.constructor.name;
        counts[k] = (counts[k] || 0) + 1;
        if (k === "Player") player = { x: Math.round(c.pos.x), y: Math.round(c.pos.y), dead: c.dead ?? c.gameOver };
        if ((k === "Goomba" || k === "Koopa") && c.pos.y > 264) fallen.push({ k, x: Math.round(c.pos.x), y: Math.round(c.pos.y) });
      }
      return { counts, fallen, player, gameOver: !!window.__game?.gameState?.gameOver, finished: !!window.__game?.gameState?.finished };
    })())`,
    returnByValue: true,
  });
  const data = JSON.parse(info.result?.value || "{}");
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  const out = path.join(SHOT_DIR, `level-${n}.png`);
  fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
  report.push({ level: n, ...data, exceptions: [...exceptions], bytes: fs.statSync(out).size });
  console.log(`L${n} counts=${JSON.stringify(data.counts)} fallen=${JSON.stringify(data.fallen)} player=${JSON.stringify(data.player)} exc=${exceptions.length} shot=${out} (${fs.statSync(out).size}B)`);
}

console.log("\n=== 汇总 ===");
for (const r of report) {
  const flag = r.exceptions.length || r.fallen.length || r.player?.dead ? "⚠" : "✓";
  console.log(`${flag} L${r.level} exc=${r.exceptions.length} fallen=${r.fallen.length} bytes=${r.bytes}`);
}
ws.close(); chrome.kill(); process.exit(0);
