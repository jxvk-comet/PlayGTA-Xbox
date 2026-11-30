# Comet Play

*Part of the Comet family of apps.*

**Mobile launcher for official Xbox Remote Play: play GTA 6 (or any game) running on your own Xbox Series S / Series X from a Google Pixel 9a or any modern Android phone.**

Formerly "PlayGTA Xbox Edition". Inspired by the original [PlayGTA](https://github.com/germanfndez/playgtami) project, rewritten for Xbox.

> **Remote Play, not Cloud Gaming.** The main button opens **https://www.xbox.com/remoteplay**, which streams *your own console*. It does **not** open Xbox Cloud Gaming (`xbox.com/play`), which runs games on Microsoft's servers.

---

## ⚠️ Main limitation: touch controls do not reach the Xbox

The on-screen touch pad in this project **cannot control the game**.

- Xbox Remote Play runs on Microsoft's own page (`xbox.com/remoteplay`), in a separate browser page and session.
- Browsers do not let one website send input to, or draw buttons on top of, another website. Microsoft also blocks embedding its page in an iframe.
- Microsoft offers no public API to send controller input to a Remote Play session.

So the touch pad is a **local test only**: it shows what you press on this page and nothing else. Nothing is sent to the Xbox, to Microsoft or to any server.

**To actually play:** pair a Bluetooth controller (e.g. Xbox Wireless Controller) with the phone and use it directly inside Microsoft's Remote Play. Whether Microsoft's page offers its own touch controls is up to Microsoft; this project cannot add or change them.

---

## Feature status

| Feature | Status | Notes |
|--------|--------|-------|
| Open official Xbox Remote Play | ✅ Working | Opens `https://www.xbox.com/remoteplay` (same tab on mobile, new tab on desktop) |
| Video + audio from your console | ✅ Via Microsoft | Handled entirely by Microsoft's Remote Play page |
| Dark mobile UI, portrait + landscape | ✅ Working | Separate pad layout for landscape |
| Touch pad (sticks, ABXY, LB/RB, LT/RT, D-pad, View/Menu) | ⚠️ Local test only | Shows inputs on this page; **does not control the Xbox** |
| Physical controller detection (Gamepad API) | ✅ Working on this page | Shows connected controllers and their input in test mode; the controller itself talks to Remote Play directly, not through this app |
| Sensitivity / opacity / haptics settings | ✅ Working locally | Saved in `localStorage`, affect only the test pad |
| Network diagnostics | ✅ Working | Approximate RTT to xbox.com, connection type, controllers |
| Install as app (PWA) | ✅ Working | Chrome → "Add to Home screen" |
| Language | ✅ Working | English by default, Italian selectable in Settings (saved on the device) |
| Custom embedded Xbox stream | ❌ Not possible | No public protocol/API; Microsoft blocks embedding |
| GTA 6 emulation / download | ❌ Never | The game runs only on your Xbox |

---

## Quick start (Pixel 9a / Android)

### 1. On the Xbox Series S / X

- Sign in with the same Microsoft account you will use on the phone.
- Settings → Devices & connections → **Remote features** → enable remote features.
- Power mode **Sleep** (formerly Instant-on) is recommended so the console can be woken remotely.

### 2. On the phone

1. Pair an Xbox Wireless Controller via Bluetooth (Android Settings → Connected devices).
2. Open the site (see Deployment) in Chrome or Edge.
3. Tap **Open Xbox Remote Play**, sign in to your Microsoft account and choose your console.
4. Start GTA 6 and play with the controller.

**Test controls** opens the local test pad, useful to check that the phone sees your controller. It does not send anything to the console.

---

## Deployment

The `public/` folder is a fully static site: no build step, no backend, no environment variables, no secrets.

### Cloudflare Pages (from this GitHub repo — no PC needed)

1. https://dash.cloudflare.com → Workers & Pages → Create → Pages → **Connect to Git**.
2. Select `jxvk-comet/PlayGTA-Xbox`, branch `main`.
3. Build settings:
   - Framework preset: **None**
   - Build command: *(empty)*
   - Build output directory: **`public`**
4. Save and Deploy. You get a URL like `https://comet-play.pages.dev` (name the Pages project `comet-play`).
   Every push to `main` redeploys automatically.

### Other static hosts

Netlify, Vercel, GitHub Pages or any static hosting: publish the contents of `public/`.

### Optional local server (Bun)

```bash
git clone https://github.com/jxvk-comet/PlayGTA-Xbox.git
cd PlayGTA-Xbox
bun install
bun start          # http://localhost:3000  (PORT=xxxx to change)
bun run typecheck
```

The server only serves `public/` (with path-traversal protection) and exposes a `/ws` endpoint that answers `ping` with `pong`. It does **not** forward controller input anywhere.

---

## Project structure

```
PlayGTA-Xbox/
├── public/                  # static site (deploy this folder)
│   ├── index.html           # mobile-first shell
│   ├── css/app.css          # dark glass UI
│   ├── js/app.js            # launcher, settings, Gamepad API, diagnostics
│   ├── js/controls.js       # local touch test pad
│   ├── js/i18n.js           # English (default) / Italian strings
│   ├── icons/icon.svg
│   ├── manifest.webmanifest # PWA manifest
│   └── _headers             # security/cache headers (Cloudflare Pages / Netlify)
├── src/server.ts            # optional Bun static server
├── docs/architecture.md     # design notes
├── package.json
├── tsconfig.json
├── wrangler.toml
└── .env.example
```

---

## Why the original PlayGTA architecture can't be ported

The original PlayGTA drives a patched **chiaki-ng** (open PlayStation Remote Play client), converts its feed to WebRTC with MediaMTX, and forwards a binary input stream to Chiaki. That works because Chiaki is open and can be controlled from a server.

Xbox Remote Play uses a proprietary, undocumented stack tied to Microsoft accounts. Community clients (Greenlight, XStreaming, etc.) rely on reverse engineering that breaks when Microsoft changes things, and are not designed to be run as a server component. Building on them would be fragile and against Microsoft's terms, so this project only launches the official experience.

---

## Honest limitations

1. **Touch controls are a local test only** and cannot control the game (see top).
2. **Video quality and latency** are decided by Microsoft Remote Play and your network; this app cannot change them.
3. **No custom overlay on the stream**: buttons cannot be drawn over Microsoft's page.
4. **GTA 6 must run on your Xbox.** Nothing is downloaded or executed on Android.

---

## License

MIT. No game assets, no Microsoft logos, no hard-coded credentials. Microsoft sign-in happens only on Microsoft's own pages.

## Credits

- Original PlayGTA concept: [gtalab / germanfndez](https://github.com/germanfndez/playgtami).
- Xbox and Xbox Remote Play are trademarks/products of Microsoft. GTA is a trademark of Rockstar Games / Take-Two. This project is not affiliated with either.
