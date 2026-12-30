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
const DATA_PATH = path.join(BASE_DIR, "arkn.json");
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

const CONFIG = { hargaPull: 15 };
const KARTU_URL = "https://raw.githubusercontent.com/MaskStarmoon/BOT-DATA-GACHA/refs/heads/main/gacha/arkn-data.json";
let KARTU = [];

function namaSatu(nama) {
  const kata = String(nama || "???").trim().split(/\s+/)
    .filter(k => !["the", "of"].includes(k.toLowerCase()));
  return kata.slice(0, 2).join(" ");
}

function normalizeCard(c, i) {
  const b = Math.min(6, Math.max(1, parseInt(c.b, 10) || 1));
  return {
    nama: namaSatu(c.nama),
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
      KARTU = arr.map(normalizeCard).filter(c => c.card);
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
    nama: "arkn",
    penulis: "Hady Zen",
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
    nblData[userID] = nblData[userID].map(c => ({ ...c, nama: namaSatu(KARTU.find(k => String(k.id) === String(c.id))?.nama || c.nama), b: c.b ?? c.bint ?? 1 }));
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
Bulk (maks 10): 15 yen x jumlah
Harga jual: sesuai harga tiap kartu

Perintah:
,arkn pull - Tarik 1 kartu
,arkn bulk [1-10] - Tarik banyak kartu, cuma text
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

    async function makeCardCanvas(cardData, ownerName, mode) {
      const [cardBuf, profilBuf] = await Promise.all([
        fetchCardBuffer(cardData.card),
        fetchCardBuffer(cardData.profil || cardData.card)
      ]);
      const img = await loadImage(cardBuf);
      const profilImg = await loadImage(profilBuf);
      let logoImg = null;
      try { logoImg = await loadImage(await fetchCardBuffer("https://pomf2.lain.la/f/b5dsjj68.png")); } catch {}
      const W = 1080, H = 1440;
      const color = tierColor(cardData.b);
      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      const FONT = `"Nunito", "Arial Rounded MT Bold", sans-serif`;
      ctx.textBaseline = "middle";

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

      const ps = (H - 88) / img.height * 1.30;
      const dw = img.width * ps, dh = img.height * ps;
      const { fx } = getFocus(img);
      let dx = W * 0.54 - dw * fx;
      dx = Math.min(W - dw * 0.25, Math.max(-dw * 0.25, dx));
      ctx.drawImage(img, dx, H - 88 - dh + 390, dw, dh);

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

      const by = H * 0.335;
      let ns = 54;
      ctx.font = `900 ${ns}px ${FONT}`;
      while (ctx.measureText(cardData.nama).width > 400 && ns > 28) {
        ns -= 2;
        ctx.font = `900 ${ns}px ${FONT}`;
      }
      let starW = 0;
      for (let i = 0; i < cardData.b; i++) starW += (52 - i * 3) + 10;
      const contentW = Math.max(ctx.measureText(cardData.nama).width, starW - 10);
      const bw = contentW + 46 + 150;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, by + 38);
      ctx.lineTo(bw, by + 62);
      ctx.lineTo(bw - 22, by + 168);
      ctx.lineTo(0, by + 212);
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
      ctx.rotate(-0.18);
      ctx.fillStyle = "rgba(160,165,175,0.55)";
      ctx.font = `280px sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("★", 0, 0);
      ctx.restore();
      ctx.restore();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = `900 ${ns}px ${FONT}`;
      ctx.textAlign = "left";
      ctx.fillText(cardData.nama, 46, by + 96);
      let starX = 46;
      for (let i = 0; i < cardData.b; i++) {
        const starSize = 52 - i * 3;
        ctx.font = `${starSize}px sans-serif`;
        ctx.save();
        ctx.translate(starX, by + 158 - i * 6);
        ctx.rotate(-0.06);
        ctx.fillText("★", 0, 0);
        ctx.restore();
        starX += starSize + 10;
      }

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
      const ts2 = ts / profilImg.height * 2.4;
      const { fx: pfx, top: ptop } = getFocus(profilImg);
      let tdx = tx + ts / 2 - profilImg.width * ts2 * pfx;
      let tdy = ty + 10 - profilImg.height * ts2 * ptop;
      tdx = Math.min(tx, Math.max(tx + ts - profilImg.width * ts2, tdx));
      tdy = Math.min(ty + 6, Math.max(ty + ts - profilImg.height * ts2, tdy));
      ctx.drawImage(profilImg, tdx, tdy, profilImg.width * ts2, profilImg.height * ts2);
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

    async function makeInvCanvas(cards, ownerName, page, totalPages) {
      const W = 1600;
      const HEADER_H = 150;
      const COLS = 5, ROWS = 2;
      const GAP = 24;
      const PAD_X = 28;
      const CELL_W = (W - PAD_X * 2 - GAP * (COLS - 1)) / COLS;
      const CELL_H = Math.round(CELL_W * 1.66);
      const H = HEADER_H + 24 + (CELL_H + GAP) * ROWS + 24;

      const map = new Map();
      for (const c of cards) {
        if (!map.has(c.id)) map.set(c.id, { ...c, _count: 1, _locked: c.locked ? 1 : 0 });
        else { const g = map.get(c.id); g._count++; if (c.locked) g._locked++; }
      }
      const grouped = [...map.values()];
      const sorted = grouped.sort((a, b) => (b.b || 0) - (a.b || 0) || String(a.id).localeCompare(String(b.id)));
      const pageCards = sorted.slice((page - 1) * 10, page * 10);
      const totalWorth = cards.reduce((s, c) => s + (Number(c.harga) || 0), 0);
      const maxB = pageCards.reduce((m, c) => Math.max(m, c.b || 0), 0);
      const PAGE_COLOR = maxB ? tierColor(maxB) : "#E84118";

      const userData = typeof getData === "function" ? getData(userID) : null;
      let ppImg = null;
      const ppUrl = userData?.pp || userData?.profile || userData?.profil || userData?.avatar;
      if (ppUrl) {
        try { ppImg = await loadImage(await fetchCardBuffer(ppUrl)); } catch {}
      }
      let logoImg = null;
      try { logoImg = await loadImage(await fetchCardBuffer("https://pomf2.lain.la/f/b5dsjj68.png")); } catch {}

      const canvas = createCanvas(W, H);
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = true;
      const FONT = `"Nunito", "Arial Rounded MT Bold", "Baloo 2", "Quicksand", "Trebuchet MS", sans-serif`;
      ctx.textBaseline = "middle";

      const fitFont = (text, weight, size, maxW, family = FONT) => {
        let s = size;
        ctx.font = `${weight} ${s}px ${family}`;
        while (ctx.measureText(text).width > maxW && s > 10) {
          s -= 1;
          ctx.font = `${weight} ${s}px ${family}`;
        }
        return s;
      };

      const bg = ctx.createLinearGradient(0, HEADER_H, 0, H);
      bg.addColorStop(0, "#D8DBE2");
      bg.addColorStop(1, "#ADB2C0");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = "rgba(90,100,125,0.18)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += 80) { ctx.beginPath(); ctx.moveTo(x, HEADER_H); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = HEADER_H; y <= H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      ctx.fillStyle = "#0B0E1A";
      ctx.fillRect(0, 0, W, HEADER_H);
      ctx.fillStyle = PAGE_COLOR;
      ctx.fillRect(0, HEADER_H - 3, W, 3);

      ctx.textAlign = "left";
      if (logoImg) {
        const scale = Math.min(300 / logoImg.width, 110 / logoImg.height);
        const lw = logoImg.width * scale;
        const lh = logoImg.height * scale;
        ctx.drawImage(logoImg, PAD_X, (HEADER_H - lh) / 2, lw, lh);
      } else {
        ctx.fillStyle = "#FFFFFF";
        fitFont("ARKNIGHTS", 900, 38, 300, `Georgia, "Times New Roman", serif`);
        ctx.fillText("ARKNIGHTS", PAD_X, 75);
      }

      ctx.fillStyle = "#FFFFFF";
      fitFont("Operator Inventory", 900, 32, 330);
      ctx.fillText("Operator Inventory", 360, 56);
      ctx.fillStyle = PAGE_COLOR;
      ctx.fillRect(362, 84, 36, 4);
      ctx.fillStyle = "#9AA3B8";
      fitFont("N E B U L A   D Y N A M I C S", 800, 13, 280);
      ctx.fillText("N E B U L A   D Y N A M I C S", 408, 87);

      let owner = String(ownerName || "User");
      if (owner.length > 14) owner = owner.slice(0, 13) + "…";
      ctx.fillStyle = "#232842";
      ctx.beginPath();
      ctx.arc(742, 72, 28, 0, Math.PI * 2);
      ctx.fill();
      if (ppImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(742, 72, 28, 0, Math.PI * 2);
        ctx.clip();
        const ps = Math.max(56 / ppImg.width, 56 / ppImg.height);
        ctx.drawImage(ppImg, 742 - (ppImg.width * ps) / 2, 72 - (ppImg.height * ps) / 2, ppImg.width * ps, ppImg.height * ps);
        ctx.restore();
      } else {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `900 22px ${FONT}`;
        ctx.textAlign = "center";
        ctx.fillText(owner.charAt(0).toUpperCase(), 742, 74);
        ctx.textAlign = "left";
      }
      ctx.strokeStyle = PAGE_COLOR;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(742, 72, 28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      fitFont(owner, 900, 26, 240);
      ctx.fillText(owner, 784, 56);
      const ownerW = ctx.measureText(owner).width;
      ctx.fillStyle = "#8A93A8";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("#" + (userData?.id ?? userID), 792 + ownerW, 58);
      fitFont("A U T H O R I Z E D   P E R S O N N E L", 800, 12, 300);
      ctx.fillText("A U T H O R I Z E D   P E R S O N N E L", 784, 90);

      ctx.textAlign = "right";
      ctx.fillStyle = "#FFFFFF";
      fitFont("¥ " + fmtNum(totalWorth), 900, 32, 220);
      ctx.fillText("¥ " + fmtNum(totalWorth), 1360, 56);
      ctx.fillStyle = "#9AA3B8";
      ctx.font = `800 12px ${FONT}`;
      ctx.fillText("T O T A L   W O R T H", 1360, 92);

      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(1396, 34); ctx.lineTo(1396, 110); ctx.stroke();
      ctx.font = `900 32px ${FONT}`;
      const pageText = String(page).padStart(2, "0");
      const totalText = String(totalPages).padStart(2, "0");
      ctx.fillStyle = PAGE_COLOR;
      ctx.fillText(totalText, W - PAD_X, 56);
      const totalW = ctx.measureText(totalText).width;
      ctx.fillStyle = "#6B7288";
      ctx.fillText(pageText, W - PAD_X - totalW - 6, 56);
      ctx.fillStyle = "#9AA3B8";
      ctx.font = `800 12px ${FONT}`;
      ctx.fillText("P A G E", W - PAD_X, 92);
      ctx.textAlign = "left";

      if (!pageCards.length) {
        ctx.fillStyle = "#6B7288";
        ctx.font = `italic 700 28px ${FONT}`;
        ctx.textAlign = "center";
        ctx.fillText("Belum ada kartu", W / 2, HEADER_H + 280);
        ctx.textAlign = "left";
        return canvas.toBuffer("image/jpeg", { quality: 0.75 });
      }

      const imgs = await Promise.all(pageCards.map(async (c) => {
        try { return await loadImage(await fetchCardBuffer(c.card || c.profil)); }
        catch { return null; }
      }));

      pageCards.forEach((card, i) => {
        const col = i % COLS;
        const row = Math.floor(i / COLS);
        const x = PAD_X + col * (CELL_W + GAP);
        const y = HEADER_H + 24 + row * (CELL_H + GAP);
        const color = tierColor(card.b);
        const pImg = imgs[i];

        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.75)";
        ctx.shadowBlur = 28;
        ctx.shadowOffsetY = 14;
        ctx.fillStyle = "#000000";
        ctx.fillRect(x, y, CELL_W, CELL_H);
        ctx.restore();
        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 18;
        ctx.strokeStyle = "rgba(255,255,255,0.25)";
        ctx.lineWidth = 1;
        ctx.strokeRect(x, y, CELL_W, CELL_H);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, CELL_W, CELL_H);
        ctx.clip();
        ctx.fillStyle = softColor(color, 0.2);
        ctx.fillRect(x, y, CELL_W, CELL_H);
        const cardBg = ctx.createLinearGradient(x, y, x, y + CELL_H);
        cardBg.addColorStop(0, "rgba(255,255,255,0.28)");
        cardBg.addColorStop(0.5, "rgba(255,255,255,0)");
        cardBg.addColorStop(1, "rgba(0,0,0,0.35)");
        ctx.fillStyle = cardBg;
        ctx.fillRect(x, y, CELL_W, CELL_H);
        if (pImg) {
          const IMG_H = CELL_H - 118;
          const ps = Math.max(CELL_W / pImg.width, IMG_H / pImg.height) * 1.08;
          const dw = pImg.width * ps;
          const dh = pImg.height * ps;
          const { fx, top } = getFocus(pImg);
          let dx = x + CELL_W / 2 - dw * fx;
          let dy = y + IMG_H * 0.05 - dh * top;
          dx = Math.min(x, Math.max(x + CELL_W - dw, dx));
          dy = Math.min(y + 10, Math.max(y + IMG_H - dh, dy));
          ctx.drawImage(pImg, dx, dy, dw, dh);
        }
        ctx.fillStyle = "rgba(0,0,0,0.38)";
        ctx.fillRect(x + CELL_W - 46, y, 46, CELL_H);
        const fade = ctx.createLinearGradient(x, y + CELL_H - 240, x, y + CELL_H);
        fade.addColorStop(0, "rgba(5,5,8,0)");
        fade.addColorStop(0.45, "rgba(5,5,8,0.55)");
        fade.addColorStop(0.72, "rgba(5,5,8,0.92)");
        fade.addColorStop(1, "rgba(5,5,8,0.98)");
        ctx.fillStyle = fade;
        ctx.fillRect(x, y + CELL_H - 240, CELL_W, 240);
        ctx.restore();

        ctx.strokeStyle = "#0A0A0A";
        ctx.lineWidth = 3;
        ctx.strokeRect(x + 1, y + 1, CELL_W - 2, CELL_H - 2);

        const badge = `${card._count} ×`;
        ctx.font = `900 18px ${FONT}`;
        const bw = ctx.measureText(badge).width + 24 + (card._locked > 0 ? 32 : 0);
        ctx.fillStyle = "rgba(0,0,0,0.8)";
        ctx.fillRect(x, y, bw, 32);
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.fillText(badge, x + 12, y + 17);
        if (card._locked > 0) {
          const lx = x + bw - 18, ly = y + 17;
          ctx.strokeStyle = "#FFC93C";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(lx, ly - 4, 5, Math.PI, 0);
          ctx.stroke();
          ctx.fillStyle = "#FFC93C";
          ctx.fillRect(lx - 7, ly - 4, 14, 11);
        }

        ctx.font = `28px sans-serif`;
        ctx.textAlign = "center";
        ctx.shadowColor = "rgba(0,0,0,0.6)";
        ctx.shadowBlur = 4;
        ctx.fillStyle = "#FFFFFF";
        for (let s = 0; s < (card.b || 0); s++) {
          ctx.fillText("★", x + CELL_W - 23, y + 32 + s * 34);
        }
        ctx.shadowBlur = 0;

        ctx.textAlign = "left";
        ctx.fillStyle = "#5A5F6B";
        ctx.font = `800 11px ${FONT}`;
        ctx.fillText("D E S I G N A T I O N", x + 16, y + CELL_H - 92);
        ctx.fillStyle = "#FFFFFF";
        fitFont(String(card.id), 900, 28, CELL_W * 0.55);
        ctx.fillText(String(card.id), x + 16, y + CELL_H - 62);
        ctx.fillStyle = color;
        ctx.fillRect(x + 16, y + CELL_H - 42, 44, 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `900 18px ${FONT}`;
        ctx.fillText(`¥ ${fmtNum(card.harga)}`, x + 16, y + CELL_H - 18);

        ctx.textAlign = "right";
        let nama = card.nama || "???";
        fitFont(nama, 400, 18, CELL_W * 0.5, `Georgia, "Times New Roman", serif`);
        ctx.fillText(nama, x + CELL_W - 16, y + CELL_H - 18);
        ctx.textAlign = "left";
      });

      return canvas.toBuffer("image/jpeg", { quality: 0.75 });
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
      if (jumlah > 10) jumlah = 10;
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
      const grup = new Map();
      for (const h of hasilList) {
        if (!grup.has(h.id)) grup.set(h.id, { ...h, jumlah: 1 });
        else grup.get(h.id).jumlah++;
      }
      const listText = [...grup.values()]
        .sort((a, b) => b.b - a.b)
        .map(h => `*${h.id}* ${h.nama} ${h.jumlah > 1 ? `×${h.jumlah} ` : ""}(★${h.b})`)
        .join("\n");
      const totalNilai = hasilList.reduce((sum, h) => sum + (Number(h.harga) || 0), 0);
      const selisih = totalNilai - totalBiaya;
      const statusText = selisih >= 0
        ? `Utung: *+${selisih.toLocaleString('id-ID')} yen*`
        : `Rugi: *${selisih.toLocaleString('id-ID')} yen*`;
      return reply(
        `*BULK (${jumlah})*\n\n` +
        `${listText}\n\n` +
        `Biaya: *${totalBiaya.toLocaleString('id-ID')} yen*\n` +
        `${statusText}\n` +
        `Yenmu: *${sisaYen.toLocaleString('id-ID')} yen*`
      );
    }

    if (cmd === "inv") {
      const cards = nblData[userID];
      const uniqueCount = new Set(cards.map(c => c.id)).size;
      const totalPages = Math.max(1, Math.ceil(uniqueCount / 10));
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