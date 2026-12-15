import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";
import fs from "node:fs";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9237;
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
const exceptions = [];
ws.on("message", (d) => { const m = JSON.parse(d.toString()); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } else if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); });
const send = (method, params = {}) => new Promise((res) => { const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params })); });
const evalExpr = async (e) => (await send("Runtime.evaluate", { expression: e, returnByValue: true })).result?.value;

await send("Runtime.enable"); await send("Page.enable");
await send("Page.navigate", { url: "http://localhost:3000/?level=11" });
await sleep(1500);

// 传送玩家到关卡右端，触发通关横幅
await evalExpr(`(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); if(p) p.pos.x=99999; })()`);
await sleep(1200);

const after = await evalExpr(`JSON.stringify((()=>{const c={};for(const o of window.__game.world.children)c[o.constructor.name]=(c[o.constructor.name]||0)+1;return c;})())`);
console.log("通关后计数:", after);
console.log("EXCEPTIONS:", exceptions.length ? exceptions.join("\n") : "none");

const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.writeFileSync("tools/_end.png", Buffer.from(shot.data, "base64"));
console.log("SHOT: tools/_end.png");
ws.close(); chrome.kill(); process.exit(0);
