# Architecture notes — Comet Play

## Design decision

The original PlayGTA architecture (Chiaki → MediaMTX → WHEP + binary UDP input) works for PlayStation because Chiaki is a mature, open Remote Play client that can be patched and driven from a server process.

No equivalent open, stable, server-friendly client exists for Xbox Series S/X Remote Play. Microsoft's protocol is proprietary, authentication is tied to their identity platform, and the web client cannot be embedded in another site.

So the architecture is deliberately simple:

```
┌─────────────────────────┐   tap "Open Xbox Remote Play"
│  Pixel 9a (Chrome)      │ ─────────────────────────────► https://www.xbox.com/remoteplay
│  Comet Play (PWA)       │                                (Microsoft page: video, audio,
│  • launcher             │                                 input) ◄──► your Xbox Series S/X
│  • local test pad       │
│  • Gamepad API check    │   Bluetooth controller ───────► used directly by Microsoft's page
│  • diagnostics          │
└─────────────────────────┘
```

1. **Static PWA** (`public/`), optionally served by the Bun server in `src/server.ts`.
2. **Official Microsoft Xbox Remote Play** (`https://www.xbox.com/remoteplay`) delivers video, audio and input. This is Remote Play of the user's own console, **not** Xbox Cloud Gaming (`xbox.com/play`).
3. **Touch pad + Gamepad API** run only inside this page, as a local test.

## Input limitation

The touch pad produces a Gamepad-API-shaped state (`window.__cometPlayLastInput`, `window.CometPlay.getState()`), but that state never leaves the page:

- Microsoft's Remote Play page is a different origin; browsers don't allow one site to inject input into another.
- Microsoft's page cannot be embedded in an iframe.
- There is no public API for sending input to a Remote Play session.

The `/ws` endpoint in `src/server.ts` only answers `ping` with `pong`; `input` frames are ignored.

A future bridge (e.g. a Windows PC running Remote Play plus a ViGEmBus virtual controller fed over WebSocket) would be a different product running on a PC, not on the phone, and does not exist in this repository.
