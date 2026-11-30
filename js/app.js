/**
 * Comet Play — main application logic.
 * Mobile-first companion for official Xbox Remote Play.
 */

import { TouchControls, createControllerState, BUTTON } from "./controls.js";

// ---------- State ----------
const state = {
  view: "home", // home | controller
  physicalGamepads: [],
  lastInput: createControllerState(),
  touch: null,
  padHiddenByUser: false,
  settings: {
    sensitivity: 1.0,
    opacity: 0.85,
    showWithGamepad: false,
    haptics: true,
  },
};

// ---------- DOM helpers ----------
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

function setView(name) {
  state.view = name;
  $$(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
  if (name === "controller") {
    ensureTouchControls();
    updatePadVisibility();
    probeLatency();
  }
}

function setNetStatus(text, dataState = "ready") {
  const el = $("#net-status");
  if (el) {
    el.textContent = text;
    el.dataset.state = dataState;
  }
}

// ---------- Settings persistence ----------
function loadSettings() {
  try {
    const raw = localStorage.getItem("comet-play-settings");
    if (raw) Object.assign(state.settings, JSON.parse(raw));
  } catch {}
  applySettingsToUI();
}

function saveSettings() {
  try {
    localStorage.setItem("comet-play-settings", JSON.stringify(state.settings));
  } catch {}
}

function applySettingsToUI() {
  const s = state.settings;
  const sens = $("#sens-stick");
  const opac = $("#opacity-controls");
  const show = $("#show-with-gamepad");
  const hap = $("#haptics");
  if (sens) sens.value = s.sensitivity;
  if (opac) opac.value = s.opacity;
  if (show) show.checked = s.showWithGamepad;
  if (hap) hap.checked = s.haptics;
  if (state.touch) {
    state.touch.setSensitivity(s.sensitivity);
    state.touch.setOpacity(s.opacity);
  }
}

// ---------- Touch controls ----------
function ensureTouchControls() {
  const root = $("#touch-root");
  if (!root || state.touch) return;

  state.touch = new TouchControls(root, (ctrlState) => {
    state.lastInput = ctrlState;
    // Merge with physical gamepad if present (physical wins on conflict)
    const merged = mergeInput(ctrlState, getPhysicalState());
    onControllerState(merged);
  });
  state.touch.setSensitivity(state.settings.sensitivity);
  state.touch.setOpacity(state.settings.opacity);
  state.touch.haptics = state.settings.haptics;
}

function getPhysicalState() {
  const pads = navigator.getGamepads?.() || [];
  const active = [...pads].filter(Boolean);
  state.physicalGamepads = active;

  const out = createControllerState();
  if (active.length === 0) return out;

  // Prefer the first standard Xbox-like pad
  const gp = active[0];
  for (let i = 0; i < Math.min(gp.buttons.length, out.buttons.length); i++) {
    out.buttons[i] = gp.buttons[i]?.value ?? 0;
  }
  if (gp.axes.length >= 4) {
    out.axes[0] = gp.axes[0] || 0;
    out.axes[1] = gp.axes[1] || 0;
    out.axes[2] = gp.axes[2] || 0;
    out.axes[3] = gp.axes[3] || 0;
  }
  out.timestamp = gp.timestamp || performance.now();
  return out;
}

function mergeInput(touch, physical) {
  // If a physical pad is connected and user prefers it, use physical primarily.
  if (physical.buttons.some((v) => v > 0.1) || physical.axes.some((v) => Math.abs(v) > 0.08)) {
    return physical;
  }
  return touch;
}

function updatePadVisibility() {
  const count = state.physicalGamepads.length;
  const el = $("#gamepad-count");
  if (el) el.textContent = count === 0 ? "Touch only" : `${count} controller${count > 1 ? "s" : ""}`;

  const autoHide = !state.settings.showWithGamepad && count > 0;
  const visible = !state.padHiddenByUser && !autoHide;
  state.touch?.setVisible(visible);

  const btn = $("#btn-hide-controls");
  if (btn) btn.textContent = state.padHiddenByUser ? "Show pad" : "Hide pad";
}

const BUTTON_NAMES = Object.fromEntries(Object.entries(BUTTON).map(([k, v]) => [v, k]));

function describeInput(ctrl) {
  const parts = [];
  ctrl.buttons.forEach((v, i) => {
    if (v > 0.1 && BUTTON_NAMES[i]) parts.push(BUTTON_NAMES[i]);
  });
  const [lx, ly, rx, ry] = ctrl.axes;
  if (Math.hypot(lx, ly) > 0.08) parts.push(`LS ${lx.toFixed(2)},${ly.toFixed(2)}`);
  if (Math.hypot(rx, ry) > 0.08) parts.push(`RS ${rx.toFixed(2)},${ry.toFixed(2)}`);
  return parts.length ? parts.join(" · ") : "No input";
}

function onControllerState(ctrl) {
  updatePadVisibility();

  const readout = $("#input-readout");
  if (readout) readout.textContent = describeInput(ctrl);

  // The state is only kept locally. Nothing is sent to the Xbox or to Microsoft's
  // Remote Play page: a browser page cannot inject input into another site's session.
  window.__cometPlayLastInput = ctrl;
}

// Poll physical gamepads (required because the Gamepad API does not fire continuous events)
let physicalWasActive = false;
function pollGamepads() {
  if (state.view === "controller") {
    const phys = getPhysicalState();
    const active = phys.buttons.some((v) => v > 0) || phys.axes.some((v) => Math.abs(v) > 0.05);
    if (active || physicalWasActive) {
      onControllerState(mergeInput(state.lastInput, phys));
    }
    physicalWasActive = active;
  }
  requestAnimationFrame(pollGamepads);
}

async function measureXboxRtt() {
  const t0 = performance.now();
  await fetch("https://www.xbox.com/favicon.ico", { mode: "no-cors", cache: "no-store" });
  return Math.round(performance.now() - t0);
}

async function probeLatency() {
  const el = $("#latency");
  if (!el) return;
  el.textContent = "RTT …";
  try {
    el.textContent = `RTT ~${await measureXboxRtt()} ms`;
  } catch {
    el.textContent = "RTT n/a";
  }
}

// ---------- Official Remote Play launch ----------
// Xbox Remote Play (your own console), NOT Xbox Cloud Gaming (xbox.com/play).
export const REMOTE_PLAY_URL = "https://www.xbox.com/remoteplay";

function launchOfficialRemotePlay() {
  // The companion cannot embed the stream or forward its virtual touch controls
  // into Microsoft's separate session.
  const url = REMOTE_PLAY_URL;
  setNetStatus("Opening Xbox…", "ready");

  // Prefer same-tab navigation on mobile so the user stays in a fullscreen-capable context.
  // Users can also open in a new tab if they want to keep the controller overlay.
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.href = url;
  } else {
    window.open(url, "_blank", "noopener,noreferrer");
  }
}

// ---------- Diagnostics ----------
async function runDiagnostics() {
  const out = $("#diag-output");
  if (!out) return;
  out.textContent = "Running…";

  const lines = [];
  lines.push(`UA: ${navigator.userAgent.slice(0, 80)}…`);
  lines.push(`Online: ${navigator.onLine}`);
  lines.push(`Connection: ${navigator.connection?.effectiveType || "unknown"}`);
  if (navigator.connection?.downlink) {
    lines.push(`Downlink: ~${navigator.connection.downlink} Mbps`);
  }
  lines.push(`Hardware concurrency: ${navigator.hardwareConcurrency || "?"}`);
  lines.push(`Device memory: ${navigator.deviceMemory || "?"} GB`);

  // Simple latency probe to a well-known Microsoft endpoint
  try {
    lines.push(`Xbox.com RTT (approx): ${await measureXboxRtt()} ms`);
  } catch (e) {
    lines.push(`Xbox.com probe failed: ${e.message}`);
  }

  const pads = navigator.getGamepads?.() || [];
  const active = [...pads].filter(Boolean);
  lines.push(`Gamepads detected: ${active.length}`);
  active.forEach((g, i) => {
    lines.push(`  [${i}] ${g.id} (axes ${g.axes.length}, buttons ${g.buttons.length})`);
  });

  out.textContent = lines.join("\n");
  setNetStatus(navigator.onLine ? "Ready" : "Offline", navigator.onLine ? "ready" : "error");
}

// ---------- Event wiring ----------
function wire() {
  $("#btn-launch-official")?.addEventListener("click", launchOfficialRemotePlay);
  $("#btn-controller-mode")?.addEventListener("click", () => {
    setView("controller");
    setNetStatus("Test mode", "ready");
  });
  $("#btn-back-home")?.addEventListener("click", () => {
    setView("home");
    setNetStatus("Ready", "ready");
  });

  $("#btn-settings")?.addEventListener("click", () => {
    $("#settings")?.classList.add("open");
    $("#settings")?.setAttribute("aria-hidden", "false");
  });
  $("#btn-close-settings")?.addEventListener("click", () => {
    $("#settings")?.classList.remove("open");
    $("#settings")?.setAttribute("aria-hidden", "true");
  });

  $("#btn-hide-controls")?.addEventListener("click", () => {
    state.padHiddenByUser = !state.padHiddenByUser;
    updatePadVisibility();
  });

  $("#sens-stick")?.addEventListener("input", (e) => {
    state.settings.sensitivity = Number(e.target.value);
    state.touch?.setSensitivity(state.settings.sensitivity);
    saveSettings();
  });
  $("#opacity-controls")?.addEventListener("input", (e) => {
    state.settings.opacity = Number(e.target.value);
    state.touch?.setOpacity(state.settings.opacity);
    saveSettings();
  });
  $("#show-with-gamepad")?.addEventListener("change", (e) => {
    state.settings.showWithGamepad = e.target.checked;
    updatePadVisibility();
    saveSettings();
  });
  $("#haptics")?.addEventListener("change", (e) => {
    state.settings.haptics = e.target.checked;
    if (state.touch) state.touch.haptics = e.target.checked;
    saveSettings();
  });

  $("#btn-run-diagnostics")?.addEventListener("click", runDiagnostics);

  window.addEventListener("gamepadconnected", (e) => {
    setNetStatus(`Controller: ${e.gamepad.id.slice(0, 28)}…`, "connected");
    getPhysicalState();
    updatePadVisibility();
  });
  window.addEventListener("gamepaddisconnected", () => {
    setNetStatus("Controller disconnected", "ready");
    getPhysicalState();
    updatePadVisibility();
  });

  window.addEventListener("online", () => setNetStatus("Online", "ready"));
  window.addEventListener("offline", () => setNetStatus("Offline", "error"));
}

// ---------- Boot ----------
loadSettings();
wire();
setNetStatus("Ready", "ready");
pollGamepads();

// Expose a tiny debug surface
window.CometPlay = {
  getState: () => state.lastInput,
  getPhysical: getPhysicalState,
  BUTTON,
};
