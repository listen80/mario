/**
 * CDP 驱动：用真实事件循环的无头 Chrome 打开本地页面，等待预加载完成，
 * 读取调试标记并截图。用于 gcu/内置浏览器不可用时的本地验收。
 * 用法：node tools/cdp-shot.mjs [url] [out.png]
 */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const url = process.argv[2] || "http://localhost:3000";
const out = process.argv[3] || "tools/_shot.png";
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
const consoleMsgs = [];

ws.on("message", (data) => {
  const msg = JSON.parse(data.toString());
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg.result);
    pending.delete(msg.id);
  } else if (msg.method === "Runtime.exceptionThrown") {
    const d = msg.params.exceptionDetails;
    exceptions.push({
      desc: d.exception?.description || d.text,
      frames: (d.stackTrace?.callFrames || []).map((f) => `${f.url}:${f.lineNumber}:${f.columnNumber}`),
    });
  } else if (msg.method === "Runtime.consoleAPICalled") {
    consoleMsgs.push(msg.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
  }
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
// 3 倍像素比截图，便于验收查看（内部渲染仍是 256×240）
await send("Emulation.setDeviceMetricsOverride", {
  width: 256,
  height: 240,
  deviceScaleFactor: 3,
  mobile: false,
});
await send("Page.navigate", { url });

// 轮询调试标记，最多等 12 秒
let marker = "Loading Mario...";
for (let i = 0; i < 12; i++) {
  await sleep(1000);
  const r = await send("Runtime.evaluate", {
    expression: `document.getElementById('loading')?.textContent || ''`,
    returnByValue: true,
  });
  marker = r.result?.value ?? marker;
  if (marker !== "Loading Mario...") break;
}

// 读取页面上实体数量与画布信息
const info = await send("Runtime.evaluate", {
  expression: `JSON.stringify({
    marker: document.getElementById('loading')?.textContent,
    canvas: document.querySelectorAll('canvas').length,
    bodyChildren: document.body.children.length,
    children: (window.__game?.world?.children || []).map(c => ({
      cls: c.constructor.name,
      x: Math.round(c.pos.x), y: Math.round(c.pos.y),
      w: Math.round(c.width), h: Math.round(c.height),
      visible: c.isVisible?.(), floating: !!c.floating,
      hasBody: !!c.body,
      collected: c.collected,
      b: c.body ? [Math.round(c.body.bounds?.min?.x), Math.round(c.body.bounds?.min?.y), Math.round(c.body.bounds?.max?.x), Math.round(c.body.bounds?.max?.y)] : null
    })),
    playerBounds: (() => {
      const p = (window.__game?.world?.children || []).find(c => c.constructor.name === 'Player');
      return p ? [Math.round(p.body.bounds.min.x), Math.round(p.body.bounds.min.y), Math.round(p.body.bounds.max.x), Math.round(p.body.bounds.max.y)] : null;
    })(),
    ground: (() => {
      const g = (window.__game?.world?.children || []).find(c => c.constructor.name === 'Terrain' && c.width > 100);
      return g ? { pos: [g.pos.x, g.pos.y], w: g.width, h: g.height,
        anchor: [g.anchorPoint?.x, g.anchorPoint?.y],
        bounds: [g.bounds?.min?.x, g.bounds?.min?.y, g.bounds?.max?.x, g.bounds?.max?.y] } : null;
    })(),
    vp: {
      x: Math.round(window.__game?.viewport?.pos?.x), y: Math.round(window.__game?.viewport?.pos?.y),
      w: window.__game?.viewport?.width, h: window.__game?.viewport?.height
    },
    summary: (() => {
      const list = window.__game?.world?.children || [];
      const counts = {};
      let maxX = 0; let fallen = [];
      for (const c of list) {
        const k = c.constructor.name;
        counts[k] = (counts[k] || 0) + 1;
        maxX = Math.max(maxX, c.pos.x + (c.width || 0));
        if (k === "Goomba" && c.pos.y > 264) fallen.push(Math.round(c.pos.x));
      }
      return { counts, maxX: Math.round(maxX), fallen };
    })(),
    worldPos: { x: Math.round(window.__game?.world?.pos?.x), y: Math.round(window.__game?.world?.pos?.y) },
    canvases: Array.from(document.querySelectorAll('canvas')).map(c => {
      const r = c.getBoundingClientRect();
      return { w: c.width, h: c.height, parent: c.parentElement?.id || c.parentElement?.tagName,
        rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)],
        css: c.style.cssText, z: getComputedStyle(c).zIndex };
    })
  })`,
  returnByValue: true,
});
console.log("PAGE:", info.result?.value);
console.log("EXCEPTIONS:", exceptions.length ? JSON.stringify(exceptions, null, 2) : "none");
if (consoleMsgs.length) console.log("CONSOLE:", consoleMsgs.join("\n"));

const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.writeFileSync(out, Buffer.from(shot.data, "base64"));
console.log("SHOT:", out, fs.statSync(out).size, "bytes");

ws.close();
chrome.kill();
process.exit(0);
