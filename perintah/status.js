const Canvas = require("canvas");
const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
fs.mkdirSync(CACHE_DIR, { recursive: true });

// Background KOSONG (tanpa teks, kotak, avatar, bendera), rasio 1600x1151.
const TEMPLATE_PATH = path.join(ASSETS_DIR, "status4.jpg");
const W = 1600, H = 1151;
const EMAS = "#ffd900";

async function loadSafe(url) {
  try {
    if (!url) return null;
    if (Buffer.isBuffer(url)) return await Canvas.loadImage(url);
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return null;
    return await Canvas.loadImage(Buffer.from(await res.arrayBuffer()));
  } catch { return null; }
}

function ambilWarna(img) {
  const fallback = { r: 80, g: 140, b: 255 };
  if (!img) return fallback;
  try {
    const c = Canvas.createCanvas(60, 60);
    const x = c.getContext("2d");
    x.drawImage(img, 0, 0, 60, 60);
    const data = x.getImageData(0, 0, 60, 60).data;
    const bucket = {};
    for (let i = 0; i < data.length; i += 16) {
      const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
      if (a < 200) continue;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const terang = (r + g + b) / 3;
      const jenuh = max - min;
      if (terang < 35 || terang > 235 || jenuh < 35) continue;
      const key = `${Math.round(r / 32)}-${Math.round(g / 32)}-${Math.round(b / 32)}`;
      if (!bucket[key]) bucket[key] = { r: 0, g: 0, b: 0, n: 0, skor: 0 };
      bucket[key].r += r;
      bucket[key].g += g;
      bucket[key].b += b;
      bucket[key].n++;
      bucket[key].skor += jenuh;
    }
    let terbaik = null;
    for (const k in bucket) {
      if (!terbaik || bucket[k].skor > terbaik.skor) terbaik = bucket[k];
    }
    if (!terbaik) return fallback;
    let r = Math.round(terbaik.r / terbaik.n);
    let g = Math.round(terbaik.g / terbaik.n);
    let b = Math.round(terbaik.b / terbaik.n);
    const max = Math.max(r, g, b, 1);
    const boost = 255 / max;
    r = Math.min(255, Math.round(r * boost));
    g = Math.min(255, Math.round(g * boost));
    b = Math.min(255, Math.round(b * boost));
    return { r, g, b };
  } catch { return fallback; }
}

const rgba = (c, a) => `rgba(${c.r},${c.g},${c.b},${a})`;
const campurPutih = (c, p) => ({
  r: Math.round(c.r + (255 - c.r) * p),
  g: Math.round(c.g + (255 - c.g) * p),
  b: Math.round(c.b + (255 - c.b) * p)
});

function drawCover(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}

function drawBlurCover(ctx, img, W, H) {
  const kecil = Canvas.createCanvas(80, Math.max(1, Math.round(80 * H / W)));
  const kx = kecil.getContext("2d");
  drawCover(kx, img, 0, 0, kecil.width, kecil.height);
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(kecil, -20, -20, W + 40, H + 40);
  ctx.restore();
}

function drawAvatarCenter(ctx, img, cx, cy, size, warna) {
  const s = Math.max(size / img.width, size / img.height);
  const x = cx - size / 2, y = cy - size / 2;
  ctx.save();
  ctx.shadowColor = rgba(warna, 0.95);
  ctx.shadowBlur = 35;
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 + 6, 0, Math.PI * 2);
  ctx.lineWidth = 6;
  ctx.strokeStyle = rgba(warna, 1);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2 + 14, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = rgba(campurPutih(warna, 0.5), 0.65);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(img, x - (img.width * s - size) / 2, y - (img.height * s - size) / 2, img.width * s, img.height * s);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = rgba(campurPutih(warna, 0.6), 0.35);
  ctx.stroke();
  ctx.restore();
}

function glassBox(ctx, x, y, w, h, r, border, glow, glowColor) {
  ctx.save();
  if (glow) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = glow;
  }
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, "rgba(25,35,70,0.95)");
  g.addColorStop(0.5, "rgba(10,16,38,0.95)");
  g.addColorStop(1, "rgba(5,8,22,0.98)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = border;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 3, y + 3, w - 6, h * 0.42, [r, r, 0, 0]);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();
  ctx.restore();
}

function neonText(ctx, text, x, y, font, color, glowColor, align) {
  ctx.save();
  ctx.textAlign = align || "start";
  ctx.textBaseline = "alphabetic";
  ctx.font = font;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 18;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.shadowBlur = 0;
  ctx.fillText(text, x, y);
  ctx.restore();
}

function textTengah(ctx, text, cx, cy, font, color, glowColor) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = font;
  ctx.fillStyle = color;
  if (glowColor) {
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 10;
  }
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

function teksPas(ctx, text, cx, cy, ukuran, maxW, gaya, warna, glow, outline) {
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let s = ukuran;
  do { ctx.font = `${gaya} ${s}px Sans`; s--; }
  while (ctx.measureText(text).width > maxW && s > 12);
  if (outline) {
    ctx.lineJoin = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = outline;
    ctx.strokeText(text, cx, cy);
  }
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 14; }
  ctx.fillStyle = warna;
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

// false = hanya avatar dan bendera, tanpa tulisan apa pun
const TAMPIL_TEKS = true;
const AVATAR = { cx: 822, cy: 290, size: 306 };

async function buatKartu(d) {
  const [template, avatar, bendera] = await Promise.all([
    loadSafe(fs.readFileSync(TEMPLATE_PATH)),
    loadSafe(d.pp),
    loadSafe(`https://flagcdn.com/w80/${d.flag}.png`)
  ]);
  if (!template) throw new Error("Template gagal dimuat: " + TEMPLATE_PATH);
  const canvas = Canvas.createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.drawImage(template, 0, 0, W, H);

  if (avatar) {
    const { cx, cy, size } = AVATAR;
    const s = Math.max(size / avatar.width, size / avatar.height);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, size / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(avatar, cx - avatar.width * s / 2, cy - avatar.height * s / 2, avatar.width * s, avatar.height * s);
    ctx.restore();
  }
  if (bendera) ctx.drawImage(bendera, 1420, 90, 78, 46);
  if (!TAMPIL_TEKS) return canvas.toBuffer("image/png");

  const biru = "#2a9dff";
  teksPas(ctx, d.nama, 808, 520, 62, 560, "italic 900", "#fff", biru, "#04122e");
  teksPas(ctx, `/ ${d.title.toUpperCase()}`, 808, 573, 26, 700, "900", "#ff2d55", "#000");
  teksPas(ctx, `# ${d.id}`, 1400, 540, 68, 200, "italic 900", "#fff", biru, "#04122e");

  // ikon sudah ada di template, teks ditaruh di sebelah kanannya
  if (d.warnaAch) {
    ctx.save();
    ctx.strokeStyle = ctx.shadowColor = d.warnaAch;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(288, 603, 308, 87, 20);
    ctx.stroke();
    ctx.restore();
  }
  // >>> DIUBAH 1: nama achievement + bintang, rata tengah sebagai satu baris
  ctx.save();
  const teksBintang = d.bintangAch ? ` ${d.bintangAch}` : "";
  let ukuran = 31, lebarNama, lebarBintang;
  do {
    ukuran--;
    ctx.font = `bold ${ukuran}px Sans`;
    lebarNama = ctx.measureText(d.ach).width;
    lebarBintang = ctx.measureText(teksBintang).width;
  } while (lebarNama + lebarBintang > 220 && ukuran > 14); // 220 = lebar maksimal
  const xAwal = 455 - (lebarNama + lebarBintang) / 2;      // 470 = posisi tengah
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.fillText(d.ach, xAwal, 647);                         // 647 = tinggi teks
  ctx.fillStyle = d.warnaAch || "#ffd700";
  ctx.fillText(teksBintang, xAwal + lebarNama, 647);
  ctx.restore();
  // <<< AKHIR DIUBAH 1
  teksPas(ctx, "Trust Factor", 818, 647, 30, 220, "bold", "#fff");
  teksPas(ctx, "L O V E R S", 1165, 628, 16, 220, "bold", "#ff8cbe");
  teksPas(ctx, d.lovers, 1165, 662, 30, 230, "900", "#fff");

  // Level
  ctx.save();
  ctx.fillStyle = "#fff";
  ctx.font = "900 31px Sans";
  ctx.fillText(`Level ${d.level}`, 330, 768);
  ctx.font = "bold 21px Sans";
  ctx.fillText(`${d.exp} Experience Points`, 330, 862);
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.beginPath();
  ctx.roundRect(330, 798, 945, 20, 10);
  ctx.fill();
  const persen = Math.max(0, Math.min(d.exp / 100, 1));
  if (persen > 0) {
    ctx.fillStyle = biru;
    ctx.shadowColor = biru;
    ctx.shadowBlur = 18;
    ctx.beginPath();
    ctx.roundRect(330, 798, Math.max(945 * persen, 20), 20, 10);
    ctx.fill();
  }
  ctx.restore();

  teksPas(ctx, d.yen.toLocaleString("id-ID"), 481, 970, 32, 220, "900", "#fff");
  teksPas(ctx, d.chat.toLocaleString("id-ID"), 830, 970, 32, 220, "900", "#fff");
  teksPas(ctx, d.cmd.toLocaleString("id-ID"), 1182, 970, 32, 220, "900", "#fff");

  const bawah = [
    [443, d.allach], [707, `${d.rein}x`], [972, `${d.gacha}x`], [1237, "0x"],
  ];
  for (const [x, nilai] of bawah) teksPas(ctx, String(nilai), x, 1064, 22, 145, "bold", "#fff");

  return canvas.toBuffer("image/png");
}

module.exports = {
  hady: {
    nama: "status",
    penulis: "Carel",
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
    const id = data.id || 0;
    const ach = require("./ach.js").terpasang(event.senderID) || data.ach || "Newbie";
    const title = data.title || require("./evo.js").hasil(event.senderID, data.race) || data.race || "Human";
    const cmd = data.cmd || 0;
    const allach = require("./ach.js").jumlah(event.senderID);
    const rein = data.rein || 0;
    const gacha = data.gacha ?? 0;
    const flag = (data.flag || "id").toLowerCase();
    const loversId = data.lovers || null;
    const loversData = loversId ? getData(loversId) : null;
    const loversNama = loversData?.nama || (loversId ? String(loversId).split("@")[0] : "Single");

    const buffer = await buatKartu({
      nama, level, exp, yen, chat, pp, id, ach, title, cmd, allach, rein, gacha, flag,
      lovers: loversNama,
      warnaAch: require("./ach.js").warnaTerpasang(event.senderID),
      bintangAch: require("./ach.js").bintangTerpasang?.(event.senderID) // >>> DIUBAH 2 (juga koma di baris atasnya)
    });
    const tmpPath = path.join(CACHE_DIR, `status4_${event.senderID}_${Date.now()}.png`);
    fs.writeFileSync(tmpPath, buffer);
    try { await api.sendMessage({ image: { url: tmpPath } }, threadID, messageID); }
    finally { setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000); }
  }
};
