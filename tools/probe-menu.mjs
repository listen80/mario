import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9233;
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
for (let i = 0; i < 20; i++) { try { target = (await getJson("/json/list")).find((t) => t.type === "page"); if (target) break; } catch {} await sleep(300); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res) => { ws.on("open", res); });
let id = 0; const pending = new Map();
ws.on("message", (d) => { const m = JSON.parse(d.toString()); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((res) => { const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params })); });
await send("Runtime.enable"); await send("Page.enable");
await send("Page.navigate", { url: process.argv[2] || "http://localhost:3000/" });
await sleep(2000);
const r = await send("Runtime.evaluate", {
  expression: `JSON.stringify((window.__game.world.children||[]).map(c=>({
    n:c.constructor.name,
    text:JSON.stringify(c._text),
    tw:c.canvasTexture?.width, th:c.canvasTexture?.height,
    vis:typeof c.isVisible==='function'?c.isVisible():null,
    parent:!!c.parent, ancestor:!!c.ancestor, inVp:!!c.inViewport,
    floating:!!c.floating, dirty:!!c.isDirty,
    fill:c.fillStyle?.toRGBA?.(),
    bounds:[c.bounds?.min?.x,c.bounds?.min?.y,c.bounds?.max?.x,c.bounds?.max?.y],
    pos:[Math.round(c.pos.x),Math.round(c.pos.y)],
    anchor:[c.anchorPoint?.x,c.anchorPoint?.y]
  })))`,
  returnByValue: true,
});
console.log(r.result.value);
ws.close(); chrome.kill(); process.exit(0);
