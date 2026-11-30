/**
 * Lightweight static + WebSocket server for Comet Play.
 * Serves the PWA and provides a simple signaling channel for future
 * local-bridge / virtual-controller experiments.
 */
import { serve } from "bun";
import { join, normalize, sep } from "path";
import { existsSync, statSync } from "fs";

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = join(import.meta.dir, "..", "public");

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
};

function contentType(path: string): string {
  const ext = path.slice(path.lastIndexOf("."));
  return MIME[ext] || "application/octet-stream";
}

const server = serve({
  port: PORT,
  async fetch(req, server) {
    const url = new URL(req.url);

    // WebSocket upgrade for future bridge / diagnostics
    if (url.pathname === "/ws") {
      const upgraded = server.upgrade(req);
      if (upgraded) return undefined;
      return new Response("WebSocket upgrade failed", { status: 400 });
    }

    // Static files
    let path: string;
    try {
      path = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    } catch {
      return new Response("Bad Request", { status: 400 });
    }
    // Security: block path traversal (also after decoding)
    const filePath = normalize(join(PUBLIC, path));
    if (path.includes("\0") || (filePath !== PUBLIC && !filePath.startsWith(PUBLIC + sep))) {
      return new Response("Forbidden", { status: 403 });
    }

    if (existsSync(filePath) && statSync(filePath).isFile()) {
      const file = Bun.file(filePath);
      return new Response(file, {
        headers: {
          "Content-Type": contentType(filePath),
          "Cache-Control": path.startsWith("/js/") || path.startsWith("/css/")
            ? "public, max-age=3600"
            : "no-cache",
        },
      });
    }

    // SPA fallback
    const index = Bun.file(join(PUBLIC, "index.html"));
    return new Response(index, {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  },
  websocket: {
    open(ws) {
      ws.send(JSON.stringify({ type: "hello", version: "1.0.0", role: "xbox-companion" }));
    },
    message(ws, message) {
      // Echo diagnostics / bridge messages for future use
      try {
        const data = typeof message === "string" ? JSON.parse(message) : null;
        if (data?.type === "ping") {
          ws.send(JSON.stringify({ type: "pong", t: Date.now() }));
        }
        // "input" frames are intentionally ignored: there is no bridge that can
        // deliver them to an Xbox. See README → "Honest limitations".
      } catch {
        // ignore malformed
      }
    },
    close() {},
  },
});

console.log(`Comet Play running at http://localhost:${server.port}`);
console.log(`Open on your Pixel 9a (same network or via Cloudflare Tunnel / ngrok)`);
