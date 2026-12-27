/**
 * 项目入口：ES Module 方式初始化 melonjs 20
 * 运行方式：在项目根目录执行 `node tools/static-server.mjs`（默认 3000 端口），
 * 浏览器打开 http://localhost:3000
 */
import * as me from "melonjs";

import MenuScreen from "./screens/menu-screen.js";
import PlayScreen from "./screens/play-screen.js";
import { gameState } from "./data/game-state.js";
import Fireball from "./entities/fireball.js";
import Terrain from "./entities/terrain.js";

/**
 * 游戏资源清单。
 * 雪碧图 JSON 与原图保持同目录，便于 melonjs 按 atlas 切片。
 */
const ASSETS = [
  {
    name: "mario-sprites",
    type: "image",
    src: "assets/sprites/mario.png",
  },
  {
    name: "mario-atlas",
    type: "json",
    src: "assets/sprites/mario-atlas.json",
  },
];

/**
 * 初始化 melonjs 渲染器、资源加载器与场景切换。
 */
async function initGame() {
  // 1. 构造 Application 并构建渲染器，挂载到页面上的 #game-container 容器
  const app = new me.Application(256, 240, {
    parent: "game-container",
    scale: "auto",
    scaleMethod: "fit",
    // 整数缩放取整：fit 下把缩放比向下取整到 backing 的整数倍，避免非整数 CSS
    // 尺寸做最近邻放大时，砖块/角色边缘在亚像素边界逐帧闪烁。
    scaleRounding: "integer",
    // 强制 Canvas2D 渲染器：菜单 / 暂停菜单直接取原生 2D 上下文绘制文字。
    // AUTO 会协商到 WebGL/WebGPU，其 getContext() 返回的是 gl/GPU 上下文，
    // 没有 save/restore/fillText 等 2D API，会抛 “ctx.save is not a function”。
    renderer: me.video.CANVAS,
    transparent: false,
    antiAlias: false,
  });
  await app.init();
  // URL `?debug=1` 打开调试开关（碰撞盒 / 坐标辅助）
  gameState.debug = new URLSearchParams(location.search).get("debug") === "1";
  globalThis.__game = me.game; // 调试用：供本地验收脚本读取世界实体
  globalThis.__me = me; // 调试用：输入自检读取引擎命名空间
  globalThis.__game.gameState = gameState; // 调试用：读取关卡进度 / 通关标记
  globalThis.__game.Fireball = Fireball; // 调试用：复测火球投射
  globalThis.__game.Terrain = Terrain; // 调试用：复测台阶跨越

  // 2. 注册场景：关卡选择菜单（复用内置 MENU 状态）+ 主玩法场景
  me.state.set(me.state.MENU, new MenuScreen());
  me.state.set(me.state.PLAY, new PlayScreen());

  // 3. 预加载资源，加载完成后隐藏启动遮罩：
  //    普通启动进关卡选择菜单；带 ?level= / ?debug= 的调试链接直进玩法场景。
  const params = new URLSearchParams(location.search);
  const startState =
    params.has("level") || params.has("debug") ? me.state.PLAY : me.state.MENU;
  me.loader
    .preload(
      ASSETS,
      () => {
        const loading = document.getElementById("loading");
        if (loading) loading.remove();
        me.state.change(startState);
      },
      false
    )
    .catch((err) => {
      console.error("资源预加载失败:", err);
      const loading = document.getElementById("loading");
      if (loading) loading.textContent = "资源加载失败，请确认 assets/sprites/ 存在后刷新";
    });
}

// DOM 就绪后启动
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initGame);
} else {
  initGame();
}
