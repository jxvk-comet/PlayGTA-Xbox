/**
 * Virtual touch controls for Comet Play.
 * Emits a standard controller state object that mirrors the Gamepad API.
 *
 * LIMITATION: this state stays inside this page. It is NOT sent to the Xbox
 * or to Microsoft's Remote Play page — a website cannot inject input into
 * another site's streaming session. The pad is a local test / demo only.
 */

/**
 * Default layout. x / y are the CENTER of each control as a fraction of the
 * touch area; `size` (sticks only) is a fraction of the shorter side.
 * Face buttons are placed around `face` with a fixed spacing.
 */
const DEFAULT_LAYOUT = {
  lt: { x: 0.12, y: 0.08 },
  lb: { x: 0.12, y: 0.21 },
  rt: { x: 0.88, y: 0.08 },
  rb: { x: 0.88, y: 0.21 },
  system: { x: 0.5, y: 0.1 },
  dpad: { x: 0.24, y: 0.45 },
  face: { x: 0.76, y: 0.45 },
  leftStick: { x: 0.26, y: 0.79, size: 0.3 },
  rightStick: { x: 0.74, y: 0.79, size: 0.3 },
  faceGap: 56,
};

/** Wide touch area (phone in landscape): classic gamepad arrangement. */
const LANDSCAPE_LAYOUT = {
  lt: { x: 0.06, y: 0.15 },
  lb: { x: 0.15, y: 0.15 },
  rt: { x: 0.94, y: 0.15 },
  rb: { x: 0.85, y: 0.15 },
  system: { x: 0.5, y: 0.15 },
  leftStick: { x: 0.12, y: 0.64, size: 0.42 },
  dpad: { x: 0.3, y: 0.6 },
  rightStick: { x: 0.68, y: 0.64, size: 0.42 },
  face: { x: 0.88, y: 0.6 },
  faceGap: 54,
};

/** Button indices matching the standard Gamepad mapping (Xbox layout). */
export const BUTTON = {
  A: 0,
  B: 1,
  X: 2,
  Y: 3,
  LB: 4,
  RB: 5,
  LT: 6,
  RT: 7,
  VIEW: 8,
  MENU: 9,
  L3: 10,
  R3: 11,
  UP: 12,
  DOWN: 13,
  LEFT: 14,
  RIGHT: 15,
};

export function createControllerState() {
  return {
    buttons: new Array(17).fill(0),
    axes: [0, 0, 0, 0], // lx, ly, rx, ry  (-1..1)
    timestamp: performance.now(),
  };
}

export class TouchControls {
  /**
   * @param {HTMLElement} root
   * @param {(state: ReturnType<typeof createControllerState>) => void} onChange
   */
  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    this.state = createControllerState();
    this.sensitivity = 1.0;
    this.opacity = 0.85;
    this.layout = DEFAULT_LAYOUT;
    this._pointers = new Map(); // pointerId → { type, startX, startY, ... }
    this._raf = 0;
    this._build();
    this._bind();
  }

  setSensitivity(v) {
    this.sensitivity = Math.max(0.3, Math.min(2.5, v));
  }

  setOpacity(v) {
    this.opacity = Math.max(0.15, Math.min(1, v));
    this.root.style.opacity = String(this.opacity);
  }

  setVisible(visible) {
    this.root.classList.toggle("hidden", !visible);
  }

  destroy() {
    this._ro?.disconnect();
    window.removeEventListener("pointermove", this._onMove);
    window.removeEventListener("pointerup", this._onUp);
    window.removeEventListener("pointercancel", this._onUp);
    this.root.innerHTML = "";
    this._pointers.clear();
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  _build() {
    this.root.innerHTML = "";
    this.root.style.opacity = String(this.opacity);

    // Sticks
    this.leftStickEl = this._makeStick("left");
    this.rightStickEl = this._makeStick("right");

    // Face buttons
    this.btnA = this._makeFace("A", "face-a", BUTTON.A);
    this.btnB = this._makeFace("B", "face-b", BUTTON.B);
    this.btnX = this._makeFace("X", "face-x", BUTTON.X);
    this.btnY = this._makeFace("Y", "face-y", BUTTON.Y);

    // Shoulders / triggers
    this.btnLB = this._makeShoulder("LB", BUTTON.LB);
    this.btnRB = this._makeShoulder("RB", BUTTON.RB);
    this.btnLT = this._makeTrigger("LT", BUTTON.LT);
    this.btnRT = this._makeTrigger("RT", BUTTON.RT);

    // D-pad
    this.dpad = this._makeDpad();

    // System
    this.btnView = this._makeSystem("View", BUTTON.VIEW);
    this.btnMenu = this._makeSystem("Menu", BUTTON.MENU);

    this._applyLayout();
  }

  _makeStick(side) {
    const el = document.createElement("div");
    el.className = "vc-stick";
    el.dataset.side = side;
    const knob = document.createElement("div");
    knob.className = "vc-stick-knob";
    el.appendChild(knob);
    this.root.appendChild(el);
    return el;
  }

  _makeFace(label, cls, index) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `vc-btn ${cls}`;
    el.textContent = label;
    el.dataset.btn = String(index);
    this.root.appendChild(el);
    return el;
  }

  _makeShoulder(label, index) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "vc-btn shoulder";
    el.textContent = label;
    el.dataset.btn = String(index);
    this.root.appendChild(el);
    return el;
  }

  _makeTrigger(label, index) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "vc-btn trigger";
    el.textContent = label;
    el.dataset.btn = String(index);
    this.root.appendChild(el);
    return el;
  }

  _makeDpad() {
    const wrap = document.createElement("div");
    wrap.className = "vc-dpad";
    const dirs = [
      ["up", BUTTON.UP, "▲"],
      ["down", BUTTON.DOWN, "▼"],
      ["left", BUTTON.LEFT, "◀"],
      ["right", BUTTON.RIGHT, "▶"],
    ];
    for (const [dir, idx, symbol] of dirs) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `vc-dpad-btn ${dir}`;
      b.textContent = symbol;
      b.dataset.btn = String(idx);
      wrap.appendChild(b);
    }
    this.root.appendChild(wrap);
    return wrap;
  }

  _makeSystem(label, index) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "vc-btn";
    el.textContent = label;
    el.dataset.btn = String(index);
    // system buttons share a container for layout convenience
    let container = this.root.querySelector(".vc-system");
    if (!container) {
      container = document.createElement("div");
      container.className = "vc-system";
      this.root.appendChild(container);
    }
    container.appendChild(el);
    return el;
  }

  _applyLayout() {
    const w = this.root.clientWidth || 360;
    const h = this.root.clientHeight || 400;
    const short = Math.min(w, h);
    this.layout = w > h * 1.4 ? LANDSCAPE_LAYOUT : DEFAULT_LAYOUT;

    // Position an element by its center. Size comes from CSS unless given.
    const center = (el, cx, cy, sizePx) => {
      if (!el) return;
      if (sizePx) {
        el.style.width = `${sizePx}px`;
        el.style.height = `${sizePx}px`;
      }
      const ew = sizePx || el.offsetWidth;
      const eh = sizePx || el.offsetHeight;
      el.style.left = `${Math.round(cx - ew / 2)}px`;
      el.style.top = `${Math.round(cy - eh / 2)}px`;
    };
    const at = (key) => [this.layout[key].x * w, this.layout[key].y * h];

    const stickSize = (key) => Math.round(Math.max(96, Math.min(150, this.layout[key].size * short)));
    center(this.leftStickEl, ...at("leftStick"), stickSize("leftStick"));
    center(this.rightStickEl, ...at("rightStick"), stickSize("rightStick"));

    center(this.btnLT, ...at("lt"));
    center(this.btnLB, ...at("lb"));
    center(this.btnRT, ...at("rt"));
    center(this.btnRB, ...at("rb"));
    center(this.dpad, ...at("dpad"));
    center(this.root.querySelector(".vc-system"), ...at("system"));

    const [fx, fy] = at("face");
    const gap = this.layout.faceGap;
    center(this.btnY, fx, fy - gap);
    center(this.btnA, fx, fy + gap);
    center(this.btnX, fx - gap, fy);
    center(this.btnB, fx + gap, fy);
  }

  _bind() {
    this._onDown = (e) => this._pointerDown(e);
    this._onMove = (e) => this._pointerMove(e);
    this._onUp = (e) => this._pointerUp(e);

    this.root.addEventListener("pointerdown", this._onDown);
    window.addEventListener("pointermove", this._onMove);
    window.addEventListener("pointerup", this._onUp);
    window.addEventListener("pointercancel", this._onUp);
    // Avoid the long-press context menu on Android while holding buttons.
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());

    // Keep layout responsive
    const ro = new ResizeObserver(() => this._applyLayout());
    ro.observe(this.root);
    this._ro = ro;
  }

  _pointerDown(e) {
    const target = e.target.closest("[data-btn], .vc-stick");
    if (!target || !this.root.contains(target)) return;
    e.preventDefault();
    e.stopPropagation();

    const id = e.pointerId;
    if (target.classList.contains("vc-stick")) {
      const side = target.dataset.side;
      const rect = target.getBoundingClientRect();
      this._pointers.set(id, {
        type: "stick",
        side,
        el: target,
        knob: target.querySelector(".vc-stick-knob"),
        knobX: 0,
        knobY: 0,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
        radius: rect.width / 2,
      });
      target.classList.add("active");
      target.setPointerCapture?.(id);
    } else if (target.dataset.btn !== undefined) {
      const index = Number(target.dataset.btn);
      this.state.buttons[index] = 1;
      target.classList.add("pressed");
      this._pointers.set(id, { type: "button", index, el: target });
      this._emit();
      if (navigator.vibrate && this.haptics !== false) {
        navigator.vibrate(12);
      }
    }
  }

  _pointerMove(e) {
    const p = this._pointers.get(e.pointerId);
    if (!p || p.type !== "stick") return;
    e.preventDefault();

    const dx = (e.clientX - p.cx) / p.radius;
    const dy = (e.clientY - p.cy) / p.radius;
    const mag = Math.hypot(dx, dy);
    const clamp = mag > 1 ? 1 / mag : 1;
    let x = dx * clamp * this.sensitivity;
    let y = dy * clamp * this.sensitivity;
    x = Math.max(-1, Math.min(1, x));
    y = Math.max(-1, Math.min(1, y));

    // Knob movement is applied once per frame in _scheduleEmit (smoother on mobile).
    p.knobX = x;
    p.knobY = y;

    if (p.side === "left") {
      this.state.axes[0] = x;
      this.state.axes[1] = y;
    } else {
      this.state.axes[2] = x;
      this.state.axes[3] = y;
    }
    this._scheduleEmit();
  }

  _pointerUp(e) {
    const p = this._pointers.get(e.pointerId);
    if (!p) return;
    this._pointers.delete(e.pointerId);

    if (p.type === "stick") {
      p.el.classList.remove("active");
      const knob = p.el.querySelector(".vc-stick-knob");
      if (knob) knob.style.transform = "translate(-50%, -50%)";
      if (p.side === "left") {
        this.state.axes[0] = 0;
        this.state.axes[1] = 0;
      } else {
        this.state.axes[2] = 0;
        this.state.axes[3] = 0;
      }
    } else if (p.type === "button") {
      this.state.buttons[p.index] = 0;
      p.el.classList.remove("pressed");
    }
    this._emit();
  }

  _scheduleEmit() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => {
      this._raf = 0;
      for (const p of this._pointers.values()) {
        if (p.type !== "stick" || !p.knob) continue;
        const travel = p.radius * 0.45;
        p.knob.style.transform = `translate3d(calc(-50% + ${p.knobX * travel}px), calc(-50% + ${p.knobY * travel}px), 0)`;
      }
      this._emit();
    });
  }

  _emit() {
    this.state.timestamp = performance.now();
    this.onChange(this.state);
  }
}
