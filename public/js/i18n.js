/**
 * Tiny i18n layer. English is the default language; Italian is optional
 * (Settings → Language). The choice is saved in localStorage.
 */

const STRINGS = {
  en: {
    "meta.description":
      "Comet Play — launcher for official Xbox Remote Play on Android. Play GTA 6 and any Xbox game from your Series S/X with a Bluetooth controller.",
    "home.eyebrow": "Xbox Remote Play · Series S / X",
    "home.title": "Your Xbox,<br />in your pocket.",
    "home.lede": "Opens Microsoft’s official Xbox Remote Play, which streams your own Series S / Series X console to this phone.",
    "home.launch": "Open Xbox Remote Play",
    "home.test": "Test controls",
    "home.notice":
      "<strong>Touch controls do not reach the Xbox.</strong> Video, audio and input are handled entirely by Microsoft’s Remote Play page. This website cannot overlay buttons on that stream or send input to it. To play, pair a Bluetooth controller with the phone and use it directly in Remote Play.",
    "card.video.title": "Video &amp; audio",
    "card.video.body": "Delivered by Microsoft Remote Play at xbox.com/remoteplay — not Xbox Cloud Gaming.",
    "card.controls.title": "Controls",
    "card.controls.body": "A Bluetooth Xbox Wireless Controller paired to the phone. The on-screen pad here is a local test only.",
    "card.console.title": "Your console",
    "card.console.body": "Xbox Series S / Series X, powered on (or in sleep mode) with remote features enabled.",
    "tips.title": "Quick start",
    "tips.1": "Sign in on the Xbox with the same Microsoft account you will use on the phone.",
    "tips.2": "On the console: Settings → Devices &amp; connections → Remote features → enable remote features.",
    "tips.3": "Pair an Xbox Wireless Controller with the phone via Bluetooth.",
    "tips.4": "Tap <strong>Open Xbox Remote Play</strong>, sign in and choose your console.",
    "footer": "Comet Play · part of the Comet family · not affiliated with Microsoft or Rockstar Games",
    "test.title": "Controller test",
    "test.sub": "Local test only: inputs below are shown on this page and are not sent to the Xbox or to Remote Play.",
    "test.noInput": "No input",
    "test.touchOnly": "Touch only",
    "test.controllers": "{n} controller(s)",
    "test.hide": "Hide pad",
    "test.show": "Show pad",
    "test.home": "Home",
    "settings.title": "Settings",
    "settings.language": "Language",
    "settings.sensitivity": "Joystick sensitivity (test pad)",
    "settings.opacity": "Button opacity (test pad)",
    "settings.showWithPad": "Show test pad when a physical controller is connected",
    "settings.haptics": "Haptic feedback (if supported)",
    "settings.diag": "Network diagnostics",
    "settings.runTest": "Run test",
    "settings.about":
      "Does not emulate GTA 6. Streams only through Microsoft’s official Xbox Remote Play (xbox.com/remoteplay). Part of the Comet family. Not affiliated with Microsoft or Rockstar Games.",
    "status.ready": "Ready",
    "status.opening": "Opening Xbox…",
    "status.test": "Test mode",
    "status.online": "Online",
    "status.offline": "Offline",
    "status.controller": "Controller connected",
    "status.disconnected": "Controller disconnected",
    "diag.running": "Running…",
  },
  it: {
    "meta.description":
      "Comet Play — launcher per Xbox Remote Play ufficiale su Android. Gioca a GTA 6 e a qualsiasi gioco della tua Series S/X con un controller Bluetooth.",
    "home.eyebrow": "Xbox Remote Play · Series S / X",
    "home.title": "La tua Xbox,<br />in tasca.",
    "home.lede": "Apre Xbox Remote Play ufficiale di Microsoft, che trasmette la tua Series S / Series X su questo telefono.",
    "home.launch": "Apri Xbox Remote Play",
    "home.test": "Prova i controlli",
    "home.notice":
      "<strong>I controlli touch non arrivano all’Xbox.</strong> Video, audio e comandi sono gestiti interamente dalla pagina Remote Play di Microsoft. Questo sito non può sovrapporre tasti allo stream né inviargli comandi. Per giocare collega un controller Bluetooth al telefono e usalo direttamente in Remote Play.",
    "card.video.title": "Video e audio",
    "card.video.body": "Forniti da Microsoft Remote Play su xbox.com/remoteplay — non Xbox Cloud Gaming.",
    "card.controls.title": "Controlli",
    "card.controls.body": "Un controller wireless Xbox collegato via Bluetooth. Il pad a schermo qui è solo una prova locale.",
    "card.console.title": "La tua console",
    "card.console.body": "Xbox Series S / Series X accesa (o in sospensione) con le funzionalità remote attive.",
    "tips.title": "Per iniziare",
    "tips.1": "Accedi sull’Xbox con lo stesso account Microsoft che userai sul telefono.",
    "tips.2": "Sulla console: Impostazioni → Dispositivi e connessioni → Funzionalità remote → attivale.",
    "tips.3": "Collega un controller wireless Xbox al telefono via Bluetooth.",
    "tips.4": "Tocca <strong>Apri Xbox Remote Play</strong>, accedi e scegli la console.",
    "footer": "Comet Play · parte della famiglia Comet · non affiliato a Microsoft o Rockstar Games",
    "test.title": "Prova controller",
    "test.sub": "Solo prova locale: i comandi qui sotto vengono mostrati in questa pagina e non vengono inviati all’Xbox né a Remote Play.",
    "test.noInput": "Nessun comando",
    "test.touchOnly": "Solo touch",
    "test.controllers": "{n} controller",
    "test.hide": "Nascondi pad",
    "test.show": "Mostra pad",
    "test.home": "Home",
    "settings.title": "Impostazioni",
    "settings.language": "Lingua",
    "settings.sensitivity": "Sensibilità joystick (pad di prova)",
    "settings.opacity": "Opacità tasti (pad di prova)",
    "settings.showWithPad": "Mostra il pad di prova con un controller fisico collegato",
    "settings.haptics": "Vibrazione (se supportata)",
    "settings.diag": "Diagnostica di rete",
    "settings.runTest": "Avvia test",
    "settings.about":
      "Non emula GTA 6. Trasmette solo tramite Xbox Remote Play ufficiale di Microsoft (xbox.com/remoteplay). Parte della famiglia Comet. Non affiliato a Microsoft o Rockstar Games.",
    "status.ready": "Pronto",
    "status.opening": "Apro Xbox…",
    "status.test": "Modalità prova",
    "status.online": "Online",
    "status.offline": "Offline",
    "status.controller": "Controller collegato",
    "status.disconnected": "Controller scollegato",
    "diag.running": "In corso…",
  },
};

const KEY = "comet-play-lang";
export const LANGUAGES = { en: "English", it: "Italiano" };

let lang = "en";
try {
  const saved = localStorage.getItem(KEY);
  if (saved && STRINGS[saved]) lang = saved;
} catch {}

export function getLang() {
  return lang;
}

/** Translate a key. Missing keys fall back to English, then to the key itself. */
export function t(key, vars) {
  let s = STRINGS[lang][key] ?? STRINGS.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

/** Apply translations to every [data-i18n] element (innerHTML; strings are static). */
export function applyTranslations(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    el.innerHTML = t(el.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-content]").forEach((el) => {
    el.setAttribute("content", t(el.dataset.i18nContent));
  });
  root.querySelectorAll("[data-i18n-label]").forEach((el) => {
    el.setAttribute("aria-label", t(el.dataset.i18nLabel));
  });
}

export function setLang(next) {
  if (!STRINGS[next]) return;
  lang = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {}
  applyTranslations();
}
