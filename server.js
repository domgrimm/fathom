const http = require("http");
const fs = require("fs");
const path = require("path");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, "public");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const server = http.createServer((req, res) => {
  let url;
  try {
    url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  if (url === "/") url = "/index.html";
  const file = path.join(PUBLIC, url);
  if (!file.startsWith(PUBLIC)) {
    res.writeHead(403);
    res.end();
    return;
  }
  const read = (p) => {
    fs.readFile(p, (err, buf) => {
      if (err) {
        res.writeHead(404);
        res.end("not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
      res.end(buf);
    });
  };
  if (path.extname(file)) {
    read(file);
  } else {
    fs.access(file + ".html", (ok) => {
      if (ok === null) read(file + ".html");
      else read(file);
    });
  }
});

const wss = new WebSocketServer({ server, path: "/ws" });

const clients = new Map();
const ripples = [];

const id = () => Math.random().toString(36).slice(2, 8);
const hue = () => Math.floor(Math.random() * 360);

wss.on("connection", (ws) => {
  const c = { id: id(), hue: hue(), x: 0.5, y: 0.5, alive: true };
  clients.set(ws, c);
  ws.on("pong", () => { c.alive = true; });
  ws.send(JSON.stringify({ you: c.id, hue: c.hue }));
  ws.on("message", (data) => {
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }
    if (Array.isArray(msg.m)) { c.x = msg.m[0]; c.y = msg.m[1]; }
    if (Array.isArray(msg.r)) {
      ripples.push({ x: msg.r[0], y: msg.r[1], t: Date.now(), id: c.id });
    }
  });
  ws.on("close", () => { clients.delete(ws); });
  ws.on("error", () => {});
});

setInterval(() => {
  for (const [ws, c] of clients) {
    if (!c.alive) { ws.terminate(); clients.delete(ws); continue; }
    c.alive = false;
    ws.ping();
  }
}, 20000);

setInterval(() => {
  if (clients.size === 0) return;
  const now = Date.now();
  const presences = [];
  for (const c of clients.values()) presences.push([c.id, c.x, c.y, c.hue]);
  const live = ripples.filter((r) => now - r.t < 1500);
  ripples.length = 0;
  ripples.push(...live);
  const out = JSON.stringify({
    t: now,
    presences,
    ripples: live.map((r) => [r.x, r.y, r.t]),
    count: presences.length,
  });
  for (const ws of clients.keys()) {
    if (ws.readyState === 1) ws.send(out);
  }
}, 33);

server.listen(PORT, () => console.log("fathom listening on " + PORT));
