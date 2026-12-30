/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */

const express = require('express');
const app = express();
const { logo, ayanokoji } = require('./hady-zen/log');
const fs = require("node:fs");
const path = require("node:path");
const axios = require("axios");
const { DyAI } = require('./hady-zen/kiyoponAI');
const { version } = require('./package');
const { awalan, nama, admin, warna, maintain, chatdm, imgbbkey, setting, nomorBot, firebase,  game } = require('./dyzen');
const sharp = require('sharp');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegPath = require('ffmpeg-static');
ffmpeg.setFfmpegPath(ffmpegPath);
const { kuldown } = require('./hady-zen/kuldown');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, downloadContentFromMessage } = require("@whiskeysockets/baileys");

const kiyopon = logo.ayanokoji;
global.Ayanokoji = { awalan: awalan, nama: nama, warna: warna, admin: admin, logo: logo, imgbbkey: imgbbkey, firebase: firebase,  game: game };
if (!global.KiyotakaHandlers) global.KiyotakaHandlers = new Map();

//DATA AYANOKOJI 

let data = {};
const DB_PATH = path.join('hady-zen', 'kiyopon.db');
if (fs.existsSync(DB_PATH)) {
    data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

const DEFAULT_USER = {
    "nama": "Elfaria User!",
    "yen": 0,
    "exp": 0,
    "level": 1,
    "chat": 0,
    "pp": "",
    "bg": "",
    "title": "",
    "flag": "jp",
    "daily": null,
    "gacha": 0,
    "race": "Human",
    "cmd": 0,
    "ach": "",
    "allach": 0,
    "rein": 0,
    "taks": "",
    "id": 0,
    "vanity": "",
    "lovers": "",
    "tf": 70,
    "rps": 0,
    "sdx": 0,
    "chess": 0
};

function simpan() {
    fs.writeFile(DB_PATH, JSON.stringify(data, null, 2), (err) => {
        if (err) {
            console.log(logo.error + "Terjadi kesalahan pada db: ", err);
        }
    });
}

function getNextId() {
    let max = 0;
    for (const id in data) {
        const n = Number(data[id]?.id) || 0;
        if (n > max) max = n;
    }
    return max + 1;
}

function migrateData() {
    let berubah = false;
    for (const id in data) {
        for (const key in DEFAULT_USER) {
            if (data[id][key] === undefined) {
                data[id][key] = DEFAULT_USER[key];
                berubah = true;
                console.log(ayanokoji('database') + `${id} ditambah field baru: ${key} = ${DEFAULT_USER[key]}`);
            }
        }
        if (!data[id].id) {
            data[id].id = getNextId();
            berubah = true;
            console.log(ayanokoji('database') + `${id} dikasih id baru: ${data[id].id}`);
        }
    }
    if (berubah) simpan();
}

function addData(id) {
    if (!data[id]) {
        data[id] = { ...DEFAULT_USER, id: getNextId() };
        console.log(ayanokoji('database') + `${id} pengguna baru. id = ${data[id].id}`);
        simpan();
    } else {
        let kurang = false;
        for (const key in DEFAULT_USER) {
            if (data[id][key] === undefined) {
                data[id][key] = DEFAULT_USER[key];
                kurang = true;
            }
        }
        if (!data[id].id) {
            data[id].id = getNextId();
            kurang = true;
        }
        if (kurang) simpan();
    }
}

function setUser(id, item, value) {
    if (!data[id]) return;
    const stringItem = ["nama", "pp", "bg", "title", "flag", "daily", "race", "ach", "taks", "vanity", "lovers"];
    const numberItem = ["yen", "exp", "level", "chat", "gacha", "cmd", "allach", "id", "rein", "tf", "rps", "sdx", "chess"];
    if (stringItem.includes(item)) {
        data[id][item] = value;
    } else if (numberItem.includes(item)) {
        if (typeof value !== "number") return;
        data[id][item] = value;
    } else {
        return;
    }
    simpan();
}

function getData(id) {
    if (id && data[id]) {
        for (const key in DEFAULT_USER) {
            if (data[id][key] === undefined) data[id][key] = DEFAULT_USER[key];
        }
        if (!data[id].id) {
            data[id].id = getNextId();
            simpan();
        }
    }
    return data[id] || data;
}

//LOG AYANOKOJI
console.log(kiyopon);
console.log(logo.info + `Versi ${version}`);
console.log(logo.info + `Awalan ${awalan}`);
console.log(logo.info + `Admin ${admin}`);
fs.readdir('./perintah', (err, files) => {
 const shadow = files.map(file => path.parse(file).name);
 console.log(ayanokoji('perintah') + `${shadow}.`);
});
migrateData();

let isReconnecting = false;
let pairingDone = false;
const silentLogger = { level: 'silent', info:()=>{}, error:()=>{}, warn:()=>{}, debug:()=>{}, trace:()=>{}, fatal:()=>{}, child:()=>silentLogger };

// LOGIN AYANOKOJI 
async function hadyBot() {
    if (isReconnecting) return;
    isReconnecting = true;
    const { version } = await fetchLatestBaileysVersion();
    const { state, saveCreds } = await useMultiFileAuthState('./hady-zen/session');

    const sock = makeWASocket({
        version,
        printQRInTerminal: false,
        auth: state,
        logger: silentLogger,
        browser: ["Ubuntu", "Chrome", "20.0.04"],
        syncFullHistory: false,
        shouldSyncHistoryMessages: false,
        keepAliveIntervalMs: 30000,
        connectTimeoutMs: 60000,
    });
    sock.ev.on('creds.update', saveCreds);
    if (!sock.authState.creds.registered && !pairingDone) {
        pairingDone = true;
        await new Promise(r => setTimeout(r, 2000));
        try {
            let code = await sock.requestPairingCode(nomorBot.replace(/[^0-9]/g, ''));
            code = code?.match(/.{1,4}/g)?.join('-');
            console.log(logo.proses + `Kode Pairing: ${code}`);
            console.log(logo.info + `Host tidak akan mati, santai masukin kodenya...`);
        } catch (e) {
            console.log(logo.error + 'Gagal meminta kode: ', e.message);
            pairingDone = false;
        }
    }

// API AYANOKOJI 
let event_global = null;
const api = {
    sendMessage: async (teks, threadID, messageID) => {
        const quotedMsg = event_global && event_global.messageID === messageID ? event_global : null;
        const options = {};
        if (quotedMsg) options.quoted = { key: quotedMsg.key, message: quotedMsg.message };
        if (typeof teks === 'object') return await sock.sendMessage(threadID, teks, options);
        return await sock.sendMessage(threadID, { text: teks }, options);
    },
    sendImage: async (bufferOrPath, caption, threadID, messageID) => {
    if (typeof caption === 'string' && (caption.endsWith('@s.whatsapp.net') || caption.endsWith('@g.us') || caption.endsWith('@lid'))) {
        messageID = threadID;
        threadID = caption;
        caption = "";
    }
    if (typeof caption !== 'string') {
        caption = "";
    }
    let quoted = undefined;
    if (threadID && !threadID.endsWith('@lid') && event_global && event_global.messageID === messageID) {
        quoted = { key: event_global.key, message: event_global.message };
    }
    let data = bufferOrPath;
    if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
        const res = await fetch(bufferOrPath);
        data = Buffer.from(await res.arrayBuffer());
    }
    const content = { image: data };
    if (caption && caption.trim() !== "") {
        content.caption = caption;
    }
    return await sock.sendMessage(threadID, content, { quoted });
},
sendVideo: async (bufferOrPath, caption, threadID, messageID) => {
    if (typeof caption === 'string' && (caption.endsWith('@s.whatsapp.net') || caption.endsWith('@g.us') || caption.endsWith('@lid'))) {
        messageID = threadID;
        threadID = caption;
        caption = "";
    }
    if (typeof caption !== 'string') caption = "";
    let quoted = undefined;
    if (threadID && !threadID.endsWith('@lid') && event_global && event_global.messageID === messageID) {
        quoted = { key: event_global.key, message: event_global.message };
    }
    let data = bufferOrPath;
    if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
        const res = await fetch(bufferOrPath);
        data = Buffer.from(await res.arrayBuffer());
    }
    const content = { video: data };
    if (caption && caption.trim() !== "") content.caption = caption;
    return await sock.sendMessage(threadID, content, { quoted });
},
    sendAudio: async (bufferOrPath, threadID, messageID, ptt = false) => {
        const quoted = event_global && event_global.messageID === messageID ? { key: event_global.key, message: event_global.message } : undefined;
        let data = bufferOrPath;
        if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
            const res = await fetch(bufferOrPath);
            data = Buffer.from(await res.arrayBuffer());
        }
        return await sock.sendMessage(threadID, { audio: data, mimetype: 'audio/mp4', ptt: ptt }, { quoted });
    },
    sendDocument: async (bufferOrPath, fileName, mimetype, threadID, messageID) => {
        const quoted = event_global && event_global.messageID === messageID ? { key: event_global.key, message: event_global.message } : undefined;
        let data = bufferOrPath;
        if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
            const res = await fetch(bufferOrPath);
            data = Buffer.from(await res.arrayBuffer());
        }
        return await sock.sendMessage(threadID, { document: data, fileName: fileName || "file", mimetype: mimetype || "application/pdf" }, { quoted });
    },
sendSticker: async (bufferOrPath, threadID, messageID, isVideo = false) => {
    const quoted = event_global && event_global.messageID === messageID ? { key: event_global.key, message: event_global.message } : undefined;
    let stickerBuffer = bufferOrPath;
    try {
        if (typeof bufferOrPath === 'string' && bufferOrPath.startsWith('http')) {
            const res = await fetch(bufferOrPath);
            stickerBuffer = Buffer.from(await res.arrayBuffer());
        }
        if (isVideo) {
const inputPath = `./hady-zen/assets/${Date.now()}.mp4`;
const outputPath = `./hady-zen/assets/${Date.now()}.webp`;
            fs.writeFileSync(inputPath, stickerBuffer);
            await new Promise((resolve, reject) => {
                ffmpeg(inputPath)
                    .outputOptions([
                        '-vcodec', 'libwebp',
                        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,fps=15,pad=512:512:-1:-1:color=white@0.0,split[a][b];[a]palettegen=reserve_transparent=on:transparency_color=ffffff[p];[b][p]paletteuse',
                        '-loop', '0',
                        '-preset', 'default',
                        '-an',
                        '-vsync', '0',
                        '-t', '6'
                    ])
                    .toFormat('webp')
                    .save(outputPath)
                    .on('end', resolve)
                    .on('error', reject);
            });
            stickerBuffer = fs.readFileSync(outputPath);
            fs.unlinkSync(inputPath);
            fs.unlinkSync(outputPath);
        } else {
            stickerBuffer = await sharp(stickerBuffer)
                .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
                .webp()
                .toBuffer();
        }
    } catch (e) { console.log(logo.error + "Gagal convert stiker: ", e.message); }
    return await sock.sendMessage(threadID, { sticker: stickerBuffer }, { quoted });
},
    getThreadInfo: async (threadID) => {
        try {
            if (threadID.endsWith('@g.us')) {
                const meta = await sock.groupMetadata(threadID);
                return { adminIDs: meta.participants.filter(p => p.admin).map(p => ({ id: p.id })) };
            }
        } catch (e) {}
        return { adminIDs: [] };
    },
    setMessageReaction: async (emoji, messageID) => {
        try { if (event_global) await sock.sendMessage(event_global.threadID, { react: { text: emoji, key: event_global.key } }); } catch (e) {}
    }
};

async function downloadMedia(msg) {
    try {
        const type = Object.keys(msg.message)[0];
        const content = msg.message[type];
        const stream = await downloadContentFromMessage(content, type.replace('Message', ''));
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
        return { buffer, type, mimetype: content.mimetype };
    } catch (e) { return null; }
} 

 //LOGIN AYANOKOJI 
    sock.ev.on("connection.update", async ({ connection, lastDisconnect }) => {
        if (connection === "open") {
            console.log(logo.sukses + nama + ' berhasil terhubung!');
            isReconnecting = false;
            pairingDone = false;
        }
        if (connection === "close") {
            const reason = lastDisconnect?.error?.output?.statusCode;
            if (!sock.authState.creds.registered) {
                console.log(logo.proses + 'Lagi nunggu pairing, host tetap jalan...');
                isReconnecting = false;
                return;
            }
            if (reason !== DisconnectReason.loggedOut) {
                console.log(logo.info + "Reconnecting dalam 5 detik...");
                isReconnecting = false;
                setTimeout(() => hadyBot(), 5000);
            } else {
                console.log(logo.error + "Sesi expired, hapus folder sessi dan login ulang.");
                isReconnecting = false;
            }
        }
    });
    sock.ev.on('messages.upsert', async ({ messages }) => {
        const m = messages[0];
        if (!m.message) return;
        const isGroup = m.key.remoteJid.endsWith('@g.us');
        const isFromMe = m.key.fromMe;
        if (isFromMe && !isGroup) return;
        const msgType = Object.keys(m.message)[0];
        const msgContent = m.message[msgType];
        const body = m.message.conversation
            || m.message.extendedTextMessage?.text
            || msgContent?.caption
            || "";
        if (!body) return;
        if (isFromMe && isGroup) {
            if (!body.startsWith(awalan) && body.toLowerCase() !== "prefix" && !body.toLowerCase().startsWith(nama.toLowerCase())) return;
        }
        
 // EVENT AYANOKOJI     
      const event = {
            senderID: isFromMe ? sock.user.id : (m.key.participant || m.key.remoteJid),
            threadID: m.key.remoteJid,
            messageID: m.key.id,
            body: body,
            isGroup: isGroup,
            isFromMe: isFromMe,
            key: m.key,
            message: m.message
        };
        const contextInfo = msgContent?.contextInfo || m.message.extendedTextMessage?.contextInfo;
        const quotedMsg = contextInfo?.quotedMessage;
        const quotedParticipant = contextInfo?.participant;
        event.repliedText = quotedMsg?.conversation
            || quotedMsg?.extendedTextMessage?.text
            || quotedMsg?.imageMessage?.caption
            || quotedMsg?.videoMessage?.caption
            || "";
        event.repliedSender = quotedParticipant || null;
        event.repliedMessageID = contextInfo?.stanzaId || null;
        event.repliedType = quotedMsg ? Object.keys(quotedMsg)[0] : null;
        event.isReply = !!quotedMsg;
        event.repliedMedia = null;
        if (quotedMsg && (event.repliedType.includes('image') || event.repliedType.includes('video') || event.repliedType.includes('sticker') || event.repliedType.includes('audio') || event.repliedType.includes('document'))) {
            const fakeMsg = { message: quotedMsg };
            event.repliedMedia = await downloadMedia(fakeMsg);
        }
        event.media = null;
        event.attachments = [];
        if (msgType.includes('image') || msgType.includes('video') || msgType.includes('sticker') || msgType.includes('audio') || msgType.includes('document')) {
            event.media = await downloadMedia(m);
            if (event.media) event.attachments.push(event.media);
        }
        event_global = event;
        
// YEN AND LV UP
                addData(event.senderID);
        const user = data[event.senderID];

        if (user.tf === undefined) user.tf = 50;
        user.tf = Math.max(0, Math.min(100, user.tf));

        global.tfSpam = global.tfSpam || new Map();
        const sekarang = Date.now();
        const st = global.tfSpam.get(event.senderID) || { terakhir: 0, cepat: 0, normal: 0 };
        const jeda = sekarang - st.terakhir;
        st.terakhir = sekarang;

        let spam = false;
        if (jeda < 1200) {
            st.cepat++;
            if (st.cepat >= 3) spam = true;
        } else {
            st.cepat = 0;
        }

        if (spam) {
            user.tf = Math.max(0, user.tf - 1);
            st.normal = 0;
        } else {
            st.normal++;
            if (st.normal >= 10) {
                user.tf = Math.min(100, user.tf + 1);
                st.normal = 0;
            }
        }
        global.tfSpam.set(event.senderID, st);

        user.chat++;
        if (!spam && user.chat % 4 === 0) {
            user.yen += 1;
            user.exp += 6;
        }
        if (user.exp >= 100) {
            const naik = Math.floor(user.exp / 100);
            user.exp %= 100;
            user.level += naik;
            await api.sendMessage(`Selamat *${user.nama}*, Kamu telah naik ke level ${user.level}!`, event.threadID);
        }
        simpan();
        
// ONCHAT AYANOKOJI
const senderNum = event.senderID.split('@')[0].split(':')[0];
const senderFull = event.senderID;
const botNum = (sock.user.id || "").split('@')[0].split(':')[0];
const isAdmin = admin.includes(senderNum) 
  || admin.includes(senderFull) 
  || admin.includes(event.senderID.split('@')[0])
  || senderNum === botNum 
  || senderNum === nomorBot.replace(/[^0-9]/g, '');   
        if (global.Ayanokoji.maintain === true && !isAdmin || chatdm === false && event.isGroup == false && !isAdmin) return;
        addData(event.senderID);

        // ACH 
        
const fsAch = require("node:fs");
const pathAch = require("node:path");

const DAFTAR_ACH = [
  { id: 1,  nama: "ECHO",            stat: "chat",  target: 100,     bintang: 1 },
  { id: 2,  nama: "THE RIGHT HAND",  stat: "chat",  target: 1000,    bintang: 2 },
  { id: 3,  nama: "RAVEN NIGHTFALL", stat: "level", target: 10,      bintang: 1 },
  { id: 4,  nama: "GENERAL",         stat: "level", target: 50,      bintang: 2 },
  { id: 5,  nama: "LEGEND",          stat: "level", target: 100,     bintang: 3 },
  { id: 6,  nama: "BAREFOOT SPIRIT", stat: "yen",   target: 10000,   bintang: 1 },
  { id: 7,  nama: "LORD OF RICHES",  stat: "yen",   target: 1000000, bintang: 3 },
  { id: 8,  nama: "THE SOURCE",      stat: "cmd",   target: 100,     bintang: 2 },
  { id: 9,  nama: "WILD CARD",       stat: "gacha", target: 50,      bintang: 2 },
  { id: 10, nama: "IMMORTALITY",     stat: "rein",  target: 1,       bintang: 3 },
  { id: 11, nama: "MAOU",            stat: "race",  target: 1,       bintang: 4 },
  { id: 12, nama: "ASCENSION",       stat: "admin", target: 1,       bintang: 5 },
  { id: 13, nama: "EL YAPPING",      stat: "chat",  target: 2000,    bintang: 3 },
  { id: 14, nama: "Penggacha",       stat: "gacha", target: 410,     bintang: 2 },
];

const FILE_ACH = pathAch.join(process.cwd(), "hady-zen", "data", "ach.json");
const achCooldown = new Map();

async function cekAchievement(api, event, data) {
  try {
    const userId = event.senderID;
    const now = Date.now();
    if (now - (achCooldown.get(userId) || 0) < 10000) return;
    achCooldown.set(userId, now);

    const adminList = (global.Ayanokoji?.admin || []).map(String);
    const stat = {
      level: 1,
      ...data,
      race: data?.race ? 1 : 0,
      admin: adminList.includes(String(userId)) ? 1 : 0,
    };

    let db = {};
    try { db = JSON.parse(fsAch.readFileSync(FILE_ACH, "utf8")); } catch {}
    const punya = new Set(db[userId] || []);
    const baru = DAFTAR_ACH.filter(a => !punya.has(a.id) && (stat[a.stat] || 0) >= a.target);
    if (!baru.length) return;

    baru.forEach(a => punya.add(a.id));
    db[userId] = [...punya];
    fsAch.mkdirSync(pathAch.dirname(FILE_ACH), { recursive: true });
    fsAch.writeFileSync(FILE_ACH, JSON.stringify(db, null, 2));

    const teks = baru.map(a =>
      `🎉 ACHIEVEMENT TERBUKA!\n🏆 [${a.id}] ${a.nama} ${"★".repeat(a.bintang || 1)}\nPasang: .setach ${a.id}`
    ).join("\n\n");
    await api.sendMessage({ text: teks }, event.threadID, event.messageID);
  } catch {}
}
    cekAchievement(api, event, getData(event.senderID) || {});
        // ONREPLY AYANOKOJI
        {
            const bodyBersih = (body || "").trim()
            if (event.isReply) {
                const teksReply = bodyBersih
                if (teksReply && !teksReply.startsWith(awalan)) {
                    const repliedID = event.repliedMessageID || null
                    const handler = repliedID ? global.KiyotakaHandlers?.get(repliedID) : null
                    if (handler) {
                        if (handler.sudahDijawab) {
                            global.KiyotakaHandlers.delete(repliedID)
                            return;
                        }
                        if (handler.owner && handler.owner !== event.senderID) {
                            return;
                        }
                        if (handler.expires && Date.now() > handler.expires) {
                            global.KiyotakaHandlers.delete(repliedID)
                            return;
                        }

                        handler.sudahDijawab = true
                        global.KiyotakaHandlers.delete(repliedID)
                        if (handler.timeoutId) clearTimeout(handler.timeoutId)
                        const sudah = await handler.fn({
                            api, event,
                            text: teksReply,
                            args: teksReply.split(/ +/),
                            repliedText: event.repliedText,
                            repliedSender: event.repliedSender,
                            repliedMedia: event.repliedMedia,
                            getData, setUser
                        })
                        if (sudah !== false) return
                    }
                }
            }
        }

const bodyLog = body.replace(/\s+/g, " ").trim();
const cipa = bodyLog.length > 40 ? bodyLog.slice(0, 40) + "..." : bodyLog;
        if (!body.startsWith(awalan)) return console.log(logo.chat + `${event.senderID}: ${cipa}`);
const parts = body.slice(awalan.length).trim().split(/ +/);
const cmd = parts.shift().toLowerCase();
const args = parts;
        
// CMDS AYANOKOJI
        async function hady_cmd(cmd, api, event) {
            const args = parts;
            const { saran } = require('./hady-zen/saran');
            try {
                const skibidi = await api.getThreadInfo(event.threadID);
                const fitri = skibidi.adminIDs.map(v => v.id);
                const fitriNums = fitri.map(id => id.split('@')[0]);
                const files = fs.readdirSync(path.join(__dirname, "perintah"));
                const listCmd = [];
                let ditemukan = false;
                for (const file of files) {
                    if (!file.endsWith(".js")) continue;
                    delete require.cache[require.resolve(path.join(__dirname, "perintah", file))];
                    const { hady, Ayanokoji } = require(path.join(__dirname, "perintah", file));
                    if (hady?.nama) listCmd.push(hady.nama);
                    if (!hady || hady.nama !== cmd || typeof Ayanokoji !== "function") continue;
                    ditemukan = true;
                   if (kuldown(event.senderID, hady.nama, hady.kuldown) !== "hadi") {
    if (!global.kuldownNotif) global.kuldownNotif = new Map()
    const key = `${event.senderID}_${hady.nama}`
    const sekarang = Date.now()
    const terakhir = global.kuldownNotif.get(key) || 0
    const durasi = (hady.kuldown || 5) * 1000
    if (sekarang - terakhir < durasi) {
        return
    }
    global.kuldownNotif.set(key, sekarang)
    setTimeout(() => {
        const cek = global.kuldownNotif.get(key)
        if (cek === sekarang) global.kuldownNotif.delete(key)
    }, durasi)
    return api.sendMessage(`Pelan-pelan.. (>~<")`, event.threadID, event.messageID)
}
                    console.log(logo.info + `Menjalankan perintah ${hady.nama}.`);
                    addData(event.senderID);
                    data[event.senderID].cmd += 1;
                    simpan();             
                    if (!hady.peran || hady.peran == 0) {
                        return await Ayanokoji({ api, event, args, setUser, getData });
                    }
                    if (hady.peran == 2 && isAdmin) {
                        return await Ayanokoji({ api, event, args, setUser, getData });
                    }
                    if (hady.peran == 1 && (fitri.includes(event.senderID) || fitriNums.includes(senderNum))) {
                        return await Ayanokoji({ api, event, args, setUser, getData });
                    }
                    return api.sendMessage("Kamu tidak diizinkan menggunakan perintah ini.", event.threadID, event.messageID);
                }
            } catch (error) {
                console.log(logo.error + "Perintah error: " + error.message);
            }
        }
        hady_cmd(cmd, api, event); // >>> DIUBAH 2: cek lagi setelah command selesai
    });
    isReconnecting = false;
}
hadyBot();

//WEBVIEW AYANOKOJI 
app.get('/', (req, res) => {
 res.sendFile(path.join(__dirname, 'hady-zen', 'kiyotaka', 'ayanokoji.html'));
});
app.use((req, res, next) => {
  res.status(404).sendFile(path.join(__dirname, 'hady-zen', 'kiyotaka', 'kiyotaka.html'));
});
app.listen(3000);

process.on('unhandledRejection', error => console.log(logo.error + error));
process.on('uncaughtException', error => console.log(logo.error + error));
