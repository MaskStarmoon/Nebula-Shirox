const path = require("node:path");
const fs = require("node:fs");
const Canvas = require("canvas");

// =====[STRUKTUR EVOLUSI: race:]====
const EVOLUSI = {
  "Goblin": [
    ["Hobgoblin", "Goblin King", "Goblin God Emperor", "Goblin Creator"],
    ["Goblin Assassin", "Night Stalker", "Shadow Sovereign", "Void Shadow"],
  ],
  "Human": [
    ["High Human", "Saint", "Divine Saint", "God of Light"],
    ["Hero", "Divine Hero", "God Slayer Hero", "Hero of Creation"],
  ],
  "Orc": [
    ["High Orc", "Orc Lord", "Orc War Emperor", "Orc Primordial"],
    ["Berserker", "War God", "Primordial War God", "War Itself"],
  ],
  "Dwarf": [
    ["Elder Dwarf", "Rune King", "Rune God", "Rune of Creation"],
    ["Master Smith", "Forge God", "Creator of Weapons", "God of Creation"],
  ],
  "Piscisian": [
    ["Leviathan Kin", "Sea Emperor", "Ocean God Leviathan", "Primordial Ocean"],
    ["Siren", "Abyss Queen", "Abyss Goddess", "Mother of Abyss"],
  ],
  "Terran": [
    ["Gaia Terran", "Earth Sovereign", "Gaia Incarnate", "Planet Itself"],
    ["Nature Guardian", "World Tree", "Yggdrasil", "Tree of All Worlds"],
  ],
  "Avian": [
    ["Sky Lord", "Phoenix", "Eternal Phoenix God", "Sun Phoenix"],
    ["Storm Wing", "Thunder Lord", "Storm God Emperor", "Sky Itself"],
  ],
  "Ogre": [
    ["Kijin", "Oni King", "Oni God Emperor", "Oni Primordial"],
    ["Blood Ogre", "Asura", "Asura God of Destruction", "Destruction Itself"],
  ],
  "Golem": [
    ["Ancient Golem", "Titan Core", "Primordial Titan", "First Titan"],
    ["Crystal Golem", "Diamond Colossus", "Eternal Colossus", "Unbreakable World"],
  ],
  "Wild Spirit": [
    ["Great Spirit", "Spirit King", "Spirit God", "Origin Spirit"],
    ["Elemental", "Elemental King", "Elemental God Emperor", "All Elements"],
  ],
  "Dragonoid": [
    ["True Dragonoid", "Dragon Emperor", "True Dragon God", "Dragon of Creation"],
    ["Shadow Drake", "Void Dragon", "Void Dragon God", "Void Itself"],
  ],
  "Giant": [
    ["Titan", "World Titan", "Atlas, Bearer of Worlds", "Bearer of Universe"],
    ["Frost Giant", "Jotun King", "Jotun God Emperor", "First Jotun"],
  ],
  "Demon": [
    ["Demon Lord", "Primordial Demon", "Demon God", "Origin Demon"],
    ["Vampire", "Vampire Lord", "Vampire God Ancestor", "First Vampire"],
  ],
  "Angel": [
    ["Archangel", "Seraph", "Seraphim God", "Voice of God"],
    ["Fallen Angel", "Lucifer", "Lucifer, Fallen God Emperor", "Lucifer, King of Hell"],
  ],
}
// jeda setelah mencoba evo mas hady
const JEDA_EVO = 60 * 60 * 1000; // 1 mnt
const FILE_JEDA = path.join(process.cwd(), "hady-zen", "data", "evocd.json");

// potongan level
const POTONG = 0.50;
async function simpanLevel(setUser, userId, levelBaru) {
  await setUser(userId, "level", levelBaru);
  return true;
}

const TAHAP = [
  { level: 15,  peluang: 80,  warna: "#0000FF", isi: "#0d2147" },
  { level: 50,  peluang: 65,  warna: "#800080", isi: "#26104a" },
  { level: 100, peluang: 45, warna: "#FFFF00", isi: "#332a05" },
  { level: 150, peluang: 30, warna: "#FF0000", isi: "#3d0814" },
];

const FILE = path.join(process.cwd(), "hady-zen", "data", "evo.json");
const baca = () => fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : {};
const cariRace = nama => {
  const n = String(nama).normalize("NFKC").trim().toLowerCase();
  return [...Object.keys(EVOLUSI), "Demigod"].find(r => r.toLowerCase() === n);
};

function hasil(userId, raceAsal) {
  const e = baca()[userId];
  return e && e.asal === cariRace(raceAsal || "Human") ? e.hasil : null;
}

// ===== TAMPILAN GAMBAR =====
const WARNA = { latar: "#0b1026", kotak: "#182047", aktif: "#b8860b", garis: "#2a9dff", teks: "#ffffff" };
function gambar(races, raceku, tahapku, jalurku) {
  const W = 1300, ATAS = 80, BLOK = 146;
  const tinggi = ATAS + races.length * BLOK + 10;
  const canvas = Canvas.createCanvas(W, tinggi);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = WARNA.latar;
  ctx.fillRect(0, 0, W, tinggi);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const kotakX = i => 215 + i * 270; // posisi kolom tiap tahap
  const kotak = (x, y, w, h, isi, garis, aktif) => {
    ctx.fillStyle = isi;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = aktif ? "#ffffff" : garis;
    ctx.lineWidth = aktif ? 6 : 2;
    ctx.strokeRect(x, y, w, h);
  };
  const tulis = (teks, x, y, font, maks) => {
    ctx.fillStyle = WARNA.teks;
    ctx.font = font;
    ctx.fillText(teks, x, y, maks);
  };
  const garis = (x1, y1, x2, y2, warna) => {
    ctx.strokeStyle = warna;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  // judul kolom
  kotak(20, 20, 155, 40, WARNA.kotak, WARNA.garis);
  tulis("RAS", 97, 40, "bold 18px Sans", 140);
  TAHAP.forEach((t, i) => {
    kotak(kotakX(i), 20, 240, 40, t.isi, t.warna);
    tulis(`Lv ${t.level} - ${t.peluang}%`, kotakX(i) + 120, 40, "bold 18px Sans", 225);
  });

  races.forEach((race, r) => {
    const atas = ATAS + r * BLOK;
    const tengah = atas + 63;
    const milikku = race === raceku;
    kotak(20, tengah - 22, 155, 44, WARNA.kotak, WARNA.garis, milikku && tahapku === 0);
    tulis(race, 97, tengah, "bold 20px Sans", 140);
    EVOLUSI[race].forEach((jalur, j) => {
      const y = atas + j * 66;
      jalur.forEach((nama, i) => {
        const t = TAHAP[i], x = kotakX(i);
        if (i) garis(x - 30, y + 30, x, y + 30, t.warna);
        else garis(175, tengah, x, y + 30, t.warna);
        kotak(x, y, 240, 60, t.isi, t.warna, milikku && j === jalurku && tahapku === i + 1);
        tulis(nama, x + 120, y + 22, "bold 18px Sans", 228);
        tulis(`Lv ${t.level} - ${t.peluang}%`, x + 120, y + 45, "14px Sans", 228);
      });
    });
  });
  return canvas.toBuffer("image/png");
}
async function kirimGambar(api, event, buffer, caption) {
  const dir = path.join(process.cwd(), "hady-zen", "assets", "cache");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `evo_${event.senderID}_${Date.now()}.png`);
  fs.writeFileSync(file, buffer);
  try { await api.sendMessage({ image: { url: file }, caption }, event.threadID, event.messageID); }
  finally { setTimeout(() => { try { fs.unlinkSync(file); } catch {} }, 10000); }
}

module.exports = {
  hady: {
    nama: "evo",
    penulis: "Carel",
    peran: 0,
    tutor: "| .evo <race>",
    kuldown: 10,
    kategori: "info"
  },

  hasil,

  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const kirim = text => api.sendMessage({ text }, event.threadID, event.messageID);
    const data = getData(event.senderID) || {};
    const race = cariRace(data.race || "Human");
    const level = data.level || 1;
    const teks = String(event.body || (args || []).join(" ")).trim();
    const perintah = teks.replace(/^\.?evo\b/i, "").trim().toLowerCase();

    const db = baca();
    const e = db[event.senderID];
    const tahap = e && e.asal === race ? (e.tahap || 1) : 0;
    let jalur = tahap ? (e.jalur || 0) : -1;
      
    const dicari = perintah && perintah !== "info" ? cariRace(perintah) : null;
    if (perintah && perintah !== "info") {
    if (!dicari) return kirim(`❌ Race "${perintah}" tidak ada.`);
      if (dicari === "Demigod") return kirim("👑 Demigod tidak punya jalur evolusi.");
      return kirimGambar(api, event, gambar([dicari], race, tahap, jalur), `Jalur evolusi ${dicari}`);
    }
    if (!race) return kirim(`❌ Race "${data.race}" tidak ada di daftar.`);
    if (race === "Demigod") return kirim("👑 Demigod sudah di puncak, tidak bisa evolusi.");
    if (perintah === "info") {
      return kirimGambar(api, event, gambar([race], race, tahap, jalur), `Evolusi ${race}`);
    }
    if (tahap >= TAHAP.length) 
       return kirim(`✨ Kamu sudah di evolusi tertinggi: ${e.hasil}.`);
    if (!tahap) jalur = Math.random() < 0.5 ? 0 : 1;
    const dari = tahap ? EVOLUSI[race][jalur][tahap - 1] : race;
    const tujuan = EVOLUSI[race][jalur][tahap];
    const { level: minLevel, peluang } = TAHAP[tahap];
    if (level < minLevel) {
      return kirim(`🔒 ${dari} ➜ ${tahap ? tujuan : "???"}\nButuh level ${minLevel} (levelmu ${level}).\nPeluang: ${peluang}%`);
    }
    const jeda = fs.existsSync(FILE_JEDA) ? JSON.parse(fs.readFileSync(FILE_JEDA, "utf8")) : {};
    const sisa = (jeda[event.senderID] || 0) - Date.now();
    if (sisa > 0) {
      const menit = Math.ceil(sisa / 60000);
      return kirim(`⏳ Tunggu ${menit} menit lagi untuk mencoba evolusi.`);
    }
    jeda[event.senderID] = Date.now() + JEDA_EVO;
    fs.mkdirSync(path.dirname(FILE_JEDA), { recursive: true });
    fs.writeFileSync(FILE_JEDA, JSON.stringify(jeda));
      if (Math.random() * 100 >= peluang) {
      const levelGagal = Math.max(1, Math.floor(level * (1 - POTONG)));
      await simpanLevel(setUser, event.senderID, levelGagal);
      return kirim(`💥 EVOLUSI GAGAL\n${dari} ➜ ${tahap ? tujuan : "???"}\nPeluang: ${peluang}%\nLevel: ${level} ➜ ${levelGagal}`);
    }
      
    db[event.senderID] = { asal: race, hasil: tujuan, tahap: tahap + 1, jalur }; 
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
    const levelBaru = Math.max(1, Math.floor(level * (1 - POTONG)));
    const tersimpan = await simpanLevel(setUser,event.senderID, levelBaru);
    const info = tersimpan ? `Level: ${level} ➜ ${levelBaru}` : "(Potongan level belum aktif)";
    await kirim(`🎉 EVOLUSI BERHASIL!\n${dari} ➜ ${tujuan}\nPeluang: ${peluang}%\n${info}`);
  }
};
