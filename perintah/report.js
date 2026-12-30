module.exports = {
  hady: {
    nama: "report",
    penulis: "Hady Zen",
    kuldown: 60,
    peran: 0,
    tutor: "<pesan>",
    kategori: "alat"
  },

  Ayanokoji: async function ({ api, event, args, getData }) {
    const { threadID, messageID } = event;
    const reply = (m) => api.sendMessage(m, threadID, messageID);
    const data = getData(event.senderID) || {};
    const nama = `*${(data.nama || "Kiyopon").split(" ")[0]}*`;

    const pesan = args.join(" ");
    if (!pesan) return reply(`Kamu belum memasukkan laporan yang ingin dikirim!`);

    const ID_GC = "120363434243083098@g.us";

    const laporan =
      `# *Laporan*\n\n` +
      `Dari: ${data.nama || "Elvaria User!"}\n` +
      `ID: ${data.id || 0}\n` +
      `Pesan: ${pesan}`;

    await api.sendMessage(laporan, ID_GC);
    return reply(`Laporan kamu berhasil dikirim ke grup admin!`);
  }
};