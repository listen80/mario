import { spawn } from "node:child_process";
import http from "node:http";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9235;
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
await send("Page.navigate", { url: "http://localhost:3000/" });
await sleep(1500);

const diag = await evalExpr(`(() => {
  const inp = window.__me.input;
  window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowDown',key:'ArrowDown',keyCode:40,which:40,bubbles:true}));
  const afterDown = { down: inp.isKeyPressed('down'), up: inp.isKeyPressed('up') };
  window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowDown',key:'ArrowDown',keyCode:40,which:40,bubbles:true}));
  const afterUp = { down: inp.isKeyPressed('down') };
  return JSON.stringify({ afterDown, afterUp, sel: window.__menu?.selection });
})()`);
console.log("输入诊断:", diag);

const keyDown = (keyCode) => evalExpr(`window.__me.input.triggerKeyEvent(${keyCode}, true)`);
const keyUp = (keyCode) => evalExpr(`window.__me.input.triggerKeyEvent(${keyCode}, false)`);

// 按 3 次下
for (let i = 0; i < 3; i++) {
  await keyDown(40); await sleep(60); await keyUp(40); await sleep(120);
}
const before = await evalExpr(`JSON.stringify({
  players: (window.__game.world.children||[]).filter(c=>c.constructor.name==='Player').length,
  texts: (window.__game.world.children||[]).length
})`);
console.log("下移后:", before);

// 回车进入
await keyDown(13); await sleep(60); await keyUp(13);
await sleep(1200);
const after = await evalExpr(`JSON.stringify({
  level: window.__game.gameState.levelIndex,
  ticks: window.__menu?.ticks,
  sel: window.__menu?.selection,
  players: (window.__game.world.children||[]).filter(c=>c.constructor.name==='Player').length,
  counts: (()=>{const c={};for(const o of window.__game.world.children)c[o.constructor.name]=(c[o.constructor.name]||0)+1;return c;})()
})`);
console.log("回车后:", after);
const last = await evalExpr(`JSON.stringify(window.__menu?.last)`);
console.log("菜单末帧快照:", last);
console.log("EXCEPTIONS:", exceptions.length ? exceptions.join("\n") : "none");

const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
import fs from "node:fs";
fs.writeFileSync("tools/_menu-nav.png", Buffer.from(shot.data, "base64"));
ws.close(); chrome.kill(); process.exit(0);
