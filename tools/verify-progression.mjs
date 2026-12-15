/**
 * 复测通关推进：
 *  A. 加载 ?level=2（窄台起步，宽 64），传送到右端，应自动跳到第 4 关（索引 3）。
 *  B. 加载 ?level=11（最后一关，宽 108），传送到右端，应弹出通关横幅、finished=true。
 * 用法：node tools/verify-progression.mjs
 */
import { spawn } from "node:child_process";
import http from "node:http";
import fs from "node:fs";
import WebSocket from "ws";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9224;

function getJson(p) {
  return new Promise((res, rej) => {
    http.get({ host: "127.0.0.1", port: PORT, path: p }, (r) => {
      let b = "";
      r.on("data", (c) => (b += c));
      r.on("end", () => res(JSON.parse(b)));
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
  try { target = (await getJson("/json/list")).find((t) => t.type === "page"); if (target) break; } catch {}
  await sleep(300);
}
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.on("open", res); ws.on("error", rej); });

let id = 0;
const pending = new Map();
const exceptions = [];
ws.on("message", (d) => {
  const m = JSON.parse(d.toString());
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); }
  else if (m.method === "Runtime.exceptionThrown") exceptions.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
});
const send = (method, params = {}) => new Promise((res) => {
  const mid = ++id; pending.set(mid, res); ws.send(JSON.stringify({ id: mid, method, params }));
});

await send("Runtime.enable");
await send("Page.enable");
await send("Emulation.setDeviceMetricsOverride", { width: 256, height: 240, deviceScaleFactor: 3, mobile: false });

async function load(url) {
  await send("Page.navigate", { url });
  for (let i = 0; i < 12; i++) {
    await sleep(1000);
    const r = await send("Runtime.evaluate", { expression: `!document.getElementById('loading')`, returnByValue: true });
    if (r.result?.value) break;
  }
}

async function state() {
  const r = await send("Runtime.evaluate", {
    expression: `JSON.stringify({
      levelIndex: window.__game.gameState.levelIndex,
      finished: window.__game.gameState.finished,
      gameOver: window.__game.gameState.gameOver,
      lives: window.__game.gameState.lives,
      coins: window.__game.gameState.coins,
      time: window.__game.gameState.time,
      query: location.search,
      counts: (() => { const c={}; for(const o of window.__game.world.children){c[o.constructor.name]=(c[o.constructor.name]||0)+1;} return c; })()
    })`,
    returnByValue: true,
  });
  return JSON.parse(r.result.value);
}

// A. 中段关卡推进
await load("http://localhost:3000/?level=2");
await send("Runtime.evaluate", { expression: `(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); if(p){p.pos.x=1008;p.pos.y=192;if(p.body)p.body.vel.set(0,0);} })()`, returnByValue: true });
await sleep(900);
const a = await state();
console.log("A 推进后:", JSON.stringify(a));

// B. 末关通关横幅
await load("http://localhost:3000/?level=11");
await send("Runtime.evaluate", { expression: `(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); if(p){p.pos.x=1712;p.pos.y=192;if(p.body)p.body.vel.set(0,0);} })()`, returnByValue: true });
await sleep(900);
const b = await state();
console.log("B 末关后:", JSON.stringify(b));
const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.writeFileSync("tools/end-banner.png", Buffer.from(shot.data, "base64"));

// C. 命尽游戏结束：首关预置 1 命，传送到坠崖线以下，应弹 GameOver 横幅、lives=0
await load("http://localhost:3000/?level=0");
await send("Runtime.evaluate", { expression: `window.__game.gameState.lives = 1`, returnByValue: true });
await send("Runtime.evaluate", { expression: `(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); if(p){p.pos.x=200;p.pos.y=300;if(p.body)p.body.vel.set(0,0);} })()`, returnByValue: true });
await sleep(900);
const c = await state();
console.log("C 命尽后:", JSON.stringify(c));
const shotC = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
fs.writeFileSync("tools/game-over.png", Buffer.from(shotC.data, "base64"));

// D. 金币奖励：预置 99 金币，吃到第一枚应 +1 命、金币回到 0
await load("http://localhost:3000/?level=0");
await send("Runtime.evaluate", { expression: `window.__game.gameState.coins = 99`, returnByValue: true });
await send("Runtime.evaluate", { expression: `(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); if(p){p.pos.x=320;p.pos.y=140;if(p.body)p.body.vel.set(0,0);} })()`, returnByValue: true });
await sleep(600);
const d = await state();
console.log("D 吃金币后:", JSON.stringify(d));

// E. 火焰花 / 火球：玩家进入火焰形态，发射火球命中最近 Goomba
await load("http://localhost:3000/?level=0");
await send("Runtime.evaluate", { expression: `(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); p.setFire(); p.pos.x=352; p.pos.y=192; if(p.body)p.body.vel.set(0,0); })()`, returnByValue: true });
const eBefore = await state();
await send("Runtime.evaluate", { expression: `(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); const fb=new window.__game.Fireball(352,196,1); window.__me.game.world.addChild(fb); })()`, returnByValue: true });
await sleep(700);
const eAfter = await state();
const eDetail = await send("Runtime.evaluate", {
  expression: `JSON.stringify((window.__game.world.children||[]).filter(c=>['Goomba','Koopa'].includes(c.constructor.name)).map(c=>({k:c.constructor.name,x:Math.round(c.pos.x),y:Math.round(c.pos.y),state:c.state})))`,
  returnByValue: true,
});
console.log("E 火焰前:", JSON.stringify({ fire: eBefore.counts }));
console.log("E 火球后:", JSON.stringify(eAfter));
console.log("E 敌状态:", eDetail.result?.value);

// F. 无敌星：进入无敌后接触敌人，敌人被消灭且不掉命
await load("http://localhost:3000/?level=0");
await send("Runtime.evaluate", { expression: `(() => { const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player'); p.setStar(); p.pos.x=352; p.pos.y=192; if(p.body)p.body.vel.set(0,0); })()`, returnByValue: true });
await sleep(700);
const f = await state();
const fDetail = await send("Runtime.evaluate", {
  expression: `JSON.stringify((window.__game.world.children||[]).filter(c=>['Goomba','Koopa'].includes(c.constructor.name)).map(c=>({k:c.constructor.name,x:Math.round(c.pos.x),state:c.state})))`,
  returnByValue: true,
});
console.log("F 无敌后:", JSON.stringify(f));
console.log("F 敌状态:", fDetail.result?.value);

// H. Koopa 龟壳：踩扁 → 静止壳 → 踢开滑行
await load("http://localhost:3000/?level=0");
await send("Runtime.evaluate", {
  expression: `(() => { const k=(window.__game.world.children||[]).find(c=>c.constructor.name==='Koopa'); k.stomp(); window.__koopa=k; })()`,
  returnByValue: true,
});
const hShell = await send("Runtime.evaluate", {
  expression: `JSON.stringify({state:window.__koopa.state, sliding:window.__koopa.sliding, x:Math.round(window.__koopa.pos.x)})`,
  returnByValue: true,
});
await send("Runtime.evaluate", {
  expression: `window.__koopa.kick(1)`,
  returnByValue: true,
});
await sleep(500);
const hSlide = await send("Runtime.evaluate", {
  expression: `JSON.stringify({state:window.__koopa.state, sliding:window.__koopa.sliding, x:Math.round(window.__koopa.pos.x), vx:Math.round(window.__koopa.body.vel.x)})`,
  returnByValue: true,
});
console.log("H 踩壳后:", hShell.result?.value);
console.log("H 踢壳后:", hSlide.result?.value);

// I. 单格台阶自动跨越：传送到终点一级台阶（col160, 顶面 y=200）左侧，按住右走应自动抬上台阶
await load("http://localhost:3000/?level=0");
await send("Runtime.evaluate", {
  expression: `(() => {
    const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player');
    p.pos.x=2496; p.pos.y=192;
    if(p.body)p.body.vel.set(0,0);
    window.dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight',key:'ArrowRight',keyCode:39,which:39,bubbles:true}));
  })()`,
  returnByValue: true,
});
await sleep(800);
const iState = await send("Runtime.evaluate", {
  expression: `JSON.stringify((()=>{const p=(window.__game.world.children||[]).find(c=>c.constructor.name==='Player');return {x:Math.round(p.pos.x), y:Math.round(p.pos.y), feet:Math.round(p.pos.y+p.currentH()), onGround:p.onGround};})())`,
  returnByValue: true,
});
await send("Runtime.evaluate", {
  expression: `window.dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowRight',key:'ArrowRight',keyCode:39,which:39,bubbles:true}))`,
  returnByValue: true,
});
console.log("I 台阶后:", iState.result?.value);

// G. 倒计时：加载后等待约 1.2 秒，时间应从 300 递减
await load("http://localhost:3000/?level=0");
await sleep(1200);
const g = await state();
console.log("G 倒计时:", JSON.stringify({ time: g.time, lives: g.lives }));

console.log("EXCEPTIONS:", exceptions.length ? JSON.stringify(exceptions) : "none");
ws.close(); chrome.kill(); process.exit(0);
