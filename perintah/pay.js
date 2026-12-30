module.exports = {
  hady: {
    nama: "pay",
    penulis: "Hady Zen",
    kuldown: 30,
    peran: 0,
    tutor: "<id> <jumlah>",
    kategori: "game",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const senderID = event.senderID;
    const senderData = getData(senderID);

    const targetFakeID = parseInt(args[0], 10);
    const duit = parseInt(args[1], 10);

    if (isNaN(targetFakeID) || targetFakeID <= 0) {
      return api.sendMessage("Masukin ID tujuan, contoh: *.pay 2 10*", event.threadID, event.messageID);
    }

    if (isNaN(duit) || duit <= 0) {
      return api.sendMessage("Jumlah yen harus angka valid, contoh: *.pay 2 10*", event.threadID, event.messageID);
    }

    const all = getData();
    let realTargetID = null;
    let targetData = null;

    for (const id in all) {
      if (Number(all[id].id) === targetFakeID) {
        realTargetID = id;
        targetData = all[id];
        break;
      }
    }

    if (!targetData || !realTargetID) {
      return api.sendMessage(`ID *#${targetFakeID}* gak ketemu.`, event.threadID, event.messageID);
    }

    if (String(realTargetID) === String(senderID) || Number(senderData?.id) === targetFakeID) {
      return api.sendMessage("Kamu tidak bisa mengirim yen ke diri sendiri.", event.threadID, event.messageID);
    }

    if (!senderData || (senderData.yen || 0) < duit) {
      return api.sendMessage(`Saldo kamu gak cukup, kamu cuma punya *${(senderData?.yen || 0).toLocaleString("id-ID")} yen*.`, event.threadID, event.messageID);
    }

    setUser(senderID, "yen", senderData.yen - duit);
    setUser(realTargetID, "yen", (targetData.yen || 0) + duit);

    api.sendMessage(`*${senderData.nama}* (#${senderData.id}) transfer *${duit.toLocaleString("id-ID")}¥* ke akun kamu.`, realTargetID);
    return api.sendMessage(`Berhasil transfer *${duit.toLocaleString("id-ID")}¥* ke *${targetData.nama}* (#${targetData.id}).`, event.threadID, event.messageID);
  }
};