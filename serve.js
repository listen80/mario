/**
 * 一键启动：本地静态服务器就绪后自动用 Chrome 打开游戏页面。
 *
 * 用法：
 *   node serve.js              # 默认 3000 端口，打开 http://localhost:3000
 *   node serve.js 8080         # 指定端口
 *   PORT=8080 node serve.js   # 环境变量指定端口
 *
 * 说明：ESM 必须走 HTTP，不能直接双击 index.html；本脚本提供正确 MIME，
 * 并放行 node_modules（importmap 解析 melonjs）。
 */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn, execFile } from "node:child_process";

const root = process.cwd();
const port = Number(process.argv[2] || process.env.PORT || 3000);
const url = `http://localhost:${port}`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";

  const filePath = path.join(root, path.normalize(urlPath));
  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end("Not Found: " + urlPath);
      return;
    }
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream",
    });
    res.end(data);
  });
});

/** 在 Windows 常见路径里找 Chrome / Edge 可执行文件。 */
function findBrowser() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

/** 用系统默认浏览器 / 找到的浏览器打开 URL。 */
function openInBrowser(target) {
  const browser = findBrowser();
  if (browser) {
    const child = spawn(browser, [target], { detached: true, stdio: "ignore" });
    child.unref();
    return;
  }
  // 兜底：按平台调系统默认打开方式
  const platform = os.platform();
  if (platform === "win32") {
    execFile("cmd", ["/c", "start", "", target], () => {});
  } else if (platform === "darwin") {
    spawn("open", [target], { detached: true, stdio: "ignore" }).unref();
  } else {
    spawn("xdg-open", [target], { detached: true, stdio: "ignore" }).unref();
  }
}

server.listen(port, () => {
  console.log(`[serve] 游戏已启动：${url}`);
  console.log(`[serve] 关卡切换：${url}/?level=0 （索引 0–11）`);
  // 稍等一拍再拉起浏览器，避免页面在服务器就绪前打开
  setTimeout(() => openInBrowser(url), 300);
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`[serve] 端口 ${port} 已被占用，换个端口重试：node serve.js <端口>`);
  } else {
    console.error("[serve] 启动失败：", err);
  }
  process.exit(1);
});
