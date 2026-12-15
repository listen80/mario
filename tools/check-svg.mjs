/**
 * 验证 SVG data URL 图片在浏览器内解码成功，并可画到离屏 canvas。
 * 用法：node tools/check-svg.mjs
 */
import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9224;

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
await send("Page.navigate", { url: "http://localhost:3000/?level=0" });
for (let i = 0; i < 12; i++) { await sleep(1000); const r = await send("Runtime.evaluate", { expression: `document.getElementById('loading')?.textContent || ''`, returnByValue: true }); if (r.result?.value !== "Loading Mario...") break; }

const r = await send("Runtime.evaluate", {
  expression: `(async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><rect x="4" y="4" width="9" height="8" fill="#3fae3a"/></svg>';
    const img = new Image();
    await new Promise((res) => { img.onload = res; img.onerror = res; img.src = "data:image/svg+xml;utf8," + encodeURIComponent(svg); });
    const c = document.createElement('canvas'); c.width = 16; c.height = 16;
    const ctx = c.getContext('2d');
    let drew = false;
    try { ctx.drawImage(img, 0, 0); drew = true; } catch (e) { drew = false; }
    const px = ctx.getImageData(4, 4, 1, 1).data;
    return JSON.stringify({ complete: img.complete, w: img.naturalWidth, h: img.naturalHeight, drew, px: [...px] });
  })()`,
  returnByValue: true, awaitPromise: true,
});
console.log("SVG CHECK:", r.result?.value);

const k = await send("Runtime.evaluate", {
  expression: `JSON.stringify(window.__ko || null)`,
  returnByValue: true,
});
console.log("KOOPAS:", k.result?.value);
console.log("EXCEPTIONS:", exceptions.length ? JSON.stringify(exceptions) : "none");
ws.close(); chrome.kill(); process.exit(0);
