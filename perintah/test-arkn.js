const path = require("node:path");
const fs = require("node:fs");
const axios = require("axios");
const https = require("node:https");
const http = require("node:http");
const { createCanvas, loadImage, registerFont } = require("canvas");

if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map();

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const ASSETS_DIR = path.join(BASE_DIR, "assets");
const CACHE_DIR = path.join(ASSETS_DIR, "cache");
const DATA_PATH = path.join(BASE_DIR, "arkn2.json");
fs.mkdirSync(ASSETS_DIR, { recursive: true });
fs.mkdirSync(CACHE_DIR, { recursive: true });

try {
  const fontPath = path.join(ASSETS_DIR, "Nunito-ExtraBold.ttf");
  if (fs.existsSync(fontPath)) registerFont(fontPath, { family: "Nunito" });
} catch {}
try {
  const fredokaPath = path.join(ASSETS_DIR, "Fredoka-Bold.ttf");
  if (fs.existsSync(fredokaPath)) registerFont(fredokaPath, { family: "Fredoka" });
} catch {}

try {
  const lexendPath = path.join(ASSETS_DIR, "Lexend-Bold.ttf");
  if (fs.existsSync(lexendPath)) registerFont(lexendPath, { family: "Lexend" });
} catch {}

const CONFIG = { hargaPull: 15 };
const KARTU_URL = "https://raw.githubusercontent.com/MaskStarmoon/BOT-DATA-GACHA/refs/heads/main/gacha/arkn-all-data.json";
let KARTU = [];

// >>> NAMA KARTU 1: nama dibaca dari daftar-kartu-arkn.txt  (format: ID | Nama)
function bacaDaftarNama() {
  const hasil = {};
  try {
    const isi = fs.readFileSync(path.join(process.cwd(), "daftar-kartu-arkn.txt"), "utf8");
    for (const baris of isi.split(/\r?\n/)) {
      const cocok = baris.match(/^\s*([^|\s]+)\s*\|\s*(.+?)\s*$/);
      if (cocok) hasil[cocok[1]] = cocok[2];
    }
  } catch (e) {
    if (e.code !== "ENOENT") console.log("daftar-kartu-arkn.txt tidak terbaca: " + e.message); // file opsional
  }
  return hasil;
}
const NAMA_BARU = bacaDaftarNama();
// <<< AKHIR NAMA KARTU 1

// ID seperti "00E1" kembar di banyak operator, jadi disusun ulang: nomor operator 3 digit + E1/E2
function perbaikiId(arr) {
  const kunci = (c) => (String(c.card).match(/char_\d+_[a-z0-9]+/i) || [c.nama])[0];
  const nomorS = {};
  for (const c of arr) {
    const m = String(c.id).match(/^(\d+)S\d+$/);
    if (m) nomorS[kunci(c)] = Number(m[1]);
  }
  let n = 0, lama = null;
  const dipakai = new Set();
  return arr.map((c, i) => {
    const k = kunci(c);
    if (k !== lama) { n = nomorS[k] ?? n + 1; lama = k; }
    let id = String(c.id ?? i + 1);
    const e = id.match(/E\d+$/);
    if (e) id = String(n).padStart(3, "0") + e[0];
    let unik = id, x = 2;
    while (dipakai.has(unik)) unik = `${id}-${x++}`;
    dipakai.add(unik);
    return { ...c, id: unik };
  });
}

function normalizeCard(c, i) {
  const b = Math.min(6, Math.max(1, parseInt(c.b, 10) || 1));
  return {
    nama: NAMA_BARU[String(c.id ?? i + 1)] || c.nama || "???", // >>> NAMA KARTU 2: untuk kartu baru
    id: String(c.id ?? i + 1),
    card: c.card,
    profil: c.profil || c.card,
    b,
    harga: Number(c.harga) || 0,
    dropRate: Number(c.dropRate) || 0,
  };
}

async function loadKARTU() {
  try {
    const res = await axios.get(KARTU_URL, { timeout: 10000 });
    const data = res.data;
    const arr = Array.isArray(data) ? data : (data.cards || data.data || []);
    if (arr.length) {
      KARTU = perbaikiId(arr).map(normalizeCard).filter(c => c.card);
      const countTier = {};
      for (const c of KARTU) countTier[c.b] = (countTier[c.b] || 0) + 1;
      for (const c of KARTU) c._w = c.dropRate / countTier[c.b];
    }
    return KARTU;
  } catch (e) {
    return KARTU;
  }
}

function tierColor(b) {
  if (b >= 6) return "#A855F7";
  if (b === 5) return "#FF3B30";
  if (b === 4) return "#FFC93C";
  if (b === 3) return "#2AA5E0";
  return "#C0C0C0";
}

function softColor(hex, mix = 0.55) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const c = (v) => Math.round(v + (255 - v) * mix);
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}

function weightedRandom(arr) {
  let totalWeight = 0;
  for (const item of arr) totalWeight += item._w ?? item.dropRate;
  const randomValue = Math.random() * totalWeight;
  let currentWeight = 0;
  for (const item of arr) {
    currentWeight += item._w ?? item.dropRate;
    if (randomValue < currentWeight) return item;
  }
  return arr[arr.length - 1];
}

const httpAgent = new http.Agent({ keepAlive: false });
const httpsAgent = new https.Agent({ keepAlive: false });

async function fetchCardBuffer(url) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 15000,
        httpAgent,
        httpsAgent,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
          "Accept": "image/avif,image/webp,image/png,image/jpeg,*/*",
        },
        proxy: false,
        maxRedirects: 5,
      });
      if (!res.data || res.data.length < 100) throw new Error("Gambar kosong");
      return Buffer.from(res.data);
    } catch (e) {
      lastErr = e;
      if (attempt < 3) await new Promise(r => setTimeout(r, 800 * attempt));
    }
  }
  throw lastErr || new Error("Gagal download gambar");
}

function fmtNum(n) {
  const v = Math.round((Number(n) || 0) * 10) / 10;
  return Number.isInteger(v) ? String(v) : v.toFixed(1);
}

module.exports = {
  hady: {
    nama: "arkn2",
    penulis: "Veng Modif",
    kuldown: 5,
    peran: 0,
    tutor: "<pull/bulk/inv/sell/wipe/lock/unlock/show>",
    kategori: "GAME",
    harga: 15
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const userID = event.senderID;
    await loadKARTU();
    if (!KARTU.length) return api.sendMessage("Data kartu gagal dimuat, coba lagi bentar.", event.threadID, event.messageID);

    const getYen = () => {
      const d = typeof getData === "function" ? getData(userID) : null;
      return Number(d?.yen ?? d?.money ?? 0) || 0;
    };
    const setYen = (nilai) => {
      if (typeof setUser === "function") return setUser(userID, "yen", nilai);
    };
    const getName = () => {
      const d = typeof getData === "function" ? getData(userID) : null;
      return d?.name || d?.nama || "User";
    };
    const userName = getName();
    let nblData = {};
    try {
      const fileData = fs.readFileSync(DATA_PATH, "utf8");
      if (fileData.trim().length > 0) nblData = JSON.parse(fileData);
    } catch {}
    if (!nblData[userID]) nblData[userID] = [];
    nblData[userID] = nblData[userID].map(c => ({ ...c, nama: NAMA_BARU[c.id] || c.nama, b: c.b ?? c.bint ?? 1 })); // >>> NAMA KARTU 3: untuk kartu di inventaris
    const save = () => { try { fs.mkdirSync(BASE_DIR, { recursive: true }); fs.writeFileSync(DATA_PATH, JSON.stringify(nblData), "utf8"); } catch {} };
    const cmd = (args[0] || "").toLowerCase();
    const reply = (msg) => api.sendMessage(msg, event.threadID, event.messageID);

    const isAdmin = () => {
      const list = global.Ayanokoji?.admin || [];
      return list.map(String).includes(String(userID));
    };
    const pullCard = () => {
      if (isAdmin()) {
        const langka = KARTU.filter(c => c.b >= 5);
        if (langka.length) return weightedRandom(langka);
      }
      return weightedRandom(KARTU);
    };

    const INFO_TEXT = `*ARKNIGHTS*

Harga pull: 15 yen
Bulk (maks 1000): 15 yen x jumlah
Harga jual: sesuai harga tiap kartu

Perintah:
,arkn pull - Tarik 1 kartu
,arkn bulk [1-1000] - Tarik banyak kartu, cuma text
,arkn inv [page] - Lihat inventaris
,arkn show <id> - Pamer kartu
,arkn sell <id>, <id> - Jual kartu
,arkn wipe <tier> - Jual semua kartu di tier itu 
,arkn lock <id>, <id> - Kunci kartu agar tidak ke jual
,arkn unlock <id>, <id> - Buka kunci kartu biar bisa jual`;

    function getFocus(img) {
      try {
        const S = 90;
        const c = createCanvas(S, S);
        const g = c.getContext("2d");
        g.drawImage(img, 0, 0, S, S);
        const d = g.getImageData(0, 0, S, S).data;
        const px = (x, y) => { const i = (y * S + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
        const corners = [px(2, 2), px(S - 3, 2), px(2, S - 3), px(S - 3, S - 3)];
        const bg = [0, 1, 2].map(k => corners.reduce((s, p) => s + p[k], 0) / 4);
        let sx = 0, sy = 0, sw = 0, swy = 0, top = 0;
        for (let y = 0; y < S; y++) {
          let rowHit = 0;
          for (let x = 0; x < S; x++) {
            const p = px(x, y);
            const diff = Math.abs(p[0] - bg[0]) + Math.abs(p[1] - bg[1]) + Math.abs(p[2] - bg[2]);
            if (diff > 90) {
              rowHit++;
              sx += x * diff; sw += diff;
              if (y < S * 0.65) { sy += y * diff; swy += diff; }
            }
          }
          if (!top && rowHit > S * 0.04) top = y / S;
        }
        if (!sw) return { fx: 0.5, fy: 0.35, top: 0.1 };
        const fy = swy ? sy / swy / S : 0.35;
        return { fx: sx / sw / S, fy: Math.min(0.45, Math.max(0.18, fy)), top: top || 0.1 };
      } catch { return { fx: 0.5, fy: 0.35, top: 0.1 }; }
    }

    // >>> DIUBAH A: pencari wajah (berdasarkan warna kulit)
    // Kalau bidikan meleset, isi manual: "ID": [x, y] (0-1, posisi wajah di gambar asli)
    const FOKUS = {
      // "ID": [posisi wajah kiri-kanan, atas-bawah, pengali zoom (boleh dikosongkan)]
      "031S1": [0.40, 0.31],
      "020S1": [0.52, 0.34],
      "032S2": [0.45, 0.37],
      "010E2": [0.42, 0.41],
      "057": [0.50, 0.30],
      "073U": [0.50, 0.30],
      "089": [0.50, 0.30],
      "178S1": [0.50, 0.30],
      "204S3": [0.50, 0.30],
      "350S1": [0.50, 0.30],
      "35E1": [0.50, 0.30],
      "074U": [0.50, 0.30],
    };

    function cariWajah(img, id) {
      if (FOKUS[id]) return { fx: FOKUS[id][0], fy: FOKUS[id][1] };
      const S = 160, T = Math.max(1, Math.round(S * img.height / img.width));
      const g = createCanvas(S, T).getContext("2d");
      g.drawImage(img, 0, 0, S, T);
      const d = g.getImageData(0, 0, S, T).data;
      const kulit = new Uint8Array(S * T);
      for (let i = 0; i < S * T; i++) {
        const r = d[i * 4], gr = d[i * 4 + 1], b = d[i * 4 + 2], a = d[i * 4 + 3];
        if (a > 200 && r > 110 && gr > 70 && r > gr && gr > b * 0.92 &&
            r - b >= 12 && r - b <= 110 && r - gr >= 6 && r - gr <= 70) kulit[i] = 1;
      }
      let terbaik = null;
      for (let mulai = 0; mulai < S * T; mulai++) {
        if (!kulit[mulai]) continue;
        kulit[mulai] = 0;
        const tumpuk = [mulai];
        let n = 0, sx = 0, sy = 0, x0 = S, x1 = 0, y0 = T, y1 = 0;
        while (tumpuk.length) {
          const p = tumpuk.pop(), x = p % S, y = (p - x) / S;
          n++; sx += x; sy += y;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          for (const q of [x > 0 ? p - 1 : -1, x < S - 1 ? p + 1 : -1, p - S, p + S]) {
            if (q >= 0 && q < S * T && kulit[q]) { kulit[q] = 0; tumpuk.push(q); }
          }
        }
        const cx = sx / n / S, cy = sy / n / T;
        if (n < 8 || n > S * T * 0.05 || cy > 0.65) continue;
        const bw = x1 - x0 + 1, bh = y1 - y0 + 1, rasio = bw / bh;
        const skor = Math.sqrt(Math.min(n, 250)) * (n / (bw * bh)) * (1 - Math.abs(cx - 0.5)) ** 2 *
          (1 - cy) ** 1.5 * (rasio > 0.5 && rasio < 1.8 ? 1 : 0.4);
        if (!terbaik || skor > terbaik.skor) terbaik = { skor, fx: cx, fy: cy, fh: bh / T };
      }
      return terbaik || { fx: 0.5, fy: 0.3 };
    }

    // gambar dengan zoom; wajah diarahkan ke titik (tx, ty) di dalam area
    function gambarZoom(ctx, img, id, x, y, w, h, zoom, tx, ty) {
      const skala = Math.max(w / img.width, h / img.height) * Math.max(1, zoom * (FOKUS[id]?.[2] ?? 1)); // angka ke-3 FOKUS = pengali zoom
      const dw = img.width * skala, dh = img.height * skala;
      const { fx, fy } = cariWajah(img, id);
      const dx = Math.min(x, Math.max(x + w - dw, x + w * tx - dw * fx));
      const dy = Math.min(y, Math.max(y + h - dh, y + h * ty - dh * fy));
      ctx.drawImage(img, dx, dy, dw, dh);
    }
    // <<< AKHIR DIUBAH A

    // latar kartu show (dipakai juga oleh kartu skin di inventaris)
    function latarShow(ctx, W, H, color) {
      const bgGrad = ctx.createLinearGradient(0, 0, W, H);
      bgGrad.addColorStop(0, "#F2EFE6");
      bgGrad.addColorStop(0.55, "#E3DFD2");
      bgGrad.addColorStop(1, "#C9C4B4");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = softColor(color, 0.75);
      ctx.beginPath();
      ctx.moveTo(W * 0.55, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H * 0.62); ctx.lineTo(W * 0.78, H * 0.62);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(20,24,38,0.10)";
      ctx.beginPath();
      ctx.moveTo(0, H * 0.72); ctx.lineTo(W * 0.42, H * 0.72); ctx.lineTo(W * 0.30, H); ctx.lineTo(0, H);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(20,24,38,0.16)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(W * 0.72, H * 0.34, 330, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(W * 0.72, H * 0.34, 250, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = "rgba(20,24,38,0.09)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 72) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y <= H; y += 72) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    }

    async function makeCardCanvas(cardData, ownerName, mode) {
      const [cardBuf, profilBuf] = await Promise.all([
        fetchCardBuffer(cardData.card),
        fetchCardBuffer(cardData.profil || cardData.card)
      ]);
      const img = await loadImage(cardBuf);
      const profilImg = await loadImage(profilBuf);
      let logoImg = null;
      try { logoImg = await loadImage(await fetchCardBuffer("https://pomf2.lain.la/f/b5dsjj68.png")); } catch {}
      const W = 1080, H = 1288; // ukuran kartu show, rasio 520 x 620 seperti foto
      const color = tierColor(cardData.b);
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      const FONT = `"Nunito", "Arial Rounded MT Bold", sans-serif`;
      ctx.textBaseline = "middle";

      latarShow(ctx, W, H, color);

      // >>> DIUBAH B: foto utama kartu show/pull
      // show: seluruh badan. Pinggiran transparan dipotong, lalu gambar dipaskan ke kartu
      const UKURAN_SHOW = 1.5; // 1 = pas penuh, 0.9 = lebih kecil, 1.1 = lebih besar
      const BAWAH = 965; // batas kaki (di atas kotak info); 1350 = sampai footer
      const ATAS = 30; // jarak kepala dari atas kartu: makin besar = gambar makin turun
      const kecil = createCanvas(200, Math.max(1, Math.round(200 * img.height / img.width)));
      const kg = kecil.getContext("2d");
      kg.drawImage(img, 0, 0, kecil.width, kecil.height);
      const piksel = kg.getImageData(0, 0, kecil.width, kecil.height).data;
      let x0 = kecil.width, y0 = kecil.height, x1 = -1, y1 = -1;
      for (let py = 0; py < kecil.height; py++) {
        for (let px = 0; px < kecil.width; px++) {
          if (piksel[(py * kecil.width + px) * 4 + 3] > 20) {
            x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
          }
        }
      }
      if (x1 < 0) { x0 = 0; y0 = 0; x1 = kecil.width - 1; y1 = kecil.height - 1; }
      const f = img.width / kecil.width;
      const bx = x0 * f, byAtas = y0 * f, lb = (x1 - x0 + 1) * f, tb = (y1 - y0 + 1) * f;
      const sk = Math.min(W / lb, (BAWAH - 30) / tb) * UKURAN_SHOW;
      // gambar yang punya latar sendiri: latar kartu diisi warna dari gambar itu (diburamkan)
      let isi = 0, mr = 0, mg = 0, mb = 0;
      for (let k = 0; k < piksel.length; k += 4) {
        if (piksel[k + 3] > 200) { isi++; mr += piksel[k]; mg += piksel[k + 1]; mb += piksel[k + 2]; }
      }
      if (isi / ((x1 - x0 + 1) * (y1 - y0 + 1)) > 0.55) {
        ctx.fillStyle = `rgb(${Math.round(mr / isi)},${Math.round(mg / isi)},${Math.round(mb / isi)})`;
        ctx.fillRect(0, 0, W, H);
        const buram = createCanvas(24, 30);
        const bg = buram.getContext("2d");
        const s2 = Math.max(24 / lb, 30 / tb) * 1.25; // diperbesar supaya pinggiran transparan terbuang
        bg.drawImage(img, 12 - (bx + lb / 2) * s2, 15 - (byAtas + tb / 2) * s2, img.width * s2, img.height * s2);
        ctx.drawImage(buram, 0, 0, W, H);
      }
      ctx.drawImage(img, (W - lb * sk) / 2 - bx * sk, Math.max(ATAS, BAWAH - tb * sk) - byAtas * sk, img.width * sk, img.height * sk);

      const shade = ctx.createLinearGradient(0, H * 0.68, 0, H);
      shade.addColorStop(0, "rgba(5,8,18,0)");
      shade.addColorStop(1, "rgba(5,8,18,0.72)");
      ctx.fillStyle = shade;
      ctx.fillRect(0, H * 0.68, W, H * 0.32);

      ctx.textAlign = "left";
      if (logoImg) {
        const scale = Math.min(430 / logoImg.width, 120 / logoImg.height);
        ctx.drawImage(logoImg, 44, 36, logoImg.width * scale, logoImg.height * scale);
      } else {
        ctx.fillStyle = "#141826";
        ctx.font = `400 64px Georgia, serif`;
        ctx.fillText("ARKNIGHTS", 44, 88);
      }

      ctx.save();
      ctx.translate(W - 30, H / 2);
      ctx.rotate(Math.PI / 2);
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(20,24,38,0.55)";
      ctx.font = `800 22px ${FONT}`;
      ctx.fillText("A R K N I G H T S   •   N E B U L A   D Y N A M I C S", 0, 0);
      ctx.restore();

      const by = 456; // >>> DIUBAH 2: posisi pita nama
      let ns = 60; // >>> DIUBAH D: nama lebih besar
      ctx.font = `900 ${ns}px ${FONT}`;
      while (ctx.measureText(cardData.nama).width > 600 && ns > 28) {
        ns -= 2;
        ctx.font = `900 ${ns}px ${FONT}`;
      }
      // bintang show/pull: ukuran & posisi mengikuti foto contoh
      const BINTANG = [ // [x tengah, turun dari atas pita, lebar, tinggi]
        [66, 145, 41, 53], [116, 141, 36, 48], [160, 137, 31, 44],
        [197, 136, 27, 42], [230, 133, 23, 38], [261, 132, 21, 36],
      ];
      const akhir = BINTANG[cardData.b - 1];
      const starW = akhir[0] + akhir[2] / 2 - 46;
      const contentW = Math.max(ctx.measureText(cardData.nama).width, starW);
      const bw = contentW + 46 + 150;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, by + 4);
      ctx.lineTo(bw, by + 64);
      ctx.lineTo(bw - 12, by + 180);
      ctx.lineTo(0, by + 258);
      ctx.closePath();
      const fadeBanner = ctx.createLinearGradient(0, 0, bw, 0);
      fadeBanner.addColorStop(0, "rgba(0,0,0,0.94)");
      fadeBanner.addColorStop((contentW + 80) / bw, "rgba(0,0,0,0.92)");
      fadeBanner.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fadeBanner;
      ctx.shadowColor = "rgba(0,0,0,0.5)";
      ctx.shadowBlur = 18;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.clip();
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      for (let i = 0; i < 18; i++) {
        const tx2 = (i * 97) % bw, ty2 = by + ((i * 61) % 180);
        ctx.beginPath();
        ctx.moveTo(tx2, ty2); ctx.lineTo(tx2 + 34, ty2); ctx.lineTo(tx2 + 17, ty2 + 30);
        ctx.closePath(); ctx.fill();
      }
      ctx.save();
      ctx.translate(118, by + 118);
      ctx.rotate(-0.48);
      ctx.fillStyle = "rgba(160,165,175,0.55)";
      ctx.font = `280px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("★", 0, 0);
      ctx.restore();
      ctx.restore();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 ${ns}px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(cardData.nama, 46, by + 84); // >>> DIUBAH 4
      ctx.save();
      ctx.shadowColor = "rgba(255,255,255,0.55)";
      ctx.shadowBlur = 5;
      for (let i = 0; i < cardData.b; i++) {
        const [cx, turun, lebar, tinggi] = BINTANG[i];
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const sudut = -Math.PI / 2 + k * Math.PI / 5;
          const r = k % 2 ? 0.45 : 1;
          const px = r * Math.cos(sudut) * lebar / 1.902;
          const py2 = r * Math.sin(sudut) * tinggi / 1.809;
          ctx.lineTo(cx + px - py2 * 0.07, by + turun + py2); // agak miring
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      // <<< AKHIR DIUBAH 5

      const py = H - 300;
      ctx.fillStyle = "rgba(8,10,16,0.55)";
      ctx.fillRect(48, py, W - 96, 212);
      ctx.font = `700 18px ${FONT}`;
      const csText = "C O N T R A C T   S I G N E D";
      const csW = ctx.measureText(csText).width + 36;
      ctx.fillStyle = "rgba(0,0,0,0.85)";
      ctx.fillRect(88, py - 40, csW, 36);
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "center";
      ctx.fillText(csText, 88 + csW / 2, py - 21);
      ctx.fillStyle = "#D7DBE4";
      ctx.font = `400 28px ${FONT}`;
      ctx.fillText("ASSIGNED", 214, py + 40);
      ctx.fillStyle = "#FFFFFF";
      let ids = 76;
      ctx.font = `900 ${ids}px ${FONT}`;
      while (ctx.measureText(String(cardData.id)).width > 290 && ids > 36) {
        ids -= 4;
        ctx.font = `900 ${ids}px ${FONT}`;
      }
      ctx.fillText(String(cardData.id), 214, py + 104);
      ctx.fillStyle = "#D7DBE4";
      ctx.font = `400 28px ${FONT}`;
      ctx.fillText("IDENTIFIER", 214, py + 166);

      const tx = 392, ty = py + 22, ts = 168;
      ctx.fillStyle = softColor(color, 0.75);
      ctx.fillRect(tx, ty, ts, ts);
      ctx.save();
      ctx.beginPath();
      ctx.rect(tx, ty, ts, ts);
      ctx.clip();
      gambarZoom(ctx, profilImg, cardData.id, tx, ty, ts, ts, 4.5, 0.5, 0.5); // >>> DIUBAH F: muka di kotak kecil
      ctx.restore();
      ctx.strokeStyle = "#000000";
      ctx.lineWidth = 4;
      ctx.strokeRect(tx, ty, ts, ts);

      const userData = typeof getData === "function" ? getData(userID) : null;
      let owner = String(ownerName || "User");
      if (owner.length > 14) owner = owner.slice(0, 13) + "…";
      ctx.textAlign = "left";
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 26px ${FONT}`;
      ctx.fillText("YEN WORTH", 592, py + 46);
      ctx.font = `700 28px ${FONT}`;
      ctx.fillText(`¥${Number(cardData.harga || 0).toFixed(2)}`, 592, py + 86);
      ctx.font = `900 24px ${FONT}`;
      ctx.fillText("AUTHORIZED BY", 592, py + 134);
      ctx.font = `700 26px ${FONT}`;
      ctx.fillText(`${owner} #${userData?.id ?? userID}`, 592, py + 172);

      ctx.fillStyle = "#0A1226";
      ctx.fillRect(0, H - 88, W, 88);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = `italic 900 30px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText("ARKNIGHTS", 54, H - 44);

      return { buffer: canvas.toBuffer("image/jpeg", { quality: 0.8 }), ext: "jpg" };
    }

    // cari letak gambar portrait di dalam gambar penuh (F dan P: data piksel RGBA)
    function cariPosisi(F, fw, fh, ambilP) {
      let best = null;
      const coba = (f, langkah, x0, x1, y0, y1) => {
        const h = f * fh, w = h / 2; // portrait berbanding 1:2
        const P = ambilP(12, 24), titik = [];
        for (let j = 0; j < 24; j++) for (let i = 0; i < 12; i++) {
          const k = (j * 12 + i) * 4;
          if (P[k + 3] > 200) titik.push([Math.floor((i + 0.5) * w / 12), Math.floor((j + 0.5) * h / 24), P[k], P[k + 1], P[k + 2]]);
        }
        if (titik.length < 60) return;
        for (let y = y0 ?? -Math.round(h * 0.2); y <= (y1 ?? fh - h * 0.6); y += langkah) {
          for (let x = x0 ?? -Math.round(w * 0.3); x <= (x1 ?? fw - w * 0.7); x += langkah) {
            let beda = 0;
            const batas = best ? best.skor * titik.length : Infinity;
            for (const [u, v, r, g, b] of titik) {
              const px = x + u, py = y + v, k = (py * fw + px) * 4;
              if (px < 0 || py < 0 || px >= fw || py >= fh || F[k + 3] < 100) beda += 120;
              else beda += (Math.abs(F[k] - r) + Math.abs(F[k + 1] - g) + Math.abs(F[k + 2] - b)) / 3;
              if (beda >= batas) break;
            }
            if (beda < batas) best = { skor: beda / titik.length, x, y, w, h, f };
          }
        }
      };
      for (let f = 0.2; f <= 1.3; f *= 1.1) coba(f, 3); // pencarian kasar
      if (!best) return null;
      const k = { ...best }; // lalu diperhalus di sekitar hasil terbaik
      for (const m of [0.95, 0.975, 1, 1.025, 1.05]) coba(k.f * m, 1, k.x - 4, k.x + 4, k.y - 4, k.y + 4);
      return best;
    }

    function letakPortrait(penuh, portrait) {
      const sk = 128 / Math.max(penuh.width, penuh.height);
      const fw = Math.round(penuh.width * sk), fh = Math.round(penuh.height * sk);
      const g = createCanvas(fw, fh).getContext("2d");
      g.drawImage(penuh, 0, 0, fw, fh);
      const kecil = createCanvas(12, 24).getContext("2d");
      kecil.drawImage(portrait, 0, 0, 12, 24);
      const P = kecil.getImageData(0, 0, 12, 24).data;
      const r = cariPosisi(g.getImageData(0, 0, fw, fh).data, fw, fh, () => P);
      if (!r || r.skor > 40) return null; // tidak cocok
      return { x: r.x / sk, y: r.y / sk, w: r.w / sk };
    }

    // >>> INVENTARIS: tampilan "Operator Inventory"
    const INV_PER_PAGE = 10; // 5 kolom x 2 baris

    async function makeInvCanvas(cards, ownerName, page, totalPages) {
      const W = 1599, H = 1117;
      const COLS = 5, CW = 287, CH = 471, X0 = 30, Y0 = 131, STEP_X = 312.5, STEP_Y = 496;
      const FONT = `"Lexend", "Fredoka", "Nunito", sans-serif`;
      const UNGU = "#9B6BF2";

      const map = new Map();
      for (const c of cards) {
        if (!map.has(c.id)) map.set(c.id, { ...c, _count: 0, _locked: 0 });
        const g = map.get(c.id);
        g._count++;
        if (c.locked) g._locked++;
      }
      const sorted = [...map.values()].sort((a, b) => (b._locked > 0) - (a._locked > 0) || (b.b || 0) - (a.b || 0) || String(a.id).localeCompare(String(b.id)));
      const pageCards = sorted.slice((page - 1) * INV_PER_PAGE, page * INV_PER_PAGE);
      const totalWorth = cards.reduce((s, c) => s + (Number(c.harga) || 0), 0);

      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      ctx.textBaseline = "alphabetic";

      const teks = (t, x, y, size, warna, align = "left", berat = 700) => {
        ctx.font = `${berat} ${size}px ${FONT}`;
        ctx.fillStyle = warna;
        ctx.textAlign = align;
        ctx.fillText(t, x, y);
        return ctx.measureText(t).width;
      };
      const renggang = (t, x, y, size, warna, jarak) => { // huruf berjarak
        ctx.font = `700 ${size}px ${FONT}`;
        ctx.fillStyle = warna;
        ctx.textAlign = "left";
        for (const h of t) { ctx.fillText(h, x, y); x += ctx.measureText(h).width + jarak; }
      };
      const bintang = (cx, cy, r) => {
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const s = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r;
          ctx.lineTo(cx + rr * Math.cos(s), cy + rr * Math.sin(s));
        }
        ctx.closePath();
        ctx.fill();
      };
      const potong = (t, maks) => {
        if (ctx.measureText(t).width <= maks) return t;
        while (t.length > 1 && ctx.measureText(t + "…").width > maks) t = t.slice(0, -1);
        return t + "…";
      };

      // latar abu-abu bergaris kotak
      const latar = ctx.createLinearGradient(0, 113, 0, H);
      latar.addColorStop(0, "#D6D6DC");
      latar.addColorStop(1, "#A9A9B1");
      ctx.fillStyle = latar;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = "rgba(0,0,0,0.05)";
      for (let x = 0; x < W; x += 40) ctx.fillRect(x, 113, 1, H - 113);
      for (let y = 113; y < H; y += 40) ctx.fillRect(0, y, W, 1);

      // header
      ctx.fillStyle = "#0F101A";
      ctx.fillRect(0, 0, W, 113);

      let logo = null;
      try { logo = await loadImage(await fetchCardBuffer("https://pomf2.lain.la/f/b5dsjj68.png")); } catch {}
      if (logo) {
        const sk = Math.min(236 / logo.width, 66 / logo.height);
        const lw = Math.round(logo.width * sk), lh = Math.round(logo.height * sk);
        const t = createCanvas(lw, lh), g = t.getContext("2d"); // logo diwarnai putih
        g.drawImage(logo, 0, 0, lw, lh);
        g.globalCompositeOperation = "source-in";
        g.fillStyle = "#FFFFFF";
        g.fillRect(0, 0, lw, lh);
        ctx.drawImage(t, 84, 56 - lh / 2);
      } else {
        teks("ARKNIGHTS", 84, 68, 36, "#FFFFFF", "left", 400);
      }

      teks("Operator Inventory", 389, 57, 30, "#FFFFFF");
      ctx.fillStyle = UNGU;
      ctx.fillRect(389, 73, 40, 3);
      renggang("SHIRO INTERACTIVE", 439, 79, 12, "#8E8E9C", 1.6);

      // foto profil (kalau api mendukung), kalau tidak pakai inisial
      let avatar = null;
      try {
        if (typeof api.profilePictureUrl === "function") {
          const url = await api.profilePictureUrl(event.senderID, "image");
          avatar = await loadImage(await fetchCardBuffer(url));
        }
      } catch {}
      const nama = String(ownerName || "User");
      ctx.save();
      ctx.beginPath();
      ctx.arc(760, 57, 26, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#4A3A6A";
      ctx.fillRect(734, 31, 52, 52);
      if (avatar) ctx.drawImage(avatar, 734, 31, 52, 52);
      else teks(Array.from(nama)[0].toUpperCase(), 760, 66, 26, "#FFFFFF", "center");
      ctx.restore();

      ctx.font = `700 24px ${FONT}`;
      const lebarNama = teks(potong(nama, 320), 803, 56, 24, "#FFFFFF");
      const userData = typeof getData === "function" ? getData(userID) : null;
      const nomor = String(userData?.id ?? userID).slice(0, 14);
      teks(`#${nomor.padStart(5, "0")}`, 803 + lebarNama + 10, 56, 13, "#8E8E9C");
      renggang("AUTHORIZED PERSONNEL", 803, 75, 11, "#8E8E9C", 1);

      // total nilai & halaman
      const nilai = fmtNum(totalWorth);
      ctx.font = `700 30px ${FONT}`;
      const lebarNilai = ctx.measureText(nilai).width;
      teks(nilai, 1410, 58, 30, "#FFFFFF", "right");
      teks("¥", 1410 - lebarNilai - 5, 58, 14, "#8E8E9C", "right");
      renggang("TOTAL WORTH", 1321, 87, 10, "#8E8E9C", 1);
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(1441, 32, 1, 48);
      const dua = (n) => String(n).padStart(2, "0");
      teks(dua(page), 1564, 58, 30, UNGU, "right");
      ctx.fillStyle = "rgba(255,255,255,0.15)";
      ctx.fillRect(1519, 36, 1, 24);
      teks(dua(totalPages), 1511, 58, 30, "#6E6E7C", "right");
      renggang("PAGE", 1532, 87, 10, "#8E8E9C", 1);

      if (!pageCards.length) {
        teks("Belum ada kartu", W / 2, 600, 30, "#3A3A48", "center");
        return canvas.toBuffer("image/jpeg", { quality: 0.92 });
      }

      // kartu di daftar ini hanya memakai gambar penuh (tanpa portrait)
      // [tengah kiri-kanan, batas atas, lebar area], angka 0 - 1 -> lebar besar = karakter makin kecil
      const POSISI = {
        "002E2": [0.50, 0.50, 0.30],
        "002S1": [0.60, 0.00, 0.65],
        "002U": [0.50, 0.50, 0.30],
        "010E2": [0.50, 0.24, 0.30],
        "010S1": [0.50, 0.08, 0.30],
        "014S3": [0.50, 0.20, 0.30],
        "020S2": [0.50, 0.15, 0.30],
        "028S1": [0.50, 0.28, 0.25],
        "028S2": [0.50, 0.08, 0.90],
        "031E2": [0.50, 0.20, 0.28],
        "032E2": [0.60, 0.16, 0.40],
        "032S2": [0.50, 0.16, 0.35],
        "033E2": [0.50, 0.16, 0.30],
        "070S1": [0.40, 0.08, 0.34],
        "104S1": [0.50, 0.16, 0.32],
        "106S1": [0.50, 0.21, 0.33],
        "108U": [0.42, 0.03, 0.40],
        "111E2": [0.50, 0.11, 0.32],
        "117S2": [0.50, 0.18, 0.33],
        "134E2": [0.56, 0.19, 0.40],
        "135E2": [0.50, 0.08, 0.60],
        "136E2": [0.50, 0.08, 0.60],
        "137S1": [0.50, 0.08, 0.60],
        "167S2": [0.50, 0.08, 0.60],
        "178S1": [0.50, 0.08, 0.60],
        "196S1": [0.50, 0.08, 0.60],
        "211E2": [0.50, 0.08, 0.60],
        "211S1": [0.50, 0.08, 0.60],
        "211S2": [0.50, 0.08, 0.60],
        "219E2": [0.50, 0.08, 0.60],
        "241E2": [0.50, 0.08, 0.60],
        "241S1": [0.50, 0.08, 0.60],
        "262E2": [0.50, 0.08, 0.60],
        "262S2": [0.50, 0.08, 0.60],
        "263E2": [0.50, 0.08, 0.60],
        "263S1": [0.50, 0.08, 0.60],
        "266E2": [0.50, 0.08, 0.60],
        "266S2": [0.50, 0.08, 0.60],
        "280S2": [0.50, 0.08, 0.60],
        "282E2": [0.50, 0.08, 0.60],
        "288S1": [0.50, 0.08, 0.60],
        "288S2": [0.50, 0.08, 0.60],
        "289E2": [0.50, 0.08, 0.60],
        "290E2": [0.50, 0.08, 0.60],
        "290S1": [0.50, 0.08, 0.60],
        "293E2": [0.50, 0.08, 0.60],
        "300E2": [0.50, 0.08, 0.60],
        "307E2": [0.50, 0.08, 0.60],
        "317E2": [0.50, 0.08, 0.60],
        "317S1": [0.50, 0.08, 0.60],
        "339E2": [0.50, 0.08, 0.60],
        "350E2": [0.50, 0.08, 0.60],
        "352E2": [0.50, 0.08, 0.60],
      };

      // ambil gambar penuh dan portrait
      const muat = async (u) => { try { return await loadImage(await fetchCardBuffer(u)); } catch { return null; } };
      // dimuat satu per satu supaya memori tidak penuh
      const ambil = async (c) => {
        const asli = String(c.card || c.profil);
        const penuh = await muat(asli);
        const m = POSISI[c.id];
        if (m) {
          const letak = penuh ? { x: (m[0] - m[2] / 2) * penuh.width, y: m[1] * penuh.height, w: m[2] * penuh.width, skala: 1 } : null;
          if (!penuh) console.log("Gambar gagal dimuat: " + c.id);
          return { penuh, portrait: null, letak };
        }
        const url = asli.replace("/skin/", "/portrait/").replace(/(_sp)?b\.png$/, ".png");
        const portrait = url !== asli ? await muat(url) : null;
        const letak = penuh && portrait ? letakPortrait(penuh, portrait) : null;
        if (!letak) console.log("Zoom cadangan: " + c.id + (portrait ? " (tidak cocok)" : " (portrait tidak ada)"));
        return { penuh, portrait, letak };
      };

      for (let i = 0; i < pageCards.length; i++) {
        const card = pageCards[i];
        const x = Math.round(X0 + (i % COLS) * STEP_X);
        const y = Y0 + Math.floor(i / COLS) * STEP_Y;

        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, CW, CH);
        ctx.clip();
        const warna = tierColor(card.b || 1);
        if (/\d[SUE]/.test(String(card.id))) { // ID S, U, E: latar sama seperti saat di show
          const skala = CH / 1440;
          ctx.save();
          ctx.translate(x - (1080 * skala - CW) / 2, y);
          ctx.scale(skala, skala);
          latarShow(ctx, 1080, 1440, warna);
          ctx.restore();
        } else { // ID tanpa S/U/E: warna sesuai bintang
          const lg = ctx.createLinearGradient(x, y, x, y + CH);
          lg.addColorStop(0, softColor(warna, 0.3));
          lg.addColorStop(0.5, warna);
          lg.addColorStop(1, warna);
          ctx.fillStyle = lg;
          ctx.fillRect(x, y, CW, CH);
        }
        const UKURAN_INV = 0.65; // besar karakter: kecilkan = makin jauh, besarkan = makin dekat
        const { penuh, portrait, letak } = await ambil(card);
        if (letak) { // gambar penuh, di-zoom keluar dari posisi portrait
          const sk = CW * (letak.skala ?? UKURAN_INV) / letak.w;
          ctx.drawImage(penuh, x + CW / 2 - (letak.x + letak.w / 2) * sk, y + 10 - letak.y * sk, penuh.width * sk, penuh.height * sk);
        } else if (portrait) { // cadangan: portrait saja
          const sk = Math.max(CW / portrait.width, CH / portrait.height);
          ctx.drawImage(portrait, x + (CW - portrait.width * sk) / 2, y, portrait.width * sk, portrait.height * sk);
        } else if (penuh) {
          gambarZoom(ctx, penuh, card.id, x, y, CW, 360, 2.5, 0.5, 0.32);
        }

        // strip bintang di kanan
        ctx.fillStyle = "rgba(20,20,26,0.45)";
        ctx.fillRect(x + 233, y, 44, 360);
        ctx.fillStyle = "#FFFFFF";
        for (let s = 0; s < (card.b || 0); s++) bintang(x + 255, y + 31 + s * 30, 11);

        // panel bawah
        const g = ctx.createLinearGradient(0, y + 340, 0, y + 385);
        g.addColorStop(0, "rgba(10,10,14,0)");
        g.addColorStop(1, "rgba(10,10,14,0.96)");
        ctx.fillStyle = g;
        ctx.fillRect(x, y + 340, CW, 45);
        ctx.fillStyle = "rgba(10,10,14,0.96)";
        ctx.fillRect(x, y + 385, CW, CH - 385);
        ctx.fillStyle = "rgba(255,255,255,0.06)";
        bintang(x + 250, y + 425, 62); // hiasan samar
        ctx.fillStyle = "rgba(255,255,255,0.025)";
        for (let ly = y + 372; ly < y + CH; ly += 4) ctx.fillRect(x, ly, CW, 1);

        renggang("DESIGNATION", x + 19, y + 385, 9, "#A99BC4", 1);
        ctx.font = `700 27px ${FONT}`;
        teks(potong(String(card.id), 130), x + 19, y + 418, 27, "#E4D9FF");
        const garis = ctx.createLinearGradient(x + 19, 0, x + 105, 0);
        garis.addColorStop(0, UNGU);
        garis.addColorStop(1, "rgba(155,107,242,0)");
        ctx.fillStyle = garis;
        ctx.fillRect(x + 19, y + 427, 86, 2);
        teks("¥", x + 19, y + 456, 11, "#9A9AA6");
        teks(fmtNum(card.harga), x + 28, y + 457, 17, "#FFFFFF");

        // nama rata kanan, maksimal 2 baris
        ctx.font = `700 18px ${FONT}`;
        const baris = [""];
        for (const kata of String(card.nama || "???").split(/\s+/)) {
          const coba = `${baris[baris.length - 1]} ${kata}`.trim();
          if (baris.length < 2 && baris[0] && ctx.measureText(coba).width > 160) baris.push(kata);
          else baris[baris.length - 1] = coba;
        }
        baris.forEach((t, n) => {
          ctx.font = `700 18px ${FONT}`;
          teks(potong(t, 170), x + CW - 19, y + 453 - (baris.length - 1 - n) * 21, 18, "#FFFFFF", "right");
        });

        // jumlah
        ctx.fillStyle = "rgba(15,15,22,0.7)";
        ctx.fillRect(x + 6, y + 6, 52, 35);
        teks(String(card._count), x + 20, y + 30, 18, "#FFFFFF");
        teks("×", x + 36, y + 30, 16, "#9A9AA6");

        // gembok merah
        if (card._locked) {
          ctx.fillStyle = "rgba(15,15,22,0.7)";
          ctx.fillRect(x + 66, y + 6, 33, 35);
          ctx.strokeStyle = "#E5484D";
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 76, y + 22, 13, 10);
          ctx.beginPath();
          ctx.moveTo(x + 78.5, y + 22);
          ctx.arc(x + 82.5, y + 18, 4, Math.PI, 0);
          ctx.lineTo(x + 86.5, y + 22);
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = "#08080C";
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, CW, CH);
      }

      return canvas.toBuffer("image/jpeg", { quality: 0.92 });
    }

    async function sendImageBuffer(buf, caption = "", ext = "jpg") {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
      const tmpPath = path.join(CACHE_DIR, `arkn_${userID}_${Date.now()}.${ext}`);
      fs.writeFileSync(tmpPath, buf);
      try {
        if (!caption) return await api.sendMessage({ image: { url: tmpPath } }, event.threadID, event.messageID);
        return await api.sendMessage({ image: { url: tmpPath }, caption: caption }, event.threadID, event.messageID);
      } finally {
        setTimeout(() => { try { fs.unlinkSync(tmpPath); } catch {} }, 10000);
      }
    }

    async function sendCard(cardData, ownerName, caption = "", mode = "tier") {
      const out = await makeCardCanvas(cardData, ownerName, mode);
      return sendImageBuffer(out.buffer, caption, out.ext);
    }

    if (cmd === "pull") {
      const yen = getYen();
      if (yen < CONFIG.hargaPull) return reply("Kamu butuh *15 yen* buat gacha.");
      setYen(yen - CONFIG.hargaPull);
      setUser(userID, "gacha", getData(event.senderID).gacha + 1);
      const hasil = pullCard();
      nblData[userID].push({ nama: hasil.nama, id: hasil.id, card: hasil.card, profil: hasil.profil, b: hasil.b, harga: hasil.harga, locked: false });
      save();
      return sendCard(hasil, userName, "", "tier");
    }

    if (cmd === "bulk") {
      let jumlah = parseInt(args[1], 10);
      if (isNaN(jumlah) || jumlah < 1) jumlah = 10;
      if (jumlah > 1000) jumlah = 1000; // >>> BULK 1: batas 1000
      const totalBiaya = CONFIG.hargaPull * jumlah;
      const yen = getYen();
      if (yen < totalBiaya) return reply(`Kamu butuh *${totalBiaya} yen* buat bulk *${jumlah} kartu*.`);
      const sisaYen = yen - totalBiaya;
      setYen(sisaYen);
      setUser(userID, "gacha", getData(event.senderID).gacha + jumlah);
      const hasilList = [];
      for (let i = 0; i < jumlah; i++) {
        const hasil = pullCard();
        nblData[userID].push({ nama: hasil.nama, id: hasil.id, card: hasil.card, profil: hasil.profil, b: hasil.b, harga: hasil.harga, locked: false });
        hasilList.push(hasil);
      }
      save();
      // >>> BULK 2: hanya tampilkan 1 kartu dengan bintang tertinggi
      const terbaik = hasilList.reduce((a, h) => (h.b > a.b ? h : a));
      const listText = `*${terbaik.id}* ${terbaik.nama} (${terbaik.b}★)`;
      // <<< AKHIR BULK 2
      const totalNilai = hasilList.reduce((sum, h) => sum + (Number(h.harga) || 0), 0);
      const selisih = totalNilai - totalBiaya;
      // angka tebal unicode (𝟭𝟮𝟯)
      const tebal = (t) => String(t).replace(/\d/g, d => String.fromCodePoint(0x1D7EC + Number(d)));
      // rincian kartu lain (selain yang ditampilkan) per bintang
      const hitung = {};
      for (const h of hasilList) if (h !== terbaik) hitung[h.b] = (hitung[h.b] || 0) + 1;
      const rincian = Object.keys(hitung)
        .sort((x, y) => y - x)
        .map(bintang => `${bintang}★: ${hitung[bintang]}`)
        .join(", ");
      const sisaPull = jumlah > 1 ? `... ${jumlah - 1} more pulls (${rincian})\n\n` : "";
      return reply(
        `# 𝗛𝗲𝗮𝗱𝗵𝘂𝗻𝘁𝗶𝗻𝗴 𝘅${tebal(jumlah)}\n\n` +
        `${listText}\n` +
        sisaPull +
        `Menghabiskan ${tebal(totalBiaya.toFixed(2))} yen.\n` +
        `${selisih >= 0 ? "Untung" : "Rugi"}: ${selisih >= 0 ? "+" : "-"}${tebal(Math.abs(selisih).toFixed(2))} yen`
      );
    }

    if (cmd === "inv") {
      const cards = nblData[userID];
      const uniqueCount = new Set(cards.map(c => c.id)).size;
      const totalPages = Math.max(1, Math.ceil(uniqueCount / INV_PER_PAGE));
      let page = parseInt(args[1], 10) || 1;
      if (page < 1) page = 1;
      if (page > totalPages) page = totalPages;
      const buf = await makeInvCanvas(cards, userName, page, totalPages);
      return sendImageBuffer(buf, "", "jpg");
    }

    if (cmd === "show") {
      const cardID = args[1];
      if (!cardID) return reply("Masukkan *id kartu* yang mau di pamerkan.");
      const cardData = nblData[userID].find(item => String(item.id) === String(cardID));
      if (!cardData) return reply("Kamu gak punya kartu itu, *gacha* dulu sana.");
      return sendCard(cardData, userName, "", "tier");
    }

    if (cmd === "sell" || cmd === "sellc") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply("Masukkan id yang mau di jual, contoh ,*arkn sell 01, 02*.");
      const ids = raw.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
      const soldItems = [], notFoundItems = [], lockedItems = [];
      let yen = getYen();
      for (const cardID of ids) {
        const idx = nblData[userID].findIndex(item => String(item.id) === String(cardID) && !item.locked);
        if (idx !== -1) {
          const sold = nblData[userID].splice(idx, 1)[0];
          yen += sold.harga;
          soldItems.push({ nama: sold.nama, harga: sold.harga });
        } else if (nblData[userID].some(item => String(item.id) === String(cardID) && item.locked)) {
          lockedItems.push(cardID);
        } else {
          notFoundItems.push(cardID);
        }
      }
      if (soldItems.length) setYen(yen);
      save();
      if (soldItems.length) {
        const totalYen = soldItems.reduce((sum, i) => sum + i.harga, 0);
        let msg = `kamu menjual *${soldItems.length}* item seharga *${fmtNum(totalYen)}* yen.`;
        if (lockedItems.length) msg += `\nKartu ${lockedItems.join(", ")} terkunci, buka dulu pakai ,*arkn unlock ${lockedItems.join(", ")}*.`;
        if (notFoundItems.length) msg += `\nKartu dengan id *${notFoundItems.join(", ")}* gak ada dalam *inventaris* kamu.`;
        return reply(msg);
      }
      if (lockedItems.length) return reply(`Kartu ${lockedItems.join(", ")} terkunci, buka dulu pakai ,*arkn unlock ${lockedItems.join(", ")}*.`);
      return reply(`Kartu dengan id *${notFoundItems.join(", ")}* gak ada dalam *inventaris* kamu.`);
    }

    if (cmd === "wipe") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply("Masukkan *tier* kartu yg mau di jual *(1 - 6)*.");
      const tiers = raw.split(/[\s,]+/).map(s => parseInt(s, 10)).filter(n => n >= 1 && n <= 6);
      const toSell = nblData[userID].filter(item => tiers.includes(item.b) && !item.locked);
      if (!toSell.length) return reply(`Tidak ada kartu *B${tiers.join(", b")}* yang terjual *(terkunci/tidak ada)*.`);
      const totalYen = toSell.reduce((sum, i) => sum + i.harga, 0);
      const count = toSell.length;
      nblData[userID] = nblData[userID].filter(item => !(tiers.includes(item.b) && !item.locked));
      setYen(getYen() + totalYen);
      save();
      return reply(`kamu menjual *${count} item* seharga *${fmtNum(totalYen)} yen*.`);
    }

    if (cmd === "lock" || cmd === "unlock") {
      const raw = args.slice(1).join(" ");
      if (!raw.trim()) return reply(`Mau ${cmd} id berapa, contoh ,*arkn ${cmd} 01, 02*.`);
      const ids = raw.split(/[\s,]+/).map(s => s.trim()).filter(Boolean);
      const isLock = cmd === "lock";
      const done = [], fail = [];
      for (const cardID of ids) {
        const idx = nblData[userID].findIndex(item => String(item.id) === String(cardID) && Boolean(item.locked) !== isLock);
        if (idx !== -1) {
          nblData[userID][idx].locked = isLock;
          done.push(cardID);
        } else {
          fail.push(cardID);
        }
      }
      save();
      let msg = "";
      if (done.length) msg += isLock ? `kamu mengunci *${done.length} item (${done.join(", ")})*.` : `kamu membuka kunci *${done.length} item (${done.join(", ")})*.`;
      if (fail.length) msg += `${msg ? "\n" : ""}Kartu *${fail.join(", ")}* ${isLock ? "sudah terkunci atau gak ada" : "tidak terkunci atau gak ada"}.`;
      return reply(msg);
    }
const url = "https://raw.githubusercontent.com/hadyzenin/ASSET/refs/heads/main/arkn.png"
const { data } = await axios.get(url, { responseType: "arraybuffer" })

fs.mkdirSync(CACHE_DIR, { recursive: true })
const file = path.join(CACHE_DIR, `arkn_${Date.now()}.png`)
fs.writeFileSync(file, data)

return api.sendImage({ stream: fs.createReadStream(file) }, INFO_TEXT, event.threadID, event.messageID)
  }
};
