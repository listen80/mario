# 雪碧图说明（mario.png / mario-atlas.json）

## 1. 素材规格

| 项目 | 值 |
|------|----|
| 原图文件 | `assets/sprites/mario.png` |
| 图集文件 | `assets/sprites/mario-atlas.json` |
| 原图尺寸 | 1188 × 1711 px |
| 像素格式 | RGBA8888 |
| 背景 | 纯白 / 全透明（提取时作为空白区域剔除） |
| 切片方式 | 自动连通域包围盒（非固定网格） |
| 图集帧数 | 955 帧 |

## 2. JSON 结构

图集采用 TexturePacker / melonjs 兼容格式，顶层为 `meta`、`frames`、`groups`：

```json
{
  "meta": {
    "app": "mario-remake/tools/extract-sprites.mjs",
    "image": "mario.png",
    "format": "RGBA8888",
    "size": { "w": 1188, "h": 1711 },
    "scale": "1"
  },
  "frames": {
    "player_000": {
      "frame": { "x": 0, "y": 0, "w": 16, "h": 24 },
      "rotated": false,
      "trimmed": false,
      "spriteSourceSize": { "x": 0, "y": 0, "w": 16, "h": 24 },
      "sourceSize": { "w": 16, "h": 24 },
      "pixels": 128
    }
  },
  "groups": {
    "player": ["player_000"],
    "enemy": [],
    "item": [],
    "tile": [],
    "scenery": []
  }
}
```

### 字段含义

| 字段 | 说明 |
|------|------|
| `frame.x / y` | 精灵帧在原图中的左上角坐标 |
| `frame.w / h` | 精灵帧包围盒宽高 |
| `rotated` | 是否旋转（当前均为 `false`） |
| `trimmed` | 是否裁剪透明边（当前均为 `false`） |
| `spriteSourceSize` | 原图在未裁剪状态下的偏移与尺寸 |
| `sourceSize` | 精灵原始尺寸 |
| `pixels` | 该帧实际非背景像素数（用于排查噪点/碎片） |
| `groups` | 按粗略类别归组的帧名索引 |

## 3. 分类约定

| 分组 | 典型内容 | 判定依据 |
|------|----------|----------|
| `player` | 马力欧 / 路易吉各形态帧 | 图下半部、高度 ≥ 20px 的人形 |
| `enemy` | 栗宝宝、慢慢龟、食人花、板栗仔等 | 小尺寸敌方单位 |
| `item` | 蘑菇、火焰花、无敌星、金币 | 图上半部小件道具 |
| `tile` | 砖块、问号砖、硬砖、地板条 | 图上半部中等尺寸方块 |
| `scenery` | 城堡、山丘、树木、水管、云层、栅栏等 | 大面积场景元素 |

## 4. 在 melonjs 中引用

### 4.1 资源注册（`src/main.js`）

```js
const ASSETS = [
  { name: "mario-sprites", type: "image", src: "assets/sprites/mario.png" },
  { name: "mario-atlas", type: "json", src: "assets/sprites/mario-atlas.json" },
];
```

### 4.2 按帧名创建精灵

```js
import * as me from "melonjs";

const sprite = new me.Sprite(x, y, {
  image: "mario-sprites",
  frame: atlas.getFrame("player_000"), // 或直接使用帧索引
});
```

### 4.3 动画序列（后续补帧）

自动提取只生成静态包围盒，**角色动画帧序列需要在开发阶段人工校准**。建议在 atlas 中补充具名动画组，例如：

```json
"animations": {
  "player-idle": ["player_000"],
  "player-run": ["player_001", "player_002", "player_003"],
  "player-jump": ["player_004"]
}
```

### 4.4 已人工标定的源图矩形（当前实现）

当前实体未走 atlas 帧名，而是直接在 `src/data/frames.js` 记录 `mario.png` 的源矩形，绘制时用
`renderer.drawImage(img, x, y, w, h, dx, dy, dw, dh)` 取区贴图。已核对完整的帧：

| 实体 | 动作 | 帧矩形（x, y, w, h） |
|------|------|----------------------|
| 玩家 | idle | 70, 983, 36, 64 |
| 玩家 | run | 165,983,28,62；206,983,32,62；255,983,32,62 |
| 玩家 | jump | 309, 983, 31, 56 |
| Goomba | walk | 129,1314,32,32；170,1314,32,32 |
| Goomba | stomped | 211, 1336, 19, 16 |
| 地形 | brick | 119, 33, 34, 33 |
| 地形 | ground | 119, 33, 34, 33（暂复用砖底纹） |
| 地形 | question | 201, 93, 32, 32（备选橙 240,93 / 深红 278,93） |
| 地形 | pipe | 728, 570, 36, 65（管口备选 622,502,65,38） |
| 道具 | mushroom | 328,33,32,32 / 365,33,32,32 |
| 道具 | flower | 373, 103, 34, 45 |
| 道具 | coin | 105,116,20,27 / 136,116,20,27 / 171,116,20,27 |
| 道具 | star | 待标定（星体内半透明，投影易丢帧） |

校准工具：`tools/calibration.mjs crop|bands` 放大 / 投影切框；`tools/_contact.mjs` 生成联系表核对是否裁切。

## 5. 重新生成图集

```bash
# 在项目根目录执行
npm run build:sprites
# 等价于：node tools/extract-sprites.mjs
```

脚本会重新解码 `mario.png`、扫描连通域，并覆盖输出 `mario-atlas.json`。

## 6. 已知限制与后续校准

1. **非固定网格**：原图素材大小不一，自动连通域可能把相邻像素粘连，或把一个大元素拆成多帧；上线前需逐类核对。
2. **动画序列部分绑定**：玩家 idle/run/jump 与 Goomba walk/stomped 已在 `frames.js` 标定；其余帧（地形、道具、其他敌人）仍只有类别序号，不含动作语义。
3. **未做九宫格切片**：砖块、水管、城堡等可平铺元素暂未切分为可重复贴图块。
4. **调色板未导出**：当前图集只记录像素坐标，未单独导出 NES 风格色板；如需配色还原，后续应从原图抽样提取主色表。
5. **背景色判定**：纯白（RGB ≥ 248）与全透明视为背景；若后续素材带浅灰底，需要调整 `tools/extract-sprites.mjs` 中的阈值。
