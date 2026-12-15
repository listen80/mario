import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9228;
const getJson = (p) => new Promise((res, rej) => {
  http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => {
    let b = ""; r.on("data", (c) => (b += c)); r.on("end", () => res(JSON.parse(b)));
  }).on("error", rej);
});
const chrome = spawn(CHROME, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${PORT}`, "about:blank"], { stdio: "ignore", detached: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let target;
for (let i = 0; i < 20; i++) { try { target = (await getJson("/json/list")).find((t) => t.type === "page"); if (target) break; } catch {} await sleep(300); }
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });
let id = 0; const pending = new Map();
ws.on("message", (d) => { const m = JSON.parse(d.toString()); if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); } });
const send = (method, params = {}) => new Promise((res) => { const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params })); });
await send("Runtime.enable");
await send("Page.enable");
await send("Page.navigate", { url: "http://localhost:3000/?level=0&debug=1" });
await sleep(2000);
await send("Runtime.evaluate", { expression: `(()=>{const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); p.pos.x=600;p.pos.y=192;if(p.body)p.body.vel.set(0,0);})()`, returnByValue: true });
await sleep(600);
const r = await send("Runtime.evaluate", { returnByValue: true, expression: `JSON.stringify({
  names: (window.__game.world.children||[]).map(c=>c.constructor.name),
  overlay: (()=>{const o=(window.__game.world.children||[]).find(c=>c.constructor.name==='DebugOverlay'); return o?{w:o.width,h:o.height,pos:[o.pos.x,o.pos.y],vis:o.isVisible?.(),text:o.readout?._text,roPos:[o.readout?.pos.x,o.readout?.pos.y],roVis:o.readout?.isVisible?.(),tex:[o.readout?.canvasTexture?.width,o.readout?.canvasTexture?.height]}:null})(),
  hud: (()=>{const h=(window.__game.world.children||[]).find(c=>c.constructor.name==='HUD'); return h?h._text:null})()
})` });
console.log("RESULT:", JSON.stringify(r));
const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.writeFileSync("tools/_debug-tag.png", Buffer.from(shot.data, "base64"));
ws.close(); chrome.kill(); process.exit(0);
