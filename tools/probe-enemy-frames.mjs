import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9232;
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
await sleep(800);

// 每 100ms 采样，连续 30 次，打印每个敌人 x/y/dir/ahead/onGround
const snap = `JSON.stringify((()=>{
  const gs=(window.__game.world.children||[]).filter(c=>["Goomba","Koopa"].includes(c.constructor.name));
  return gs.map(g=>({x:Math.round(g.pos.x),y:Math.round(g.pos.y),d:g.dir,vx:+(g.body.vel.x).toFixed(2),ah:g._groundAhead?.(),og:g.onGround,by:g.body.onSurface}));
})())`;
for (let t = 0; t < 30; t++) {
  const r = await send("Runtime.evaluate", { expression: snap, returnByValue: true });
  console.log(`f${t}`, r.result.value);
  await sleep(100);
}
ws.close(); chrome.kill(); process.exit(0);
