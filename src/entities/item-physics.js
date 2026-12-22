/**
 * 道具（蘑菇 / 火焰花 / 无敌星）简化物理辅助。
 *
 * 道具 body 为 NO_OBJECT，不参与引擎碰撞响应，这里沿用 Goomba 的手动步进思路：
 * 重力落地托住、贴地行走、遇墙折返、坠崖移除；拾取仍由玩家 AABB 扫描完成。
 */
import * as me from "melonjs";
import { gameState } from "../data/game-state.js";

/** 遍历场景中所有实心地形实体。 */
function terrains() {
  return me.game.world.children.filter(
    (o) => o.body?.collisionType === me.collision.types.WORLD_SHAPE
  );
}

/**
 * 从场景与道具注册表移除（坠崖 / 出界调用）。
 * 与 collect() 的注销口径一致，避免已移除道具残留在 gameState.items。
 * @param {me.Renderable} item 道具实体
 */
export function removeItem(item) {
  const idx = gameState.items.indexOf(item);
  if (idx >= 0) gameState.items.splice(idx, 1);
  if (me.game.world.hasChild(item)) me.game.world.removeChild(item);
}

/**
 * 脚下是否有实心地形。
 * @param {me.Vector2d} pos 实体世界坐标
 * @param {number} w 实体盒宽
 * @param {number} h 实体盒高
 * @returns {me.Renderable|null} 脚下地形实体，无则 null
 */
export function groundUnder(pos, w, h) {
  const bottom = pos.y + h;
  for (const o of terrains()) {
    const overlapX = pos.x < o.pos.x + o.width && pos.x + w > o.pos.x;
    const overlapY = bottom >= o.pos.y && pos.y < o.pos.y + o.height;
    if (overlapX && overlapY) return o;
  }
  return null;
}

/**
 * 前进方向侧边是否有实心墙（同高范围探测）。
 * @param {me.Vector2d} pos 实体世界坐标
 * @param {number} w 实体盒宽
 * @param {number} h 实体盒高
 * @param {number} dir 1 右 / -1 左
 * @returns {boolean} 前方有墙返回 true
 */
export function wallAhead(pos, w, h, dir) {
  const px = dir === 1 ? pos.x + w + 1 : pos.x - 1;
  for (const o of terrains()) {
    const overlapX = px < o.pos.x + o.width && px > o.pos.x;
    const overlapY = pos.y + 2 < o.pos.y + o.height && pos.y + h > o.pos.y + 2;
    if (overlapX && overlapY) return true;
  }
  return false;
}
