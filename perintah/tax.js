const path = require("node:path");
const fs = require("node:fs");

const BASE_DIR = path.join(process.cwd(), "hady-zen");
const SAHAM_PATH = path.join(BASE_DIR, "saham.json");
const BA_PATH = path.join(BASE_DIR, "ba.json");
const ARKN_PATH = path.join(BASE_DIR, "arkn.json");

function loadJson(file) {
  try {
    if (!fs.existsSync(file)) return {};
    return JSON.parse(fs.readFileSync(file, "utf8") || "{}");
  } catch { return {}; }
}

function fmtYen(n) {
  return "¥" + Math.round(Number(n) || 0).toLocaleString("id-ID");
}

function tarifPajak(nilaiBersih) {
  if (nilaiBersih <= 0) return 0;
  return 1;
}

function totalHargaItem(data, userID) {
  const items = Array.isArray(data[userID]) ? data[userID] : [];
  return items.reduce((s, item) => s + (Number(item?.harga) || 0), 0);
}

module.exports = {
  hady: {
    nama: "tax",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "",
    kategori: "info"
  },
  Ayanokoji: async function ({ api, event, getData }) {
    const userID = event.senderID;

    const yen = Number(getData(userID)?.yen || 0) || 0;

    const totalItem =
      totalHargaItem(loadJson(BA_PATH), userID) +
      totalHargaItem(loadJson(ARKN_PATH), userID);

    const saham = loadJson(SAHAM_PATH);
    const pf = saham[userID] || {};
    const totalSaham = Object.values(pf).reduce((s, hold) => {
      if (!hold) return s;
      if (hold.modal !== undefined) return s + (Number(hold.modal) || 0);
      return s + (Number(hold.amount) || 0) * (Number(hold.avg) || 0);
    }, 0);

    const nilaiBersih = yen + totalItem + totalSaham;
    const tarif = tarifPajak(nilaiBersih);

    const teks =
      `# 𝗥𝗶𝗻𝗴𝗸𝗮𝘀𝗮𝗻 𝗣𝗮𝗷𝗮𝗸\n\n` +
      `• 𝗡𝗶𝗹𝗮𝗶 𝗕𝗲𝗿𝘀𝗶𝗵: ${fmtYen(nilaiBersih)}\n` +
      `• 𝗬𝗲𝗻: ${fmtYen(yen)}\n` +
      `• 𝗜𝘁𝗲𝗺: ${fmtYen(totalItem)}\n` +
      `• 𝗦𝗮𝗵𝗮𝗺: ${fmtYen(totalSaham)}\n` +
      `• 𝗧𝗮𝗿𝗶𝗳 𝗣𝗮𝗷𝗮𝗸: ${tarif.toFixed(2)}%`;

    return api.sendMessage(teks, event.threadID, event.messageID);
  }
};