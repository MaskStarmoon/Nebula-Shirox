const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

const TEMPLATE_URL = "https://pomf2.lain.la/f/gmhm85ky.png";
const POS = {
  bg:  { x: 0.015, y: 0.028, w: 0.970, h: 0.405 }, 
  pp:  { cx: 0.168, cy: 0.492, size: 0.212 },      
  nama: { x: 0.328, y: 0.510 },
  dev:  { x: 0.328, y: 0.550 },
  id:   { x: 0.945, y: 0.540 },
  lvBox: { x: 0.297, y: 0.640, w: 0.660 },
  lv:   { dy: 0.045 },
  bar:  { dy: 0.060, h: 0.018 },
  exp:  { dy: 0.105 },
};

async function loadSafe(url) {
  try {
    if (!url) return null;
    if (Buffer.isBuffer(url)) return await Canvas.loadImage(url);
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;
    return await Canvas.loadImage(Buffer.from(await res.arrayBuffer()));
  } catch { return null; }
}
function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}
function drawAvatarCenter(ctx, img, cx, cy, size) {
  const s = Math.max(size / img.width, size / img.height);
  const x = cx - size / 2, y = cy - size / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, x - (img.width * s - size) / 2, y - (img.height * s - size) / 2, img.width * s, img.height * s);
  ctx.restore();
}

module.exports = {
  hady: {
    nama: "status3",
    penulis: "Hady Zen",
    kuldown: 20,
    peran: 0,
    tutor: "",
    kategori: "info"
  },
  Ayanokoji: async function ({ api, event, getData }) {
    const { threadID, messageID } = event;
    const data = getData(event.senderID) || {};

    const nama = data.nama || "Elfaria User!";
    const level = data.level || 1;
    const exp = data.exp || 0;
    const yen = data.yen || 0;
    const chat = data.chat || 0;
    const pp = data.pp || "https://pomf2.lain.la/f/k88fa7ia.png";
    const bg = data.bg || "https://pomf2.lain.la/f/fa0v5idk.png";
    const id = data.id || 0;
    const ach = data.ach || "Newbie";
    let title = "";
    let warna = "";
    if (data.title) {
     title = data.title;
     warna = "rgba(255, 45, 85, 1)";
    } else { 
      warna = "rgba(255,255,255,.85)";
      title = data.race || "Human";
    }
    const maxExp = 100;
    const cmd = data.cmd || 0;
    const allach = data.allach ?? 0;
    const rein = data.rein || 0;
    const gacha = data.gacha ?? 0;

    const template = await loadSafe(TEMPLATE_URL);
    if (!template) return api.sendMessage("Template gagal ke-load.", threadID, messageID);
    const W = template.width, H = template.height;
    const X = (p) => p * W, Y = (p) => p * H, F = (p) => p * W;

    const canvas = Canvas.createCanvas(W, H);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const [background, avatar] = await Promise.all([loadSafe(bg), loadSafe(pp)]);
    ctx.drawImage(template, 0, 0, W, H);
    if (background) {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(X(POS.bg.x), Y(POS.bg.y), X(POS.bg.w), Y(POS.bg.h), F(0.015));
      ctx.clip();
      drawCover(ctx, background, X(POS.bg.x), Y(POS.bg.y), X(POS.bg.w), Y(POS.bg.h));
      ctx.restore();
    }
    if (avatar) drawAvatarCenter(ctx, avatar, X(POS.pp.cx), Y(POS.pp.cy), X(POS.pp.size));

    // NAMA / DEV / ID
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${F(0.035)}px Sans`;
    ctx.fillText(nama, X(POS.nama.x), Y(POS.nama.y));
    ctx.font = `bold ${F(0.016)}px Sans`;
    ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";
    ctx.fillStyle = warna;
    ctx.fillText(title, X(POS.dev.x), Y(POS.dev.y));
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(255,255,255,.75)";
    ctx.font = `bold ${F(0.025)}px Sans`;
    ctx.fillText(`#${id}`, X(POS.id.x), Y(POS.id.y));
    ctx.textAlign = "start";

    // PILL KIRI 
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.font = `bold ${F(0.016)}px Sans`;
    ctx.fillText(ach, X(0.165), Y(0.740));
    ctx.fillStyle = "#fff";
    ctx.fillStyle = "rgba(255,255,255,.95)";
    ctx.fillText("Trust Factor", X(0.165), Y(0.818));
    ctx.textAlign = "start";

    // LV / BAR EXP / EXP 
    const lx = X(POS.lvBox.x), ly = Y(POS.lvBox.y), lw = X(POS.lvBox.w);
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${F(0.019)}px Sans`;
    ctx.fillText(`Level ${level}`, lx + F(0.030), ly + Y(POS.lv.dy));
    const barX = lx + F(0.026), barY = ly + Y(POS.bar.dy), barW = lw - F(0.030), barH = Y(POS.bar.h);
    ctx.fillStyle = "rgba(0,0,0,.25)";
    ctx.beginPath(); ctx.roundRect(barX, barY, barW, barH, barH / 2); ctx.fill();
    const persen = Math.max(0, Math.min(exp / maxExp, 1));
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.roundRect(barX, barY, Math.max(barW * persen, barH), barH, barH / 2); ctx.fill();
    ctx.font = `bold ${F(0.013)}px Sans`;
    ctx.fillText(`${exp} Experience Points`, lx + F(0.029), ly + Y(POS.exp.dy));
    
    // 3 BOX TENGAH 
    const midTop = Y(0.795), midH = Y(0.09);
    const mid = (xP, wP, text, color) => {
      ctx.fillStyle = color;
      ctx.font = `bold ${F(0.017)}px Sans`;
      ctx.textAlign = "center";
      ctx.fillText(text, X(xP + wP / 2 + 0.02), midTop + midH / 2 + F(0.006));
      ctx.textAlign = "start";
    };
    mid(0.297, 0.187, `¥ ${yen.toLocaleString("id-ID")}`, "#ffb066");
    mid(0.52, 0.187, `${chat.toLocaleString("id-ID")}`, "#6cb8ff");
    mid(0.703, 0.253, `${cmd.toLocaleString("id-ID")}`, "#4ade80");

    // 4 BOX BAWAH 
    const botTop = Y(0.92), botH = Y(0.05);
    const bot = (xP, wP, text) => {
      ctx.fillStyle = "#fff";
      ctx.font = `bold ${F(0.013)}px Sans`;
      ctx.textAlign = "center";
      ctx.fillText(String(text), X(xP + wP / 2 + 0.02), botTop + botH / 2 + F(0.003));
      ctx.textAlign = "start";
    };
    bot(0.298, 0.159, allach);
    bot(0.472, 0.156, `${rein}x`);
    bot(0.63, 0.162, `${gacha}x`);
    bot(0.813, 0.125, `0x`);

    const buffer = canvas.toBuffer("image/png");
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    const tmpPath = path.join(CACHE_DIR, `status_${event.senderID}_${Date.now()}.png`);
    fs.writeFileSync(tmpPath, buffer);
    try { await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID); }
    finally { setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000); }
  }
};
