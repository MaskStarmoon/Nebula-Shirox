module.exports = {
  hady: {
    nama: "set",
    penulis: "Hady Zen",
    kuldown: 5,
    peran: 2,
    tutor: "<yen/level/title> <tag/reply> <jumlah/title>",
    kategori: "alat",
    harga: 0
  },
  Ayanokoji: async function ({ api, event, args, getData, setUser }) {
    const tipe = args[0]?.toLowerCase()

    if (!["yen", "level", "title"].includes(tipe)) {
      return api.sendMessage(
        "Contoh: *.set yen @hady 1000*, *.set level @hady 50*, atau *.set title @hady Raja Iblis*\nBisa juga balas chat dia pakai *.set title Raja Iblis*",
        event.threadID,
        event.messageID
      )
    }

    function cariMentionedJid(obj, depth = 0) {
      if (!obj || typeof obj !== "object" || depth > 5) return null
      if (Array.isArray(obj.mentionedJid) && obj.mentionedJid.length > 0) return obj.mentionedJid[0]
      if (Array.isArray(obj.mentionedJids) && obj.mentionedJids.length > 0) return obj.mentionedJids[0]
      if (Array.isArray(obj.mentions) && obj.mentions.length > 0) {
        const m = obj.mentions[0]
        return typeof m === "string" ? m : (m.id || m.jid || m)
      }
      for (const k in obj) {
        const r = cariMentionedJid(obj[k], depth + 1)
        if (r) return r
      }
      return null
    }

    const isReply = event.isReply && event.repliedSender
    let targetID = isReply ? event.repliedSender : cariMentionedJid(event)

    let targetData = targetID ? getData(targetID) : null
    let realTargetID = targetID

    if (!targetData && !targetID) {
      const tagNama = (tipe === "title" ? args[1] : args.slice(1, -1).join(" "))?.replace(/^@/, "").trim()
      if (tagNama) {
        const all = getData()
        for (const id in all) {
          const dbNama = String(all[id].nama || "").toLowerCase()
          if (dbNama === tagNama.toLowerCase() || dbNama.includes(tagNama.toLowerCase()) || tagNama.toLowerCase().includes(dbNama)) {
            if (dbNama.length >= 3) {
              targetData = all[id]
              realTargetID = id
              break
            }
          }
        }
      }
    }

    if (!targetData || !realTargetID) {
      return api.sendMessage("*Tag* atau *balas pesan* orangnya, contoh: *.set title @hady Raja Iblis* atau balas chat dia pakai *.set title Raja Iblis*", event.threadID, event.messageID)
    }

    if (tipe === "title") {
      const title = (isReply ? args.slice(1) : args.slice(2)).join(" ").trim() || "";
      const titleLama = targetData.title || "Belum ada"
      setUser(realTargetID, "title", title)
      return api.sendMessage(
        `Title *${targetData.nama}* diubah dari *${titleLama}* jadi *${title}*.`,
        event.threadID,
        event.messageID
      )
    }

    const jumlah = parseInt(args[args.length - 1], 10)
    if (isNaN(jumlah)) {
      return api.sendMessage("Jumlah harus angka valid, contoh *.set yen @hady 1000*.", event.threadID, event.messageID)
    }

    if (tipe === "yen") {
      if (jumlah < 0) {
        return api.sendMessage("Yen tidak bisa minus.", event.threadID, event.messageID)
      }
      const yenLama = targetData.yen || 0
      setUser(realTargetID, "yen", jumlah)
      return api.sendMessage(
        `Yen *${targetData.nama}* diubah dari *${yenLama}¥* jadi *${jumlah}¥*.`,
        event.threadID,
        event.messageID
      )
    }

    if (jumlah < 1 || jumlah > 100) {
      return api.sendMessage("Level harus antara *1* sampai *100*.", event.threadID, event.messageID)
    }

    const levelLama = targetData.level ?? 1
    setUser(realTargetID, "level", jumlah)

    return api.sendMessage(
      `Level *${targetData.nama}* diubah dari *${levelLama}* jadi *${jumlah}*.`,
      event.threadID,
      event.messageID
    )
  }
}