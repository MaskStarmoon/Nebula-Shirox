module.exports = {
  hady: {
    nama: "race",
    penulis: "Hady Zen",
    kuldown: 20,
    peran: 0,
    tutor: "",
    kategori: "info"
  },

  Ayanokoji: async function ({ api, event }) {
    const teks =
      `# 𝗥𝗮𝗰𝗲 𝗟𝗶𝘀𝘁\n` +
      `\n` +
      `- 𝗚𝗼𝗯𝗹𝗶𝗻: 86.3%\n` +
      `- 𝗛𝘂𝗺𝗮𝗻: 75.2%\n` +
      `- 𝗢𝗿𝗰: 66.8%\n` +
      `- 𝗗𝘄𝗮𝗿𝗳: 58%\n` +
      `- 𝗣𝗶𝘀𝗰𝗶𝘀𝗶𝗮𝗻: 27%\n` +
      `- 𝗧𝗲𝗿𝗿𝗮𝗻: 26.7%\n` +
      `- 𝗔𝘃𝗶𝗮𝗻: 26.3%\n` +
      `- 𝗢𝗴𝗿𝗲: 26.2%\n` +
      `- 𝗚𝗼𝗹𝗲𝗺: 24%\n` +
      `- 𝗪𝗶𝗹𝗱 𝗦𝗽𝗶𝗿𝗶𝘁: 18.4%\n` +
      `- 𝗗𝗿𝗮𝗴𝗼𝗻𝗼𝗶𝗱: 12%\n` +
      `- 𝗚𝗶𝗮𝗻𝘁: 7.5%\n` +
      `- 𝗗𝗲𝗺𝗼𝗻: 3.3%\n` +
      `- 𝗔𝗻𝗴𝗲𝗹: 2.8%\n` +
      `- 𝗗𝗲𝗺𝗶𝗴𝗼𝗱: 0.01%`

    return api.sendMessage(teks, event.threadID, event.messageID)
  }
}