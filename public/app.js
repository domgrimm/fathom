const TWOPI = Math.PI * 2;
const canvas = document.getElementById("sea");
const ctx = canvas.getContext("2d");

let W = 0, H = 0;
const DPR = Math.min(2, window.devicePixelRatio || 1);
function resize() {
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener("resize", resize);
resize();

const tally = document.getElementById("tally");
const status = document.getElementById("status");

const wsProto = location.protocol === "https:" ? "wss" : "ws";
let ws = null;
let myId = null;

let presences = new Map();
let ripples = [];
let count = 0;

let baseServer = performance.now();
let baseLocal = performance.now();
const clock = () => baseServer + (performance.now() - baseLocal);

function connect() {
  ws = new WebSocket(wsProto + "://" + location.host + "/ws");
  ws.onopen = () => { status.style.display = "none"; };
  ws.onclose = () => {
    status.style.display = "block";
    setTimeout(connect, 2000);
  };
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.you) { myId = msg.you; return; }
    baseServer = msg.t;
    baseLocal = performance.now();
    count = msg.count;
    presences.clear();
    for (const p of msg.presences) presences.set(p[0], { id: p[0], x: p[1], y: p[2], hue: p[3] });
    ripples = msg.ripples.map((r) => ({ x: r[0], y: r[1], t: r[2] }));
    tally.textContent = count === 1 ? "one of us" : count + " of us";
  };
}
connect();

let lastMove = 0, lastClick = 0;
window.addEventListener("pointermove", (e) => {
  const now = performance.now();
  if (now - lastMove > 33 && ws && ws.readyState === 1) {
    lastMove = now;
    ws.send(JSON.stringify({ m: [e.clientX / W, e.clientY / H] }));
  }
});
window.addEventListener("pointerdown", (e) => {
  const now = performance.now();
  if (now - lastClick < 250) return;
  lastClick = now;
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ r: [e.clientX / W, e.clientY / H] }));
});

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const stars = [];
{
  const r = mulberry32(42);
  for (let i = 0; i < 46; i++) {
    stars.push({ x: r(), y: r() * 0.5, s: 0.5 + r() * 1.1, p: r() * TWOPI, v: 0.5 + r() * 1.5 });
  }
}

function surfaceAt(x, levelY, amp, phase) {
  return levelY + Math.sin(x / W * TWOPI * 2.2 + phase) * amp;
}

function frame() {
  const t = clock();
  const tide = Math.min(1, count / 9);
  const levelY = H * 0.62 - tide * H * 0.26;
  const amp = 8 + tide * 16;
  const phase = t * 0.00022;

  ctx.fillStyle = "#03050c";
  ctx.fillRect(0, 0, W, H);

  for (const st of stars) {
    const sy = st.y * (levelY - amp - 8);
    if (sy < 0) continue;
    const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 0.001 * st.v + st.p));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillStyle = "#9fb8d4";
    ctx.fillRect(st.x * W, sy, st.s, st.s);
  }
  ctx.globalAlpha = 1;

  const grad = ctx.createLinearGradient(0, levelY - amp - 2, 0, H);
  grad.addColorStop(0, "rgba(16,40,66,0.9)");
  grad.addColorStop(1, "#040a14");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) ctx.lineTo(x, surfaceAt(x, levelY, amp, phase));
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(150,200,235,0.35)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = 0; x <= W; x += 4) {
    const y = surfaceAt(x, levelY, amp, phase);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  for (let i = 0; i < 26; i++) {
    const px = (i * 0.37 + t * 0.00002 * (1 + i % 3)) % 1;
    const py = (i * 0.613 + t * 0.000012 * (i % 2)) % 1;
    const y = levelY + 30 + py * (H - levelY - 30);
    ctx.globalAlpha = 0.05 + 0.07 * Math.abs(Math.sin(t * 0.0005 + i * 1.7));
    ctx.fillStyle = "#3d5f7a";
    ctx.fillRect(px * W, y, 1.6, 1.6);
  }
  ctx.globalAlpha = 1;

  for (const r of ripples) {
    const age = (t - r.t) / 1000;
    if (age > 1.4) continue;
    const y = surfaceAt(r.x * W, levelY, amp, phase);
    ctx.strokeStyle = "rgba(190,225,255," + (0.5 * (1 - age / 1.4)).toFixed(3) + ")";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(r.x * W, y, 6 + age * 60, 0, TWOPI);
    ctx.stroke();
  }

  for (const p of presences.values()) {
    const x = p.x * W;
    const bob = Math.sin(t * 0.0025 + parseInt(p.id, 36) % 7) * 2.5;
    const y = surfaceAt(x, levelY, amp, phase) + bob;
    const me = p.id === myId;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, me ? 26 : 18);
    glow.addColorStop(0, "hsla(" + p.hue + ",95%," + (me ? 75 : 65) + "%,.85)");
    glow.addColorStop(0.35, "hsla(" + p.hue + ",95%,60%,.22)");
    glow.addColorStop(1, "hsla(" + p.hue + ",95%,60%,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(x - 26, y - 26, 52, 52);
    ctx.fillStyle = me ? "#fff" : "hsla(" + p.hue + ",95%,72%,1)";
    ctx.beginPath();
    ctx.arc(x, y, me ? 2.6 : 1.8, 0, TWOPI);
    ctx.fill();
    if (me) {
      ctx.strokeStyle = "rgba(255,255,255,.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(x, y, 6, 0, TWOPI);
      ctx.stroke();
    }
  }

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
