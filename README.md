# Super Mario Remake

基于 **melonjs** 的横版平台跳跃游戏复刻项目，使用 **ES Module** 组织代码。

## 技术栈

| 类别 | 选型 |
|------|------|
| 游戏引擎 | melonjs 20.x（20.19.0） |
| 模块规范 | ES Module（`"type": "module"`） |
| 运行环境 | Chrome（Chromium 内核，桌面 / 移动端） |
| 素材格式 | PNG 雪碧图 + JSON Atlas |
| 脚本工具 | Node.js 22+（无第三方图像处理依赖） |

## 目录结构

```
mario/
├── serve.js                    # 一键启动：静态服务器就绪后自动用 Chrome 打开游戏
├── vite.config.js              # 可选 Vite 打包配置（dev/build/preview，默认零构建链路保留）
├── index.html                  # 页面入口，挂载 canvas 并加载 ESM 脚本
├── package.json                # 项目元信息与 npm 脚本
├── assets/
│   └── sprites/
│       ├── mario.png           # 原始雪碧图（1188 × 1711）
│       ├── mario-atlas.json    # 自动生成的图集切片数据
│       └── SPRITE_ATLAS.md    # 雪碧图字段、分类与校准说明
├── docs/
│   ├── ORIGINAL-SMB-SPEC.md    # 原版 SMB1 分辨率/网格/32 关长度调研与对照
│   └── ref/
│       ├── SMB-1-1-map.png      # 官方 1-1 单横条地图（3584×240）
│       ├── maps-manifest.json  # 32 关地图像素/砖块列/屏数/对齐清单
│       ├── nesmaps/         # NESMaps 32 关背景-only 复合地图
│       └── decoded/maps/        # 批量解码产物：32 matrix/layout JSON + index.json + README
├── src/
│   ├── main.js                 # 入口：初始化渲染器、注册场景、预加载资源
│   ├── screens/
│   │   ├── menu-screen.js      # MENU 关卡选择菜单：↑/↓ 选关、Enter 进入
│   │   └── play-screen.js      # PLAY 主玩法场景：地形、玩家、敌人、视口跟随
│   ├── data/
│   │   ├── themes.js           # 主题色板分类（地上/地下/水下/高空/城堡）：天空与装饰配色
│   │   ├── frames.js           # 帧位配置（玩家 / Goomba / 地形 / 道具源图矩形）
│   │   ├── svg-frames.js       # SVG 兜底帧（Koopa 行走 / 火球 / 云 / 树 / 草丛），懒加载缓存
│   │   ├── game-state.js       # 全局计数状态（分数 / 金币 / 生命 / 关卡索引；分数金币跨关累计，新游戏清零）
│   │   ├── original-levels.js  # 原版复刻关卡（SMB1 1-1 / 2-1，据官方地图解码校正）
│   │   ├── level1.js           # 早期原型关卡（遗留参考）
│   │   └── levels.js           # 关卡表：原版复刻在前 + 自定义 10 关在后
│   └── entities/
│       ├── player.js           # 玩家：移动/奔跑、跳跃、重力、踩怪/受伤、大小/火焰/无敌状态、火球、重生
│       ├── terrain.js          # 静态地形：地面 / 砖块(可碎) / 问号砖 / 管道 / 单向平台
│       ├── goomba.js           # 敌人：巡逻、边缘折返、踩扁/尸体飞出、互不碰撞
│       ├── koopa.js            # 敌人：慢慢龟，walk/shell/slide 状态机；行走帧走 SVG 兜底，静止壳/踢壳滑行走 atlas 龟壳帧
│       ├── piranha.js          # 敌人：食人花，管口周期伸缩，露出后碰撞伤害，可被火球/无敌星消灭
│       ├── pause-menu.js       # 暂停菜单：全屏遮罩 + 继续/重开本关/返回主菜单，↑↓ 选择、Enter 确认
│       ├── touch-controls.js    # 触屏虚拟按键：仅触摸设备挂载，按钮映射为键盘事件（←/→/跳/跑/开火）
│       ├── coin.js             # 金币：三帧循环，玩家重叠收集
│       ├── mushroom.js         # 蘑菇：弹出移动，拾取后玩家变大
│       ├── flower.js           # 火焰花：弹出移动，拾取进入火焰形态
│       ├── star.js             # 无敌星：拾取后短时无敌，接触敌人直接消灭
│       ├── fireball.js         # 火球：水平飞行 + 重力弹跳，命中敌人消灭
│       ├── particle.js          # 短寿命粒子：踩怪/碎砖/吃道具/金币碎屑
│       ├── decor.js             # 背景装饰：云 / 山丘 / 树 / 草丛（非碰撞）
│       ├── goal.js             # 终点结构：城堡（源图砖块帧）+ 旗杆（像素形，非碰撞）
│       ├── hud.js              # 左上角分数 / 金币 / 生命 / 倒计时（浮动文本）
│       ├── end-banner.js       # 末关通关横幅：回车返回选关菜单
│       └── game-over-banner.js # 命尽游戏结束横幅：回车返回选关菜单
│   ├── audio/
│   │   ├── sfx.js              # WebAudio 振荡器合成音效：跳/踩/金币/道具/火焰/顶砖/受伤/死亡等
│   │   └── bgm.js              # 循环 BGM：WebAudio 合成原创轻快旋律，lookahead 调度，含静音开关
└── tools/
    ├── static-server.mjs       # 零依赖本地静态服务器（ESM 必须走 HTTP）
    ├── validate-levels.mjs     # 关卡数据静态校验：越界 / 重叠 / 悬空管道 / 沟壑敌人 / 踏石可达链
    ├── cdp-shot.mjs            # CDP 无头浏览器：内省世界实体并截图验收
    ├── cdp-input-test.mjs      # CDP 输入自检：验证移动 / 跳跃按键响应
    ├── fetch-reference-maps.mjs # 批量归档 NESMaps 32 关地图并生成尺寸清单
    ├── inspect-map.mjs          # 地图调色板与逐格平均 RGB 探查
    ├── crop-map.mjs             # 干净横条地图切段放大，供人工核对
    ├── decode-map.mjs          # 16px 砖块矩阵 JSON + 对照预览图
    ├── detect-ascii.mjs         # ASCII 分类网格，定位对象列位
    ├── extract-layout.mjs       # 提取地面段/管道/问号/金币/砖/敌人布局
    ├── row-profile.mjs          # 行剖面扫描，定位复合图主游玩帧横向带
    ├── cdp-multi-shot.mjs       # 多机位传送截图，分段复测关卡
    ├── verify-progression.mjs  # 复测通关推进：中段关跳转、末关横幅、生命/金币/倒计时/火球/无敌星
    ├── shot-resize.mjs         # 分辨率回归：默认/宽屏/移动三档视口，核对按比例自适应与居中无异常
    ├── shot-goal.mjs           # 终点结构复测：传送旗杆附近，核对城堡/旗杆落地与渲染
    ├── shot-all.mjs            # 逐关跑通 12 关并截图归档到 tools/shots/，统计异常/坠落敌人
    ├── check-svg.mjs           # 无头浏览器验证 SVG data URL 解码与 canvas 绘制
    ├── crop-shot.mjs           # 裁剪已存截图并放大，供像素级目检
    ├── extract-palette.mjs     # pngjs 量化抽样主色板，输出 palette.json
    ├── decode-maps-batch.mjs   # 批量把 nesmaps 截图解码为 matrix/layout JSON + 汇总索引
    ├── copy-assets.mjs         # 构建后拷贝运行时素材与 libs 到 dist/
    ├── extract-sprites.mjs      # 解析 PNG 并生成图集 JSON 的脚本
    ├── calibration.mjs          # 帧位校准：crop 放大 / bands 投影切框
    └── _contact.mjs             # 临时联系表：核对帧矩形是否完整
```

## 快速开始

### 1. 安装依赖

```bash
cd D:\github\mario
npm install
```

### 2. 本地启动（一键打开 Chrome）

melonjs 以 ESM 方式加载，需要通过 HTTP 访问，不能直接双击 `index.html`。

```bash
npm start
# 等价于：node serve.js
# 指定端口：node serve.js 8080
```

`serve.js` 会先起本地静态服务器，就绪后自动用 Chrome（找不到则回退系统默认浏览器）打开 `http://localhost:3000`。

> 关卡调试：URL 加查询参数切换关卡，如 `http://localhost:3000/?level=0`（索引 0=1-1 复刻、1=2-1 近似版，2–11 为自定义关，共 12 关）。
> 关卡数据校验：`node tools/validate-levels.mjs`。
> 底层静态服务器脚本：`tools/static-server.mjs`（`serve.js` 之外的备用启动方式）。

### 可选打包（Vite）

默认启动走零构建静态服务器；如需打包产物，可用 Vite。melonjs 作为**外部依赖（external）**，不打进业务 bundle，压缩后的引擎产物随仓库放在 `libs/melonjs/index.min.js`（由 `node tools/minify-engine.mjs` 用 rolldown 打包 + treeshake + minify 生成，约 1.1MB；npm 包原始未压缩 `build/index.js` 约 3.19MB，不入库），由 `index.html` 的 importmap 按相对路径在运行时加载；bundle 只打包游戏自身代码，运行时不访问外部 CDN / node_modules：

```bash
npm run dev:vite   # Vite 开发服务器（按需编译 ESM）
npm run build      # 产物输出到 dist/（本地构建，不入库），并把 assets/ 拷贝到 dist/assets/
npm run preview    # 本地预览 dist/ 构建产物
```

> 雪碧图 / 图集 JSON 由 `me.loader` 在运行时按字符串路径加载，不会被 Vite 自动收集；
> `tools/copy-assets.mjs` 在构建后显式复制 `assets/`、`libs/` 到 `dist/`。

### 部署（GitHub Pages）

- 游戏为纯 ESM 零构建运行，仓库开启 GitHub Pages（`master` 分支根目录），直接由根目录 `index.html` 发布；
- 线上地址：`https://listen80.github.io/mario/`；
- melonjs 以外部依赖形式随 `libs/` 放在仓库根目录，由 importmap 相对路径加载，线上无需访问外部 CDN；运行时素材位于根目录 `assets/sprites/`。

> 本地验收辅助：`node tools/cdp-shot.mjs` 用无头浏览器打开页面并截图到 `tools/_shot.png`；
> `node tools/cdp-input-test.mjs` 自检玩家移动 / 跳跃按键是否响应。二者依赖 `ws`（已在 devDependencies）。

### 3. 重新生成雪碧图

```bash
npm run build:sprites
# 等价于：node tools/extract-sprites.mjs
```

脚本读取 `assets/sprites/mario.png`，通过连通域包围盒自动切片，覆盖输出 `assets/sprites/mario-atlas.json`。

## 操作键位

| 动作 | 按键 |
|------|------|
| 左移 | `←` 或 `A` |
| 右移 | `→` 或 `D` |
| 跳跃（小跳 / 大跳） | `Space` / `W` / `↑`，按住跳得更高，松开截断上升速度 |
| 奔跑 | `Shift`（按住提高最高速与加速度） |
| 发射火球 | `X` 或 `J`（火焰形态） |
| 暂停 / 继续 | `Esc` 或 `P`（暂停时冻结世界并挂起 BGM） |
| 暂停菜单导航 | `↑` / `↓` 切换项，`Enter` 确认；`R` 重开本关，`Q` 返回主菜单 |
| 静音 / 取消静音 | `M`（全局 BGM 主音量开关） |
| 确认 / 横幅回车 | `Enter` |

> 触摸 / 粗指针设备会自动在屏幕两侧渲染虚拟按键（←/→ 方向、跳、跑、开火），非触摸设备不挂载。

## 当前进度

- [x] ESM 工程与 `index.html` 骨架
- [x] melonjs 渲染器初始化与场景注册
- [x] 资源清单（图片 + 图集 JSON）预加载
- [x] 玩家左右移动、地面摩擦、跳跃、重力与落地判定
- [x] 玩家与地形 / 敌人碰撞回调（`PLAYER_OBJECT` / `WORLD_SHAPE` / `ENEMY_OBJECT`）
- [x] 踩怪：从上方踩扁 Goomba 并回弹；侧面碰撞玩家受伤
- [x] 玩家死亡弹出、回到出生点重生，受击短暂无敌帧 + 闪烁
- [x] 占位地形：地面、砖块、问号砖、管道
- [x] 占位敌人：Goomba 左右巡逻、碰壁折返、踩扁后移除
- [x] Koopa（慢慢龟）实体：巡逻/重力/踩扁缩回壳/踢壳滑行四态；行走帧用 SVG 兜底，龟壳/滑行用 atlas 标定帧
- [x] 视口横向跟随玩家，并限制在关卡边界内
- [x] 雪碧图解析脚本、图集 JSON 与说明文档
- [x] 玩家 idle/run/jump 与 Goomba walk/stomped 帧已逐格标定，实体直接从源图矩形贴图（run/walk 帧循环）
- [x] 地形帧：地面/砖/问号砖/管道已标定贴图；蘑菇/花/金币/星帧已登记并接实体；源图无干净独立帧的 Koopa 行走/火球/云/树/草丛由 `svg-frames.js` 内联 SVG 兜底；美术尺寸与碰撞盒对齐列入遗留
- [x] 金币实体：三帧循环，玩家经过重叠即收集；踩怪 +100 分；左上角浮动 HUD 显示分数与金币数
- [x] Goomba 接入重力与落地判定，巡逻边界 / 撞墙折返保留
- [x] 顶砖回弹动画；问号砖首次被顶出金币并转为已用砖
- [x] 关卡布局抽到 `level1.js` 配置模块，场景按配置生成实体
- [x] 问号砖顶出蘑菇，拾取后玩家变大（碰撞盒 24→36，+1000 分）；大形态受击先缩回小形态
- [x] 火焰花与火球：玩家已大时问号砖出花，拾取进入火焰形态；按 X/J 发射火球（重力弹跳、命中敌人消灭）；受击降级链 火焰→大→小
- [x] 本地冒烟验收：引擎 20.19.0 正常初始化，世界实体（玩家 / 地形 / Goomba / 金币 / HUD）就位，移动与跳跃按键响应，控制台无异常
- [x] 10 个高难度关卡：宽沟壑 + 沟内 1 格踏石接力、之字高台、高墙管道、成群巡逻敌人，配置见 `src/data/levels.js`，设计说明见 `LEVELS.md`；支持 `?level=N` 切换，静态校验（含跳跃包络可达链）与逐关无头复测均通过
- [x] 原版复刻原型（1-1）：官方地图经解码工具链（inspect/crop/decode/ascii/extract-layout）提取并人工校正，生成 `src/data/original-levels.js`；地面 4 段、4 管道、砖/问号排、金币、Goomba、终点阶梯就位；PlayScreen 补原版浅蓝天空；静态校验全过，CDP 四机位复测无异常、无坠崖
- [x] 2-1 结构近似版：复合图经 `row-profile` 定位课程带、`crop-map` 纵向带裁剪后视觉核对生成；3 段地面、2 沟壑（含踏石）、8 管道、砖/问号台、金币、Goomba、终点阶梯就位；静态校验 12 关全过，CDP 复测无异常、无坠崖（复合图纵向网格错位，列坐标为人工估算）
- [x] 通关推进：走到关卡右端自动进入下一关，末关弹出通关横幅、回车返回选关菜单；`?level=N` 选关保留；复测脚本 `tools/verify-progression.mjs` 验证跳转与横幅正常
- [x] 生命与失败结算：初始 3 命，死亡 / 坠崖扣命，余命回出生点，命尽弹游戏结束横幅；回车返回选关菜单；HUD 显示生命数；每 100 金币奖励一条命
- [x] 玩家奔跑：`Shift` 进入奔跑（最高速/加速度高于普通走）；出生点由关卡 `playerSpawn` 配置
- [x] 敌人三态：Goomba/Koopa 统一 walk / stomped / dead；踩扁停留 18 帧后尸体向外飞出；前方脚下探针做平台边缘折返；敌人之间互穿不挡；巡逻移动改为手动步进 + 自有地形托底，避免内置 Body 速度与朝向不同步导致走出平台坠崖
- [x] 地形交互：大形态顶碎砖块（碎屑粒子 + 移除）；问号砖 `content` 支持 coin / star / 缺省按形态出花或蘑菇；`oneway` 单向平台仅从上方落下可站立
- [x] 无敌星：拾取后约 10 秒无敌，期间不受伤害、接触敌人直接消灭，到时自动失效
- [x] 反馈层：每 60 帧减 1 秒倒计时（归零扣命、重生复位）；计分 踩怪 +100 / 金币 +100 / 道具 +1000 / 星 +1000 / 通关 +2000；WebAudio 合成音效 + 短寿命粒子
- [x] 背景装饰层：关卡 `decor` 配置云/山丘/树/草丛，非碰撞远景占位；校验器检查装饰类型与边界
- [x] 工程化：URL `?debug=1` 打开碰撞盒轮廓、16px 坐标网格、玩家动作/帧/坐标/速度读数与敌人状态标签；资源预加载失败在页面上给出兜底提示；砖/地面按 16px 格平铺重复贴图；色板抽样工具 `extract-palette.mjs`
- [x] 终点结构：关卡右端生成城堡（源图砖块帧）+ 旗杆（绿杆/顶球/红旗，非碰撞）；通关判定仍由关卡右端触发；奖励房暂无干净来源，未实现
- [x] 响应式与兼容：渲染器 256×240 内部分辨率、`scale:auto` + `fit` 按比例自适应，容器居中留黑边，`image-rendering: pixelated` 保持像素感；强制 Canvas2D 渲染器（菜单 / 暂停菜单直接取原生 2D 上下文绘制文字），实体绘制仅用共享 2D API（fillRect / drawImage / setColor）；Chrome 默认 / 宽屏 / 移动三档视口 CDP 复测无异常（`tools/shot-resize.mjs`）；仅保障 Chrome 兼容，不做 Firefox / Safari 适配验证
- [x] 主题色板分类：`themes.js` 按地上/地下/水下/高空/城堡分组天空与云/山丘/草丛/树干配色（取自 palette.json）；关卡可选 `theme`，缺省地上主题，校验器放行主题白名单；水下主题实测天空/配色切换正常，默认关外观不变
- [x] 美术/盒体审计：道具/敌人源帧经 `fitRect` 等比缩放到盒内、居中底对齐，不再拉伸变形；盒体保持玩法尺寸；玩家大马力欧帧比例偏差列为遗留（对照表见 spec §4.3）
- [x] 暂停菜单：`Esc`/`P` 暂停（冻结世界、挂起 BGM），弹出全屏遮罩菜单「继续 / 重开本关 / 返回主菜单」；`↑`/`↓` 选择、`Enter` 确认，快捷键 `Esc/P` 继续、`R` 重开、`Q` 回菜单；菜单移除前恢复玩家原始按键绑定
- [x] 分数 / 金币跨关累计：分数、金币、生命在关卡推进间保留，仅开局新游戏（进入选关进入）时清零；倒计时与道具在每关开始重置
- [x] 触屏虚拟按键：`touch-controls.js` 仅在触摸 + 粗指针设备上挂载，把屏幕按钮映射为与物理键盘同套的 keyCode 事件；非触摸 / 桌面 / 无头浏览器不显示
- [x] 循环 BGM：`audio/bgm.js` WebAudio 合成原创轻快循环（方波旋律 + 三角波低音，lookahead 调度防漂移）；静音走主音量节点置 0、不清调度；首次需用户手势解锁音频上下文
- [x] 食人花敌人：`entities/piranha.js` 从管道口周期伸缩，露出超过阈值才参与碰撞伤害；可被火球/无敌星消灭；垂直手动积分；花头 SVG 兜底、茎按伸出高度绘制；1-1、2-1 各配 2 只

### 已修复的引擎兼容点（本轮启动排查）

- v20 用 `new me.Application(...)` 初始化渲染器；`me.video.init` / `me.state.BOOT` 已移除。
- 叶子实体 `draw` 必须以 `this.pos.x / this.pos.y` 为目标坐标，并将 `anchorPoint` 设为 `(0,0)`。
- 贴图后端可能返回 `ImageBitmap`（无 `complete / naturalWidth`），统一走 `frames.js` 的 `imageReady()` 判断。
- v20 `body.bounds` 为局部坐标，不能直接相互 `overlaps`；金币 / 蘑菇拾取改用世界坐标手工 AABB 判定。
- 金币 `gravityScale = 0`，悬浮不掉落；HUD 不再覆写引擎内部 `_text`，避免销毁时抛只读属性异常。

> 调试钩子：`main.js` 临时暴露 `window.__game` / `window.__me` 供验收脚本读取；正式发布前移除。

## 后续开发约定

### 实体分层

| 目录 | 职责 |
|------|------|
| `src/entities/` | 玩家、敌人、道具、可交互砖块等游戏对象 |
| `src/screens/` | 场景（关卡选择菜单 / PLAY / 结算横幅） |
| `src/worlds/` | 关卡数据、地图配置、视口滚动规则（待建） |
| `src/states/` | 玩家状态（小马力欧 / 大马力欧 / 火焰马力欧）（待建） |

### 已落地玩法

- **角色动画**：玩家 idle/run/jump 与 Goomba walk/stomped 均取 atlas 源图矩形；Koopa 行走、火球、云/树/草丛走 SVG 兜底。
- **敌人交互**：上方踩扁并回弹；侧面碰撞扣命；踩扁停留后尸体飞出；敌人之间互穿不挡。
- **道具与砖块**：问号砖出蘑菇 / 火焰花 / 无敌星 / 金币；大形态可碎砖；单向平台仅上方可站立。
- **关卡数据**：12 关布局外置到 `src/data/` 配置（原版复刻 2 + 自定义 10），支持 `?level=N` 切换。
- **音效 / HUD**：WebAudio 合成跳跃/踩怪/金币/道具/顶砖/受伤等反馈音；HUD 显示分数、金币、生命、倒计时。

### 遗留与阻塞（本地无法消除）

1. 其余原版关卡解码受 11 张 NESMaps 复合图未对齐 16px 网格所阻，需先做行列校准再提取。
2. 玩家源帧为大马力欧帧，小/大形态盒体与源帧比例偏差为主要美术遗留，需新视觉 pass 调整。
3. 城堡内奖励房（bonus room）无干净来源，暂未实现。

> 运行环境仅保障 Chrome（Chromium 内核）；Firefox / Safari 不在适配与验证范围内。

### 碰撞与物理约定

| 碰撞类型 | 用途 |
|----------|------|
| `PLAYER_OBJECT` | 玩家本体 |
| `ENEMY_OBJECT` | 敌人 / 可踩单位 |
| `WORLD_SHAPE` | 地形、砖块、管道等静态实心体 |

### 物理手感参数（当前在 `player.js` 顶部）

| 参数 | 值 | 说明 |
|------|----|------|
| `MOVE_ACCEL` | 0.10 px/帧² | 步行地面加速度 |
| `MOVE_MAX` | 1.5 px/帧 | 步行最大速度（原版走速） |
| `RUN_ACCEL` / `RUN_MAX` | 0.12 / 2.5 px/帧 | 奔跑加速度 / 最高速度（原版跑速） |
| `AIR_ACCEL` | 0.08 px/帧² | 空中水平加速度 |
| `JUMP_VELOCITY_WALK` / `_RUN` | -7.5 / -8.5 px/帧 | 步行 / 奔跑起跳初速 |
| `GRAVITY_HELD` / `GRAVITY_FALL` | 0.38 / 0.40 px/帧² | 上升保持 / 松开下落双档重力 |
| `MAX_FALL` | 4.2 px/帧 | 终端下落速度 |
| `STEP_HEIGHT` | 16 px | 单格台阶自动跨越最大抬升 |

## 素材版权说明

`mario.png` 为经典马力欧风格素材，本项目仅用于本地学习与技术复刻；正式发布前请确认素材授权，或替换为自制 / 公有领域素材。

## 常见问题

**Q：页面空白 / 模块加载失败？**
A：确认通过静态服务器访问（`npm start`），不要直接打开 `file://` 路径；检查浏览器控制台是否有 404 或 CORS 报错。

**Q：图集帧对不上角色动作？**
A：当前是自动连通域提取结果，需要在 `SPRITE_ATLAS.md` 说明的基础上逐帧校准，并补充动画序列。

**Q：如何更换本地 melonjs 版本？**
A：修改 `package.json` 中 `melonjs` 版本号后重新 `npm install`，再运行 `node tools/minify-engine.mjs` 重新生成 `libs/melonjs/index.min.js`（rolldown 打包 + treeshake + minify，不带 sourcemap）；入口引用保持 `import * as me from "melonjs"` 不变，Vite 构建不会把它打进 bundle。
