const path = require("node:path");
const fs = require("node:fs");
const Canvas = require("canvas");

// >>> DIUBAH 3: tiap achievement punya "stat" dan "target" (syarat hanya teks tampilan)
const DAFTAR = [
  { id: 1,  nama: "ECHO",            syarat: "Chat 250x",        bintang: 1, warna: "#C0C0C0", stat: "chat", target: 250 },
  { id: 2,  nama: "THE RIGHT HAND",  syarat: "Chat 2.500x",      bintang: 2, warna: "#0000FF", stat: "chat", target: 2500 },
  { id: 3,  nama: "RAVEN NIGHTFALL", syarat: "Level 10",         bintang: 1, warna: "#C0C0C0", stat: "level", target: 10 },
  { id: 4,  nama: "GENERAL",         syarat: "Level 50",         bintang: 2, warna: "#0000FF", stat: "level", target: 50 },
  { id: 5,  nama: "LEGEND",          syarat: "Level 100",        bintang: 3, warna: "#FFFF00", stat: "level", target: 100 },
  { id: 6,  nama: "BAREFOOT SPIRIT", syarat: "Yen 1.000",       bintang: 3, warna: "#FFFF00", stat: "yen", target: 1000 },
  { id: 7,  nama: "LORD OF RICHES",  syarat: "Yen 12.500",    bintang: 4, warna: "#FF0000", stat: "yen", target: 10000 },
  { id: 8,  nama: "THE SOURCE",      syarat: "Perintah 1000x",    bintang: 2, warna: "#0000FF", stat: "cmd", target: 1000 },
  { id: 9,  nama: "WILD CARD",       syarat: "Gacha 125x",        bintang: 2, warna: "#0000FF", stat: "gacha", target: 125 },
  { id: 10, nama: "IMMORTALITY",     syarat: "Reinkarnasi 100x",   bintang: 3, warna: "#FFFF00", stat: "rein", target: 100 },
  { id: 11, nama: "MAOU",            syarat: "Race Demigod",       bintang: 4, warna: "#FF0000", stat: "race", target: "Demigod" },
  { id: 12, nama: "ASCENSION",       syarat: "Jadi admin bot",   bintang: 5, warna: "#8B0000", stat: "admin", target: true },
  { id: 13, nama: "EL YAPPING",      syarat: "Chat 10.000x",      bintang: 3, warna: "#FFFF00", stat: "chat", target: 10000 },
];

const WARNA = { latar: "#0b1026", kotak: "#182047", garis: "#2a9dff", judul: "#ffd900", teks: "#ffffff", redup: "#5a6a8a" };
const LEBAR = 900, TINGGI_BARIS = 90;
const bintang = a => "★".repeat(a.bintang || 1);

const FILE_ACH = path.join(process.cwd(), "hady-zen", "data", "ach.json");
const FILE_PASANG = path.join(process.cwd(), "hady-zen", "data", "setach.json");

function baca(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return {}; }
}
function simpan(db, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
}

// >>> DIUBAH 4: buka otomatis + notifikasi
const FILE_LAMA = path.join(process.cwd(), "hady-zen", "data", "achievements.json");
const FILE_NOTIF = path.join(process.cwd(), "hady-zen", "data", "notif.json");

const milik = userId => new Set([...(baca(FILE_ACH)[userId] || []), ...(baca(FILE_LAMA)[userId] || [])]);
const rapikan = t => String(t || "").normalize("NFKC").trim().toLowerCase();

function isAdmin(userId) {
  try {
    const { admin } = require("../dyzen");
    const nomor = String(userId).split("@")[0].split(":")[0];
    return admin.includes(nomor) || admin.includes(userId) || admin.includes(String(userId).split("@")[0]);
  } catch { return false; }
}

function terpenuhi(a, userId, data) {
  if (a.stat === "race") return rapikan(data.race) === rapikan(a.target);
  if (a.stat === "admin") return isAdmin(userId);
  return (data[a.stat] || 0) >= a.target;
}

function cek(userId, data) {
  const punya = milik(userId);
  const baru = DAFTAR.filter(a => !punya.has(a.id) && terpenuhi(a, userId, data));
  if (baru.length) {
    baru.forEach(a => punya.add(a.id));
    const db = baca(FILE_ACH);
    db[userId] = [...punya];
    simpan(db, FILE_ACH);
  }
  return punya;
}

async function notif(api, event, data) {
  const punya = cek(event.senderID, data);
  const sudah = new Set(baca(FILE_NOTIF)[event.senderID] || []);
  const baru = DAFTAR.filter(a => punya.has(a.id) && !sudah.has(a.id));
  if (!baru.length) return;
  const teks = baru.map(a => `🎉 ACHIEVEMENT TERBUKA!\n🏆 [${a.id}] ${a.nama} ${bintang(a)}\nPasang: .setach ${a.id}`).join("\n\n");
  await api.sendMessage({ text: teks }, event.threadID, event.messageID);
  const db = baca(FILE_NOTIF);
  db[event.senderID] = [...sudah, ...baru.map(a => a.id)];
  simpan(db, FILE_NOTIF);
}

function pasang(userId, achId, data) {
  const ach = DAFTAR.find(a => a.id === achId);
  if (!ach || !cek(userId, data).has(achId)) return null;
  const db = baca(FILE_PASANG);
  db[userId] = achId;
  simpan(db, FILE_PASANG);
  return ach;
}
// <<< AKHIR DIUBAH 4

// >>> DIUBAH 1: tampilan kartu, 8 achievement per halaman
const PER_HAL = 8;

function ikonPiala(ctx, x, y, warna) {
  ctx.save();
  ctx.strokeStyle = warna;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 13);
  ctx.lineTo(x + 11, y - 13);
  ctx.lineTo(x + 9, y - 1);
  ctx.quadraticCurveTo(x, y + 10, x - 9, y - 1);
  ctx.closePath();
  ctx.moveTo(x - 11, y - 9);
  ctx.quadraticCurveTo(x - 20, y - 5, x - 9, y);
  ctx.moveTo(x + 11, y - 9);
  ctx.quadraticCurveTo(x + 20, y - 5, x + 9, y);
  ctx.moveTo(x, y + 5);
  ctx.lineTo(x, y + 13);
  ctx.moveTo(x - 9, y + 14);
  ctx.lineTo(x + 9, y + 14);
  ctx.stroke();
  ctx.restore();
}

function kartu(ctx, a, x, y, terpasang) {
  const w = 540, h = 195, warna = a.warna || WARNA.judul;
  const kotak = (bx, by, bw, bh, r) => { ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, r); };

  // latar kartu + cahaya sesuai warna
  ctx.save();
  ctx.fillStyle = "#101a2e";
  ctx.shadowColor = warna;
  ctx.shadowBlur = 22;
  kotak(x, y, w, h, 22); ctx.fill();
  ctx.restore();
  ctx.save();
  kotak(x, y, w, h, 22); ctx.clip();
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = warna;
  ctx.fillRect(x, y, w, h);
  ctx.beginPath(); // garis miring
  ctx.moveTo(x + 260, y); ctx.lineTo(x + 305, y);
  ctx.lineTo(x + 225, y + h); ctx.lineTo(x + 180, y + h);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = warna;
  ctx.lineWidth = terpasang ? 5 : 2;
  kotak(x, y, w, h, 22); ctx.stroke();

  // ikon
  ctx.save();
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = warna;
  kotak(x + 20, y + 22, 54, 54, 14); ctx.fill();
  ctx.restore();
  ikonPiala(ctx, x + 47, y + 49, warna);

  // teks
  ctx.textAlign = "left";
  ctx.fillStyle = warna;
  ctx.font = "bold 14px Sans";
  ctx.fillText(`ACHIEVEMENT ${String(a.id).padStart(4, "0")}`, x + 90, y + 38);
  ctx.fillStyle = WARNA.teks;
  ctx.font = "bold 26px Sans";
  ctx.fillText(a.nama, x + 90, y + 70, w - 115);
  ctx.fillStyle = "#9fb0c8";
  ctx.font = "bold 19px Sans";
  ctx.fillText(a.syarat, x + 22, y + 113, w - 44);

  ctx.fillStyle = "rgba(255,255,255,0.1)";
  ctx.fillRect(x + 22, y + 133, w - 44, 1);

  // bintang (dari 5)
  const n = Math.min(a.bintang || 1, 5);
  ctx.font = "28px Sans";
  ctx.fillStyle = warna;
  ctx.fillText("★".repeat(n) + "☆".repeat(5 - n), x + 22, y + 172);

  ctx.textAlign = "right";
  ctx.font = "bold 14px Sans";
  ctx.fillStyle = terpasang ? warna : "#6c7d99";
  ctx.fillText(terpasang ? "TERPASANG" : "COLLECTED", x + w - 22, y + 169);
  ctx.textAlign = "left";
}

function gambar(list, terpasangId, nama, jumlah, hal, totalHal) {
  const W = 1180, H = 1040;
  const canvas = Canvas.createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = WARNA.latar;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "left";
  ctx.fillStyle = WARNA.judul;
  ctx.font = "bold 38px Sans";
  ctx.fillText("ACHIEVEMENT", 34, 62);
  ctx.textAlign = "right";
  ctx.fillStyle = WARNA.teks;
  ctx.font = "bold 24px Sans";
  ctx.fillText(nama, W - 34, 46, 450);
  ctx.fillStyle = "#9fb0c8";
  ctx.font = "18px Sans";
  ctx.fillText(`${jumlah}/${DAFTAR.length} terbuka • Hal ${hal}/${totalHal}`, W - 34, 76);
  ctx.textAlign = "left";

  list.forEach((a, i) => {
    const x = 34 + (i % 2) * 572;
    const y = 115 + Math.floor(i / 2) * 228;
    kartu(ctx, a, x, y, a.id === terpasangId);
  });
  return canvas.toBuffer("image/png");
}
// <<< AKHIR DIUBAH 1

module.exports = {
  hady: {
    nama: "ach",
    penulis: "Carel",
    peran: 0,
    tutor: "| .ach <halaman> | .ach pasang <id> | .ach lepas",
    kuldown: 5,
    kategori: "info"
  },

  terpasang: userId => DAFTAR.find(a => a.id === baca(FILE_PASANG)[userId])?.nama,
  warnaTerpasang: userId => DAFTAR.find(a => a.id === baca(FILE_PASANG)[userId])?.warna,
  jumlah: userId => milik(userId).size,
  cek, notif, pasang, // >>> DIUBAH 5
  bintangTerpasang: userId => { const a = DAFTAR.find(a => a.id === baca(FILE_PASANG)[userId]); return a ? bintang(a) : ""; },

  Ayanokoji: async function ({ api, event, getData }) {
    const args = String(event.body || "").trim().split(/\s+/).slice(1);
    const punya = cek(event.senderID, getData(event.senderID) || {}); // >>> DIUBAH 6

    if (["pasang", "set"].includes((args[0] || "").toLowerCase())) {
      const id = Number(args[1]);
      const ach = DAFTAR.find(a => a.id === id);
      if (!ach) return api.sendMessage({ text: "ID achievement tidak ada. Lihat daftarnya: .ach" }, event.threadID, event.messageID);
      if (!punya.has(ach.id)) return api.sendMessage({ text: `Kamu belum membuka [${ach.id}] ${ach.nama}.\nSyarat: ${ach.syarat}` }, event.threadID, event.messageID);
      const db = baca(FILE_PASANG);
      db[event.senderID] = ach.id;
      simpan(db, FILE_PASANG);
      return api.sendMessage({ text: `🏆 Achievement terpasang: [${ach.id}] ${ach.nama} ${bintang(ach)}` }, event.threadID, event.messageID);
    }

    if ((args[0] || "").toLowerCase() === "lepas") {
      const db = baca(FILE_PASANG);
      delete db[event.senderID];
      simpan(db, FILE_PASANG);
      return api.sendMessage({ text: "Achievement dilepas." }, event.threadID, event.messageID);
    }

    const list = DAFTAR.filter(a => punya.has(a.id))
      .sort((a, b) => (b.bintang || 1) - (a.bintang || 1) || a.id - b.id);
    if (!list.length) {
      return api.sendMessage({ text: "Kamu belum punya achievement." }, event.threadID, event.messageID);
    }
    const data = getData(event.senderID) || {};
    const terpasangId = baca(FILE_PASANG)[event.senderID];
    const dir = path.join(process.cwd(), "hady-zen", "assets", "cache");
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `ach_${event.senderID}_${Date.now()}.png`);
    // >>> DIUBAH 2: halaman (.ach 2)
    const totalHal = Math.ceil(list.length / PER_HAL);
    const hal = Math.min(Math.max(Math.floor(Number(args[0])) || 1, 1), totalHal);
    const isi = list.slice((hal - 1) * PER_HAL, hal * PER_HAL);
    fs.writeFileSync(file, gambar(isi, terpasangId, data.nama || "Player", list.length, hal, totalHal));
    // <<< AKHIR DIUBAH 2
    try {
      await api.sendMessage({
        image: { url: file },
        caption: "Halaman: .ach <nomor>\nPasang: .ach pasang <id>\nLepas: .ach lepas"
      }, event.threadID, event.messageID);
    } finally { setTimeout(() => { try { fs.unlinkSync(file); } catch {} }, 10000); }
  }
};