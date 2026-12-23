module.exports = {
  hady: {
    nama: "nya",
    penulis: "Saveng Fox",
    kuldown: 5,
    peran: 0,
    tutor: "nya.",
    kategori: "info"
  },
  Ayanokoji: async function ({ api, event }) {
    return api.sendMessage("nya.", event.threadID, event.messageID);
  }
};
