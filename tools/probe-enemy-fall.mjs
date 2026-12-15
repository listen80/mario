import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9231;
const LEVEL = Number(process.argv[2] || 10);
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
await send("Page.navigate", { url: `http://localhost:3000/?level=${LEVEL}` });
await sleep(1500);

const snap = `JSON.stringify((()=>{
  const gs=(window.__game.world.children||[]).filter(c=>["Goomba","Koopa"].includes(c.constructor.name));
  return gs.map(g=>({k:g.constructor.name,x:Math.round(g.pos.x),y:Math.round(g.pos.y),dir:g.dir,state:g.state,ahead:g._groundAhead?.(),vy:+(g.body.vel.y).toFixed(2)}));
})())`;

for (let t = 0; t < 12; t++) {
  const r = await send("Runtime.evaluate", { expression: snap, returnByValue: true });
  const arr = JSON.parse(r.result.value || "[]");
  console.log(`t=${t * 200}ms`, JSON.stringify(arr));
  await sleep(200);
}

// 地形段一览
const terr = await send("Runtime.evaluate", { expression: `JSON.stringify((window.__game.world.children||[]).filter(c=>c.constructor.name==='Terrain'&&c.width>16).map(c=>({x:Math.round(c.pos.x),w:c.width,y:Math.round(c.pos.y)})))`, returnByValue: true });
console.log("TERRAIN", terr.result.value);
ws.close(); chrome.kill(); process.exit(0);
