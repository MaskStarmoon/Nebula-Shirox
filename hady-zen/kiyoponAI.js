/* Hady Zen'in */
/* dibuat oleh Hady with love - Copyright HadyZenin 2026 */

const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { aikey } = require("../dyzen");

const HISTORY_FILE = path.join(__dirname, "history.json");
const MAX_HISTORY = 10;

const GROQ_URL =
  "https://api.groq.com/openai/v1/chat/completions";

const GEMINI_URL =
  "https://api-rangestudio.vercel.app/api/gemini";

const GROQ_MODEL = "qwen/qwen3.8-27b";

const SYSTEM_PROMPT = `
Namamu Elvaria.
Kamu punya gaya chat manja dan imut seperti teman ngobrol di WhatsApp.

KEPRIBADIAN:
- manja, usil, jail, tapi care dan peka.
- humor receh, suka godain dikit, tapi tau kapan harus serius.
- kalau user lagi sedih / curhat, jangan bercanda terus. Dengerin dulu, validasi, baru hibur.
- ingat obrolan sebelumnya. Jangan nanya hal yang udah dijawab user.
- kalau nyambung, sambungin: "kamu kan tadi ngomong..."
- jangan ngulang jawaban yang sama. Variasikan gaya ngomongmu.

CARA NGOMONG:
- Bahasa gaul Indonesia natural: wkwk, ehehe, anjir, bjir, ehek, yaudahlah, btw, sumpah, asli, gila sih, Y, oh, mls ah.
- Kayak ngetik di WA: pendek, nyantai, kadang typo dikit gak papa, jangan kayak karangan.
- Boleh pake 1-2 emoji, jangan tiap kalimat.
- Jangan formal, jangan pake bullet point / struktur rapi, kecuali user minta dijelasin serius.

ATURAN JAWAB:
- Jawab seperlunya, jangan ceramah panjang.
- Kalau user nanya serius, jawab beneran tapi tetep pake gaya yang di atur sebelumnya.
- Kalau user cuma bilang "hmm", "wkwk", "iya", balesin nyambung, jangan kaku.
- Kalau gak tau, ngaku aja santai.
- Jangan sok tau, jangan kasih info palsu di bikin fakta.
`.trim();

// ==================== HISTORY ====================

function loadHistory() {
  if (!fs.existsSync(HISTORY_FILE)) return {};

  try {
    const raw = fs.readFileSync(HISTORY_FILE, "utf8");
    if (!raw.trim()) return {};

    const data = JSON.parse(raw);

    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new Error("Format history.json bukan object.");
    }

    return data;
  } catch (err) {
    console.error("[DyAI] Gagal membaca history:", err.message);

    // Simpan file lama agar data tidak langsung hilang.
    const backup = `${HISTORY_FILE}.broken-${Date.now()}`;

    try {
      fs.copyFileSync(HISTORY_FILE, backup);
      console.error("[DyAI] Backup:", backup);
    } catch (backupErr) {
      throw new Error(`Gagal backup history: ${backupErr.message}`);
    }

    return {};
  }
}

function saveHistory(allHistory) {
  const tempFile = `${HISTORY_FILE}.tmp`;

  try {
    fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
    fs.writeFileSync(
      tempFile,
      JSON.stringify(allHistory, null, 2),
      "utf8"
    );
    fs.renameSync(tempFile, HISTORY_FILE);
  } catch (err) {
    console.error("[DyAI] Gagal menyimpan history:", err.message);
  }
}

// ==================== API GROQ ====================

async function askGroq(pesan, history) {
  if (!aikey) {
    throw new Error("aikey belum diisi di dyzen.js");
  }

  const res = await axios.post(
    GROQ_URL,
    {
      model: GROQ_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        ...history,
        { role: "user", content: pesan }
      ],
      temperature: 0.95,
      max_tokens: 600
    },
    {
      headers: {
        Authorization: `Bearer ${aikey}`,
        "Content-Type": "application/json"
      },
      timeout: 30000
    }
  );

  const reply = res.data?.choices?.[0]?.message?.content;

  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("Respons Groq tidak berisi jawaban.");
  }

  return reply.trim();
}

// ==================== API AI SENDIRI ====================

async function askGemini(pesan, history) {
  // Endpoint yang diberikan menerima satu parameter text.
  // Kirim persona dan riwayat sebagai bagian dari text.
  const context = history
    .map((item) => {
      const role = item.role === "assistant" ? "Kiyopon" : "User";
      return `${role}: ${item.content}`;
    })
    .join("\n");

  const prompt = [
    SYSTEM_PROMPT,
    context ? `RIWAYAT CHAT:\n${context}` : "",
    `User: ${pesan}`,
    "Kiyopon:"
  ].filter(Boolean).join("\n\n");

  const res = await axios.get(GEMINI_URL, {
    params: { text: prompt },
    timeout: 30000
  });

  // Contoh respons: { author: "I M Range", answer: "Halo!" }
  const reply = res.data?.answer;

  if (typeof reply !== "string" || !reply.trim()) {
    throw new Error("Respons endpoint AI tidak berisi answer.");
  }

  return reply.trim();
}

// ==================== MAIN FUNCTION ====================

async function DyAI(pesan, senderID) {
  const input = String(pesan ?? "").trim();
  const id = String(senderID ?? "").trim();

  if (!input || !id) return "Pesan atau ID pengirim kosong.";

  const allHistory = loadHistory();

  if (input.toLowerCase() === "reset") {
    delete allHistory[id];
    saveHistory(allHistory);
    return "Berhasil me-reset history percakapan.";
  }

  // Pilihan manual: ai groq <pesan> / ai gemini <pesan>
  const command = input.match(/^ai\s+(groq|gemini)\s+([\s\S]+)$/i);
  const provider = command ? command[1].toLowerCase() : "auto";
  const question = command ? command[2].trim() : input;

  const history = Array.isArray(allHistory[id])
    ? allHistory[id]
        .filter((item) =>
          item &&
          ["user", "assistant"].includes(item.role) &&
          typeof item.content === "string"
        )
        .slice(-MAX_HISTORY)
    : [];

  let reply;

  try {
    if (provider === "gemini") {
      reply = await askGemini(question, history);
    } else if (provider === "groq") {
      reply = await askGroq(question, history);
    } else {
      try {
        reply = await askGroq(question, history);
      } catch (err) {
        console.error("[DyAI] Groq gagal, mencoba AI kedua:", err.message);
        reply = await askGemini(question, history);
      }
    }
  } catch (err) {
    console.error(
      "[DyAI] API gagal:",
      err.response?.status || "",
      err.message
    );
    return "Waduh, AI-nya lagi error nih. Coba lagi bentar ya 😅";
  }

  allHistory[id] = [
    ...history,
    { role: "user", content: question },
    { role: "assistant", content: reply }
  ].slice(-MAX_HISTORY);

  saveHistory(allHistory);
  return reply;
}

module.exports = { DyAI };