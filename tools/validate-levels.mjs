/**
 * 静态校验关卡数据：坐标越界、地面段重叠、管道落地、敌人不悬空，
 * 以及沟壑宽度 / 浮空平台间距是否在跳跃包络内。
 * 用法：node tools/validate-levels.mjs
 */
import { LEVELS } from "../src/data/levels.js";
import { THEME_NAMES } from "../src/data/themes.js";

let problems = 0;
const fail = (msg) => { problems += 1; console.error("✗ " + msg); };

/** 跳跃包络：给定爬升行数（正数=升高），返回允许的最大水平边距（格）。 */
function maxDxForRise(rise) {
  if (rise <= 0) return 7;
  if (rise === 1) return 6;
  if (rise === 2) return 5;
  if (rise === 3) return 3;
  return 0;
}

for (const level of LEVELS) {
  const tag = `L${String(LEVELS.indexOf(level) + 1).padStart(2, "0")} ${level.name}`;
  const W = level.levelW;

  // 地面段：边界 + 互不重叠
  const segs = [...level.ground].sort((a, b) => a.x - b.x);
  for (const seg of segs) {
    if (seg.x < 0 || seg.x + seg.w > W) {
      fail(`${tag} 地面段越界: x=${seg.x} w=${seg.w} levelW=${W}`);
    }
  }
  for (let i = 1; i < segs.length; i++) {
    if (segs[i].x < segs[i - 1].x + segs[i - 1].w) {
      fail(`${tag} 地面段重叠: ${JSON.stringify(segs[i - 1])} / ${JSON.stringify(segs[i])}`);
    }
  }

  // 实体边界检查
  const checkX = (list, label, widthKey) => {
    for (const e of list) {
      const w = widthKey ? e[widthKey] : 1;
      if (e.x < 0 || e.x + w > W) fail(`${tag} ${label}越界: x=${e.x} w=${w} levelW=${W}`);
    }
  };
  checkX(level.platforms, "平台", "w");
  checkX(level.pipes, "管道", "w");
  checkX(level.coins, "金币");
  checkX(level.goombas, "Goomba");
  checkX(level.koopas || [], "Koopa");
  checkX(level.piranhas || [], "食人花");
  checkX(level.decor || [], "装饰");

  // 食人花：行号范围 + 必须落在某管道口水平投影上
  for (const p of level.piranhas || []) {
    if (p.row > 0 || p.row < -6) fail(`${tag} 食人花行号越界: row=${p.row}`);
    const onPipe = level.pipes.some((pipe) => p.x >= pipe.x && p.x + 1 <= pipe.x + pipe.w);
    if (!onPipe) fail(`${tag} 食人花未落在管道口: x=${p.x}`);
  }

  // 管道必须落在某段地面上（水平投影覆盖）
  for (const pipe of level.pipes) {
    const onGround = segs.some((s) => pipe.x >= s.x && pipe.x + pipe.w <= s.x + s.w);
    if (!onGround) fail(`${tag} 管道悬空/超出地面: x=${pipe.x} w=${pipe.w} h=${pipe.h}`);
  }

  // Goomba / Koopa 必须站在地面段上（暂无平台边缘传感器，落在沟壑上方会坠崖）
  for (const g of level.goombas) {
    const onGround = segs.some((s) => g.x >= s.x && g.x + 1 <= s.x + s.w);
    if (!onGround) fail(`${tag} Goomba 落在沟壑上方: x=${g.x}`);
  }
  for (const k of level.koopas || []) {
    const onGround = segs.some((s) => k.x >= s.x && k.x + 1 <= s.x + s.w);
    if (!onGround) fail(`${tag} Koopa 落在沟壑上方: x=${k.x}`);
  }

  // 平台行号范围 + 类型白名单
  const PLATFORM_TYPES = ["brick", "question", "block", "oneway"];
  for (const p of level.platforms) {
    if (p.row > 0 || p.row < -6) fail(`${tag} 平台行号越界: row=${p.row}`);
    if (!PLATFORM_TYPES.includes(p.type)) fail(`${tag} 平台类型未知: ${p.type}`);
  }
  const DECOR_TYPES = ["cloud", "hill", "tree", "bush"];
  for (const d of level.decor || []) {
    if (!DECOR_TYPES.includes(d.type)) fail(`${tag} 装饰类型未知: ${d.type}`);
  }
  if (level.theme && !THEME_NAMES.includes(level.theme)) {
    fail(`${tag} 主题未知: theme=${level.theme}（允许 ${THEME_NAMES.join("/")}）`);
  }

  // 沟壑：超直跳上限须有沟内踏石；踏石按所在沟壑分组，校验地面→石→地面可达链
  const plats = [...level.platforms].sort((a, b) => a.x - b.x);
  const gaps = [];
  for (let i = 1; i < segs.length; i++) {
    const e1 = segs[i - 1].x + segs[i - 1].w;
    const s2 = segs[i].x;
    gaps.push({ e1, s2, gap: s2 - e1, stones: [] });
  }
  for (const p of plats) {
    const g = gaps.find((gg) => p.x >= gg.e1 && p.x + p.w <= gg.s2);
    if (g) g.stones.push(p);
  }
  for (const gg of gaps) {
    if (gg.gap > 7 && gg.stones.length === 0) {
      fail(`${tag} 沟壑过宽(${gg.gap} 格)且无踏石: ${gg.e1}..${gg.s2}`);
      continue;
    }
    const st = gg.stones;
    if (st.length) {
      const first = st[0];
      const last = st[st.length - 1];
      const dxEntry = first.x - gg.e1;
      const riseEntry = -first.row;
      const entryOk = dxEntry <= maxDxForRise(riseEntry);
      const dxExit = gg.s2 - (last.x + last.w);
      const exitOk = dxExit <= maxDxForRise(last.row); // 落地为下降，rise≤0
      if (!entryOk && !exitOk) {
        fail(`${tag} 沟壑踏石两侧均不可达: ${gg.e1}..${gg.s2} 首石 dx=${dxEntry} 末石 dx=${dxExit}`);
      }
      for (let i = 1; i < st.length; i++) {
        const a = st[i - 1];
        const b = st[i];
        const dx = b.x - (a.x + a.w);
        const rise = a.row - b.row; // b 更高为正
        if (rise > 3) {
          fail(`${tag} 踏石爬升过陡: row ${a.row}→${b.row}`);
        } else if (dx > maxDxForRise(rise)) {
          fail(`${tag} 踏石间距过大: dx=${dx} rise=${rise}（上限 ${maxDxForRise(rise)}）`);
        }
      }
    }
  }

  console.log(
    `✓ ${tag}  宽=${W} 地面段=${level.ground.length} 平台=${level.platforms.length} ` +
    `管道=${level.pipes.length} 金币=${level.coins.length} Goomba=${level.goombas.length} ` +
    `Koopa=${(level.koopas || []).length} 食人花=${(level.piranhas || []).length}`
  );
}

if (problems > 0) {
  console.error(`\n共 ${problems} 处问题。`);
  process.exit(1);
}
console.log("\n全部关卡数据校验通过。");
