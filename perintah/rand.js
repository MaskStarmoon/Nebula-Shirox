
module.exports = {
  hady: {
    nama: "rand",
    penulis: "Hady Zen",
    kuldown: 8,
    peran: 0,
    tutor: "<pilihan>, <pilihan>",
    kategori: "fun"
  },

  Ayanokoji: async function ({ api, event, args }) {

    const hadi = args.join(" ");

    if (!hadi.includes(",")) {

      return api.sendMessage(
        "Berikan setidaknya dua pilihan.",
        event.threadID,
        event.messageID
      );

    }
    

    const itsuki = hadi
      .split(",")
      .map(x => x.trim())
      .filter(x => x);

    const rand = Math.floor(
      Math.random() * itsuki.length
    );

    api.sendMessage(
      `Saya lebih memilih ${itsuki[rand]}`,
      event.threadID,
      event.messageID
    );

  }
};