/**
 * Comet Play — main application logic.
 * Mobile-first launcher for official Xbox Remote Play.
 */

import { TouchControls, createControllerState, BUTTON } from "./controls.js";
import { t, getLang, setLang, applyTranslations } from "./i18n.js";

// Xbox Remote Play (your own console), NOT Xbox Cloud Gaming (xbox.com/play).
export const REMOTE_PLAY_URL = "https://www.xbox.com/remoteplay";

// ---------- State ----------
const state = {
  view: "home", // home | controller
  physicalGamepads: [],
  lastInput: createControllerState(),
  touch: null,
  padHiddenByUser: false,
  status: { key: "status.ready", tone: "ready", extra: "" },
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

/** Write text only when it changed (avoids needless layout work every frame). */
function setText(el, text) {
  if (el && el.textContent !== text) el.textContent = text;
}

function setView(name) {
  state.view = name;
  $$(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${name}`));
  if (name === "controller") {
    ensureTouchControls();
    updatePadVisibility();
    probeLatency();
  }
}

function setStatus(key, tone = "ready", extra = "") {
  state.status = { key, tone, extra };
  renderStatus();
}

function renderStatus() {
  const el = $("#net-status");
  if (!el) return;
  const { key, tone, extra } = state.status;
  setText(el, extra ? `${t(key)} · ${extra}` : t(key));
  el.dataset.state = tone;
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

// ---------- Language ----------
function renderLangSwitch() {
  $$("#lang-switch [data-lang]").forEach((b) => {
    const on = b.dataset.lang === getLang();
    b.classList.toggle("on", on);
    b.setAttribute("aria-checked", String(on));
  });
}

function onLanguageChanged() {
  // Static [data-i18n] text is replaced; re-render the dynamic parts on top.
  renderLangSwitch();
  renderStatus();
  updatePadVisibility();
  lastReadout = "";
  const readout = $("#input-readout");
  if (readout) setText(readout, describeInput(state.lastInput));
  probeLatency();
}

// ---------- Touch controls ----------
function ensureTouchControls() {
  const root = $("#touch-root");
  if (!root || state.touch) return;

  state.touch = new TouchControls(root, (ctrlState) => {
    state.lastInput = ctrlState;
    // Merge with physical gamepad if present (physical wins on conflict)
    onControllerState(mergeInput(ctrlState, getPhysicalState()));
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
  if (physical.buttons.some((v) => v > 0.1) || physical.axes.some((v) => Math.abs(v) > 0.08)) {
    return physical;
  }
  return touch;
}

let lastPadVisible = null;
function updatePadVisibility() {
  const count = state.physicalGamepads.length;
  setText($("#gamepad-count"), count === 0 ? t("test.touchOnly") : t("test.controllers", { n: count }));

  const autoHide = !state.settings.showWithGamepad && count > 0;
  const visible = !state.padHiddenByUser && !autoHide;
  if (state.touch && visible !== lastPadVisible) {
    state.touch.setVisible(visible);
    lastPadVisible = visible;
  }
  setText($("#btn-hide-controls"), state.padHiddenByUser ? t("test.show") : t("test.hide"));
}

const BUTTON_NAMES = Object.fromEntries(Object.entries(BUTTON).map(([k, v]) => [v, k]));

function describeInput(ctrl) {
  const parts = [];
  ctrl.buttons.forEach((v, i) => {
    if (v > 0.1 && BUTTON_NAMES[i]) parts.push(BUTTON_NAMES[i]);
  });
  const [lx, ly, rx, ry] = ctrl.axes;
  if (Math.hypot(lx, ly) > 0.08) parts.push(`LS ${lx.toFixed(1)},${ly.toFixed(1)}`);
  if (Math.hypot(rx, ry) > 0.08) parts.push(`RS ${rx.toFixed(1)},${ry.toFixed(1)}`);
  return parts.length ? parts.join(" · ") : t("test.noInput");
}

let lastReadout = "";
function onControllerState(ctrl) {
  updatePadVisibility();

  const text = describeInput(ctrl);
  if (text !== lastReadout) {
    lastReadout = text;
    setText($("#input-readout"), text);
  }

  // The state is only kept locally. Nothing is sent to the Xbox or to Microsoft's
  // Remote Play page: a browser page cannot inject input into another site's session.
  window.__cometPlayLastInput = ctrl;
}

// Poll physical gamepads only while the test view is open
// (the Gamepad API has no continuous events).
let pollRaf = 0;
let physicalWasActive = false;
function pollGamepads() {
  pollRaf = 0;
  if (state.view !== "controller" || document.hidden) return;
  const phys = getPhysicalState();
  const active = phys.buttons.some((v) => v > 0) || phys.axes.some((v) => Math.abs(v) > 0.05);
  if (active || physicalWasActive) onControllerState(mergeInput(state.lastInput, phys));
  physicalWasActive = active;
  pollRaf = requestAnimationFrame(pollGamepads);
}
function startPolling() {
  if (!pollRaf) pollRaf = requestAnimationFrame(pollGamepads);
}

async function measureXboxRtt() {
  const t0 = performance.now();
  await fetch("https://www.xbox.com/favicon.ico", { mode: "no-cors", cache: "no-store" });
  return Math.round(performance.now() - t0);
}

async function probeLatency() {
  const el = $("#latency");
  if (!el || state.view !== "controller") return;
  setText(el, "RTT …");
  try {
    setText(el, `RTT ~${await measureXboxRtt()} ms`);
  } catch {
    setText(el, "RTT n/a");
  }
}

// ---------- Official Remote Play launch ----------
function launchOfficialRemotePlay() {
  // The companion cannot embed the stream or forward its virtual touch controls
  // into Microsoft's separate session.
  setStatus("status.opening");
  const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (isMobile) {
    window.location.href = REMOTE_PLAY_URL;
  } else {
    window.open(REMOTE_PLAY_URL, "_blank", "noopener,noreferrer");
  }
}

// ---------- Diagnostics ----------
async function runDiagnostics() {
  const out = $("#diag-output");
  if (!out) return;
  out.textContent = t("diag.running");

  const lines = [];
  lines.push(`UA: ${navigator.userAgent.slice(0, 80)}…`);
  lines.push(`Online: ${navigator.onLine}`);
  lines.push(`Connection: ${navigator.connection?.effectiveType || "unknown"}`);
  if (navigator.connection?.downlink) lines.push(`Downlink: ~${navigator.connection.downlink} Mbps`);
  lines.push(`CPU threads: ${navigator.hardwareConcurrency || "?"}`);
  lines.push(`Device memory: ${navigator.deviceMemory || "?"} GB`);

  try {
    lines.push(`Xbox.com RTT (approx): ${await measureXboxRtt()} ms`);
  } catch (e) {
    lines.push(`Xbox.com probe failed: ${e.message}`);
  }

  const active = [...(navigator.getGamepads?.() || [])].filter(Boolean);
  lines.push(`Gamepads detected: ${active.length}`);
  active.forEach((g, i) => lines.push(`  [${i}] ${g.id} (axes ${g.axes.length}, buttons ${g.buttons.length})`));

  out.textContent = lines.join("\n");
  setStatus(navigator.onLine ? "status.ready" : "status.offline", navigator.onLine ? "ready" : "error");
}

// ---------- Event wiring ----------
function openSettings(open) {
  const d = $("#settings");
  d?.classList.toggle("open", open);
  d?.setAttribute("aria-hidden", String(!open));
}

function wire() {
  $("#btn-launch-official")?.addEventListener("click", launchOfficialRemotePlay);
  $("#btn-controller-mode")?.addEventListener("click", () => {
    setView("controller");
    setStatus("status.test");
    startPolling();
  });
  $("#btn-back-home")?.addEventListener("click", () => {
    setView("home");
    setStatus("status.ready");
  });

  $("#btn-settings")?.addEventListener("click", () => openSettings(true));
  $("#btn-close-settings")?.addEventListener("click", () => openSettings(false));

  $$("#lang-switch [data-lang]").forEach((b) =>
    b.addEventListener("click", () => {
      setLang(b.dataset.lang);
      onLanguageChanged();
    })
  );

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

  window.addEventListener("gamepadconnected", () => {
    setStatus("status.controller", "connected");
    getPhysicalState();
    updatePadVisibility();
  });
  window.addEventListener("gamepaddisconnected", () => {
    setStatus("status.disconnected", "ready");
    getPhysicalState();
    updatePadVisibility();
  });

  window.addEventListener("online", () => setStatus("status.online", "ready"));
  window.addEventListener("offline", () => setStatus("status.offline", "error"));
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.view === "controller") startPolling();
  });
}

// ---------- Boot ----------
applyTranslations();
renderLangSwitch();
loadSettings();
wire();
setStatus("status.ready");

// Expose a tiny debug surface
window.CometPlay = {
  getState: () => state.lastInput,
  getPhysical: getPhysicalState,
  BUTTON,
};
