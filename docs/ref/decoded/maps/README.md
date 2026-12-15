# NESMaps 截图解码 JSON 说明

本目录由 `tools/decode-maps-batch.mjs` 批量生成，把 `docs/ref/nesmaps/` 下的 32 张
NESMaps 关卡复合截图转换为结构化 JSON。重跑：

```bash
npm run decode:maps
# 等价于：node tools/decode-maps-batch.mjs
```

## 产出文件

| 文件 | 内容 |
|------|------|
| `<id>.matrix.json` | 逐格分类符号矩阵（16px 网格）+ 各类计数 + 所选玩法横带信息 |
| `<id>.layout.json` | 由矩阵反推的结构化布局（地面段 / 管道 / 问号 / 金币 / 浮空砖 / 地面敌人），启发式近似 |
| `index.json` | 32 关汇总索引：来源文件、横带、网格尺寸、分类计数与布局摘要 |

`<id>` 形如 `1-1`、`2-1` … `8-4`，与 `docs/ref/maps-manifest.json` 一一对应。

## matrix.json 字段

| 字段 | 说明 |
|------|------|
| `id` / `theme` | 关卡编号与主题（overworld / underground / underwater / athletic / castle） |
| `source` | 原始截图文件名 |
| `image` | 原始图像宽高（px） |
| `band` | 自动选中的玩法横带：`index` 横带序号、`y0/y1` 纵向范围、`terrainScore` 地形像素分 |
| `tile` | 网格尺寸（16px） |
| `cols` / `rows` | 网格列数 / 行数 |
| `clean16` | 截图是否对齐 16px 网格（取自 manifest；`false` 表示对齐不干净） |
| `symbols` | 全部符号列表 |
| `counts` | 各符号格数 |
| `matrix` | 二维数组 `matrix[row][col]`，取值见下表 |

## 分类符号

| 符号 | 含义 | 预览色 |
|------|------|--------|
| `sky` | 地上天空背景 | `#6e90ff` |
| `water` | 水下背景 | `#22229e` |
| `cave` | 地下/黑色背景 | `#141414` |
| `cloud` | 白云 | `#f8f8f8` |
| `ground` | 地面砖 | `#d05010` |
| `brick` | 深色浮空砖 | `#783000` |
| `question` | 问号砖 | `#fc9838` |
| `pipe` | 绿色管道 | `#00b000` |
| `hill` | 绿色山丘/草丛 | `#80d010` |
| `coin` | 金币 | `#d2b428` |
| `castle` | 城堡/方块 | `#177784` |
| `enemy` | 敌人（Goomba/Koopa） | `#a0643c` |
| `other` | 多数票不足或无法归类 | `#808080` |

分类方式：每格 256 个像素逐像素就近匹配调色板并多数投票，多数票占比不足 30% 归 `other`。

## layout.json 字段

| 字段 | 说明 |
|------|------|
| `ground` | 地面段 `{ x, w }`（瓦片列 / 宽） |
| `pipes` | 管道 `{ x, w, h }`，立于地面段上 |
| `questions` | 问号砖 `{ x, row }`，`row` 相对地面行号（负数在地面上方） |
| `coins` | 金币 `{ x, row }` |
| `bricks` | 浮空砖 `{ x, row }` |
| `enemies` | 地面敌人 `{ x, row: 0 }` |

坐标约定与 `src/data/levels.js` 一致：`row=0` 为地面表面，负数向上。

## 已知局限（重要）

1. **复合截图未对齐 16px 网格**：manifest 中 `clean16=false` 的关卡（部分 athletic / castle）
   砖块、管道、敌人位置是估算值，布局仅供人工核对。
2. **颜色混淆**：水下绿色海草/地板易被归为 `pipe`；地面砖与敌人棕色接近，敌人可能漏检；
   城堡青块与深色砖在低分辨率下界限模糊。
3. **layout 为启发式反推**：不直接驱动游戏；可玩关卡配置以 `src/data/levels.js` 为准，
   本目录产物是还原原版布局的参考底图。
4. 截图左下角的 NESMaps 水印文字、奖励房复合块已通过横带选择尽量排除，但不保证完全剔除。
