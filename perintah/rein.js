if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map()

const CONFIG = { durasiSesi: 60 * 1000, minLv: 5 }

const races = [
  { name: "Demigod", rate: 0.01 },
  { name: "Angel", rate: 2.8 },
  { name: "Demon", rate: 3.3 },
  { name: "Giant", rate: 7.5 },
  { name: "Dragonoid", rate: 12 },
  { name: "Wild Spirit", rate: 18.4 },
  { name: "Golem", rate: 24 },
  { name: "Ogre", rate: 26.2 },
  { name: "Avian", rate: 26.3 },
  { name: "Terran", rate: 26.7 },
  { name: "Piscisian", rate: 27 },
  { name: "Dwarf", rate: 58 },
  { name: "Orc", rate: 66.8 },
  { name: "Human", rate: 75.2 },
  { name: "Goblin", rate: 86.3 }
]

function rollRace() {
  for (const race of races) {
    if (Math.random() * 100 < race.rate) return race
  }
  return races[races.length - 1]
}

module.exports = {
  hady: {
    nama: "rein",
    penulis: "Hady Zen",
    kuldown: 10,
    peran: 0,
    tutor: "",
    kategori: "alat"
  },
  Ayanokoji: async function ({ api, event, getData, setUser }) {
    const userData = getData(event.senderID)
    const lvSekarang = userData?.lv ?? userData?.level ?? 1
    const raceSekarang = userData?.race || "Belum ada"

    if (lvSekarang < CONFIG.minLv) {
      return api.sendMessage(
        `Kamu belum bisa rein, minimal level *${CONFIG.minLv}*. Level kamu sekarang *${lvSekarang}*.`,
        event.threadID,
        event.messageID
      )
    }

    const teks =
      `*Reincarnation?*\n` +
      `Race: *${raceSekarang}* • Lv: *${lvSekarang}*\n` +
      `Level akan reset ke *1* dan race di-roll ulang.\n` +
      `Reply *yes* untuk lanjut, *no* untuk batal.`

    const info = await api.sendMessage(teks, event.threadID, event.messageID)
    const msgID = info?.key?.id
    if (!msgID) return

    const timeoutId = setTimeout(() => global.KiyotakaHandlers.delete(msgID), CONFIG.durasiSesi)
    global.KiyotakaHandlers.set(msgID, {
      owner: event.senderID,
      expires: Date.now() + CONFIG.durasiSesi,
      timeoutId: timeoutId,
      fn: async ({ api, event, text }) => {
        const jawaban = (text || "").trim().toLowerCase()

        if (jawaban === "no" || jawaban === "tidak" || jawaban === "batal") {
          api.sendMessage(`Rein dibatalkan.`, event.threadID, event.messageID)
          return true
        }

        if (jawaban !== "yes" && jawaban !== "ya") {
          api.sendMessage(`Reply *yes* untuk lanjut, *no* untuk batal.`, event.threadID, event.messageID)
          return false
        }

        const race = rollRace()
        if (!userData.rein) { setUser(event.senderID, "rein", 0) }
        setUser(event.senderID, "race", race.name)
        setUser(event.senderID, "level", 1)
        setUser(event.senderID, "rein", userData.rein + 1)
        setUser(event.senderID, "exp", 0)

        api.sendMessage(
          `Rein berhasil, kamu jadi *${race.name}* (${race.rate}%), level reset ke *1*.`,
          event.threadID,
          event.messageID
        )
        return true
      }
    })
  }
}