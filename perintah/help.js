const fs = require('fs/promises');
const path = require('path');

module.exports = {
  hady: {
    nama: "help",
    kategori: "info",
    penulis: "Hady Zen",
    peran: 0,
    kuldown: 10,
    tutor: "<kosong/perintah>"
  },

  Ayanokoji: async function ({ api, event, args }) {
    const { threadID, messageID } = event;
    const folder = path.join(__dirname);
    const files = await fs.readdir(folder);
    const jsFiles = files.filter(f => path.extname(f) === '.js');
    jsFiles.sort();

    const commandList = {};
    const commandInfo = {};

    for (const file of jsFiles) {
      try {
        const filePath = path.join(folder, file);
        delete require.cache[require.resolve(filePath)];
        const cmd = require(filePath);
        if (!cmd.hady?.nama) continue;

        const hady = cmd.hady;
        const namaCmd = hady.nama;
        if (args[0] && args[0].toLowerCase() === namaCmd.toLowerCase()) {
          commandInfo[namaCmd] = hady;
          break;
        }
        const kategori = (hady.kategori || "cmd").toLowerCase();
        if (!commandList[kategori]) commandList[kategori] = [];
        commandList[kategori].push(namaCmd);

      } catch (e) {}
    }
    if (args[0] && commandInfo[args[0].toLowerCase()]) {
      const info = commandInfo[args[0].toLowerCase()];
      return api.sendMessage(
        `*# Info Perintah*\n\n` +
        `• 𝙽𝚊𝚖𝚊: ${info.nama}\n` +
        `• 𝙿𝚎𝚗𝚞𝚕𝚒𝚜: ${info.penulis || "-"}\n` +
        `• 𝙿𝚎𝚛𝚊𝚗: ${info.peran}\n` +
        `• 𝙺𝚞𝚕𝚍𝚘𝚠𝚗: ${info.kuldown} detik\n` +
        `• 𝙷𝚊𝚛𝚐𝚊: ${info.harga ? info.harga + "¥" : "gratis"}\n` +
        `• 𝚃𝚞𝚝𝚘𝚛: ${global.Ayanokoji.awalan}${info.nama} ${info.tutor || "<kosong>"}`,
        threadID, messageID
      );
    } else if (args[0]) {
      return api.sendMessage(`Perintah *${args[0]}* tidak ada.`, threadID, messageID);
    } else {
      const description = `Gunakan ${global.Ayanokoji.awalan}*help <perintah>* untuk informasi lebih lanjut.`;
      let kategoriText = "";
      for (const kategori of Object.keys(commandList).sort()) {
        kategoriText += `*• ${kategori.toUpperCase()}*\n${commandList[kategori].join(', ')}\n\n`;
      }
      const message = `*# Daftar Perintah* \n\n${kategoriText}${description}`;
      api.sendMessage(message, event.senderID);
      api.sendMessage("Cek *DM* kamu untuk melihat daftar perintah.", event.threadID, messageID);
        return;
    }
  }
};
