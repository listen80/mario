import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";
import fs from "node:fs";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9236;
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
await send("Page.navigate", { url: "http://localhost:3000/?level=0" });
await sleep(1500);

const diag = await evalExpr(`(() => {
  const inp = window.__me.input;
  const p = (window.__game.world.children||[]).find(c=>c.constructor.name==='Player');
  const ad = window.__game.world.adapter;
  const w = window.__game.world;
  return JSON.stringify({
    onGround: p.onGround, surf: p.body.onSurface, falling: p.body.falling, jumping: p.body.jumping,
    adapterGround: ad?.isGrounded ? ad.isGrounded(p) : 'n/a',
    vy: Math.round(p.body.vel.y*100)/100, y: Math.round(p.pos.y*100)/100,
    gravityY: w.gravity?.y, mass: p.body.mass, gScale: p.body.gravityScale,
    forceY: Math.round(p.body.force.y*100)/100, tick: window.__me.timer.tick,
    ignoreGravity: p.body.ignoreGravity
  });
})()`);
console.log("jump 诊断:", diag);

const u0 = await evalExpr(`(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); return p.__upd||0; })()`);
await sleep(80);
const u1 = await evalExpr(`(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); return p.__upd||0; })()`);
console.log("update 次数 / 80ms:", u1 - u0, "（约", Math.round((u1-u0)/5), "次/帧）");

// 通过官方按键事件触发真实起跳（按住跳跃键），逐帧采样最高点
await evalExpr(`window.__me.input.triggerKeyEvent(32, true)`);
const ys = [];
const frames = [];
for (let i = 0; i < 30; i++) {
  await sleep(40);
  const row = await evalExpr(`(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); return p?{y:Math.round(p.pos.y*100)/100, vy:Math.round(p.body.vel.y*100)/100, g:!!p.onGround}:null; })()`);
  ys.push(row.y); frames.push(row);
}
await evalExpr(`window.__me.input.triggerKeyEvent(32, false)`);
const base = ys[0];
const apex = Math.min(...ys);
console.log("基线 y:", base, "最高点 y:", apex, "爬升 px:", Math.round((base - apex) * 10) / 10, "≈ 瓦片:", ((base - apex) / 16).toFixed(2));
console.log("采样:", JSON.stringify(ys));
console.log("帧状态:", JSON.stringify(frames.slice(0, 8)));
console.log("EXCEPTIONS:", exceptions.length ? exceptions.join("\n") : "none");
ws.close(); chrome.kill(); process.exit(0);
