/**
 * 触屏虚拟按键：仅在触摸设备上挂载，把屏幕按钮映射为 melonjs 识别的键盘事件。
 *
 * melonjs 输入层按 `event.keyCode` 维护按键状态，因此这里 dispatch 的
 * KeyboardEvent 同时带上 keyCode / which / code / key，与物理键盘走同一套绑定。
 *
 * 布局：左下方向键（← →），右下跳跃 / 奔跑 / 开火。
 * 由 PlayScreen 在进入玩法场景时创建、离开时销毁。
 */

/** 动作 → 键盘键码（与 player.js 绑定一致）。 */
const KEYMAP = {
  left: { keyCode: 37, code: "ArrowLeft", key: "ArrowLeft" },
  right: { keyCode: 39, code: "ArrowRight", key: "ArrowRight" },
  jump: { keyCode: 32, code: "Space", key: " " },
  run: { keyCode: 16, code: "ShiftLeft", key: "Shift" },
  fire: { keyCode: 88, code: "KeyX", key: "x" },
};

/** 是否为触摸 / 粗指针设备。三个条件同时满足，避免桌面 / 无头浏览器误判。 */
export function isTouchDevice() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const coarse = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
  return "ontouchstart" in window && navigator.maxTouchPoints > 0 && coarse;
}

function dispatchKey(action, type) {
  const k = KEYMAP[action];
  if (!k) return;
  window.dispatchEvent(
    new KeyboardEvent(type, {
      keyCode: k.keyCode,
      which: k.keyCode,
      code: k.code,
      key: k.key,
      bubbles: true,
      cancelable: true,
    })
  );
}

const BUTTONS = [
  { action: "left", label: "←", area: "left", size: 52, x: 16 },
  { action: "right", label: "→", area: "left", size: 52, x: 76 },
  { action: "fire", label: "🔥", area: "right", size: 46, x: 150 },
  { action: "run", label: "跑", area: "right", size: 46, x: 100 },
  { action: "jump", label: "跳", area: "right", size: 60, x: 16 },
];

class TouchControls {
  constructor() {
    this.root = null;
    this.buttons = [];
    if (!isTouchDevice()) return;

    this.root = document.createElement("div");
    this.root.className = "touch-controls";
    Object.assign(this.root.style, {
      position: "fixed",
      inset: "0",
      pointerEvents: "none",
      zIndex: "20",
      touchAction: "none",
      userSelect: "none",
      WebkitUserSelect: "none",
    });

    for (const btn of BUTTONS) {
      const el = document.createElement("button");
      el.type = "button";
      el.textContent = btn.label;
      Object.assign(el.style, {
        position: "fixed",
        bottom: "20px",
        left: btn.area === "left" ? `${btn.x}px` : "auto",
        right: btn.area === "right" ? `${btn.x}px` : "auto",
        width: `${btn.size}px`,
        height: `${btn.size}px`,
        pointerEvents: "auto",
        touchAction: "none",
        border: "2px solid rgba(255,255,255,0.55)",
        borderRadius: "14px",
        background: "rgba(20, 32, 44, 0.45)",
        color: "#fff",
        fontSize: btn.action === "jump" ? "18px" : "16px",
        fontWeight: "bold",
        fontFamily: "system-ui, sans-serif",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      });

      const down = (e) => {
        e.preventDefault();
        dispatchKey(btn.action, "keydown");
      };
      const up = (e) => {
        e.preventDefault();
        dispatchKey(btn.action, "keyup");
      };
      el.addEventListener("touchstart", down, { passive: false });
      el.addEventListener("touchend", up, { passive: false });
      el.addEventListener("touchcancel", up, { passive: false });
      el.addEventListener("mousedown", down);
      el.addEventListener("mouseup", up);
      el.addEventListener("mouseleave", up);

      this.root.appendChild(el);
      this.buttons.push(el);
    }

    document.body.appendChild(this.root);
  }

  /** 移除全部按钮与监听（场景切换时调用）。 */
  destroy() {
    if (this.root && this.root.parentNode) {
      this.root.parentNode.removeChild(this.root);
    }
    this.root = null;
    this.buttons = [];
  }
}

export default TouchControls;
