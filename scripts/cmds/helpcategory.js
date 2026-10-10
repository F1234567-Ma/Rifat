const { getPrefix } = global.utils;
const { commands } = global.GoatBot;
const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

// ══════════ VIDEO LINKS (ek ek bar command dile ek ekta video, ghure ghure) ══════════
const VIDEO_URLS = [
  "https://i.imgur.com/A8XYEAj.mp4",
  "https://i.imgur.com/h8Ml3Kl.mp4",
  "https://i.imgur.com/E9vCuNU.mp4",
  "https://i.imgur.com/typEaLY.mp4",
  "https://i.imgur.com/u1nD0fl.mp4",
  "https://i.imgur.com/AAgFcSv.mp4"
];
// Video lagbe na hole array ta faka rakho: const VIDEO_URLS = [];
// ════════════════════════════════════════════════════════════════════════════════════

// ───── Video cache (ekbar download hoye file e thakbe, tai pore instant jabe) ─────
const CACHE_DIR = path.join(__dirname, "cache");
const downloading = new Set();

function cachePath(url) {
  const id = String(url).split("/").pop().split("?")[0] || "video.mp4";
  return path.join(CACHE_DIR, "rsvid_" + id);
}

function isCached(url) {
  const file = cachePath(url);
  return fs.existsSync(file) && fs.statSync(file).size > 0;
}

async function ensureVideo(url) {
  if (!url) return null;
  if (isCached(url)) return cachePath(url);
  if (downloading.has(url)) return null;
  downloading.add(url);
  try {
    await fs.ensureDir(CACHE_DIR);
    const res = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 60000,
      headers: { "User-Agent": "Mozilla/5.0" }
    });
    const file = cachePath(url);
    const tmp = file + ".tmp";
    await fs.writeFile(tmp, res.data);
    await fs.move(tmp, file, { overwrite: true });
    return file;
  } catch (e) {
    console.log("Video download failed:", url, e.message || e);
    return null;
  } finally {
    downloading.delete(url);
  }
}

// Shob video ek ek kore background e download
async function warmUp() {
  for (const u of VIDEO_URLS) await ensureVideo(u);
}
warmUp();

// Porer video ber kore (help ar helpcategory duita file e ekii serial)
function nextVideoFile() {
  const n = VIDEO_URLS.length;
  if (!n) return null;
  if (typeof global.__rsVideoIndex !== "number") global.__rsVideoIndex = 0;
  for (let i = 0; i < n; i++) {
    const idx = (global.__rsVideoIndex + i) % n;
    if (isCached(VIDEO_URLS[idx])) {
      global.__rsVideoIndex = (idx + 1) % n;
      return cachePath(VIDEO_URLS[idx]);
    }
  }
  return null;
}

// Video thakle shathe pathabe, na thakle / fail korle shudhu text (kono delay nai)
async function sendReply(message, body) {
  const file = nextVideoFile();
  if (file) {
    try {
      return await message.reply({ body, attachment: fs.createReadStream(file) });
    } catch (e) {
      console.log("Video attachment failed, sending text only:", e.message || e);
    }
  } else {
    warmUp();
  }
  return message.reply(body);
}

function fancyText(text) {
  const lower = '𝖺𝖻𝖼𝖽𝖾𝖿𝗀𝗁𝗂𝗃𝗄𝗅𝗆𝗇𝗈𝗉𝗊𝗋𝗌𝗍𝗎𝗏𝗐𝗑𝗒𝗓'.match(/./gu);
  const upper = '𝖠𝖡𝖢𝖣𝖤𝖥𝖦𝖧𝖨𝖩𝖪𝖫𝖬𝖭𝖮𝖯𝖰𝖱𝖲𝖳𝖴𝖵𝖶𝖷𝖸𝖹'.match(/./gu);
  return text.split("").map(c => {
    if (c >= 'a' && c <= 'z') return lower[c.charCodeAt(0) - 97];
    if (c >= 'A' && c <= 'Z') return upper[c.charCodeAt(0) - 65];
    return c;
  }).join("");
}

const emojiMap = {
  '18+': '🔞',
  info: '📚', information: 'ℹ️', system: '⚙️', bot: '🤖', admin: '👑', owner: '👁️',
  group: '👥', fun: '🎮', entertainment: '🎭', game: '🎲', games: '🎮', media: '🎵',
  music: '🎶', audio: '🎵', video: '🎬', utility: '🔧', tools: '🛠️', economy: '💰',
  money: '💸', image: '🖼️', photo: '📸', education: '🎓', nsfw: '🔞', chat: '💬',
  ai: '🤖', search: '🔍', security: '🛡️', misc: '📦', other: '🎭', love: '💖',
  anime: '🇯🇵', art: '🎨', social: '📱', food: '🍕', sports: '⚽', islamic: '🕌',
  weather: '🌤️', time: '🕒', study: '📖', business: '💼', technology: '💻',
  default: '📁'
};

function categoryEmoji(category) {
  const cat = String(category).toLowerCase();
  if (emojiMap[cat]) return emojiMap[cat];
  for (const [key, emoji] of Object.entries(emojiMap)) {
    if (key !== 'default' && (cat.includes(key) || key.includes(cat))) return emoji;
  }
  return emojiMap.default;
}

// Category er naam normalize kore (Admin / admin / ADMIN = ek-i category)
// 18+ / 18 plus / NSFW / Adult shob ek-i "18+" category hoye jabe
function normKey(cat) {
  const k = String(cat || "Uncategorized").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim() || "uncategorized";
  if (/(^|\s)18(\s|$)/.test(k) || k.includes("nsfw") || /^adults?$/.test(k) || k.includes("18plus")) return "18+";
  return k;
}
function prettyName(key) {
  if (key === "18+") return "18+";
  return key.split(" ").map(w =>
    (w.length <= 2) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)
  ).join(" ");
}

module.exports = {
  config: {
    name: "helpcategory",
    aliases: ["hc", "helpcat", "category"],
    version: "2.0.7",
    author: "RS•RIFAT",
    role: 0,
    countDown: 5,
    description: {
      en: "📂 Show all categories or all commands of a category"
    },
    category: "Info",
    guide: {
      en: "{pn}: show all categories\n{pn} <category name>: show all commands of that category\n{pn} <number>: select category by its number"
    }
  },

  onStart: async function ({ message, args, event, role }) {
    const prefix = getPrefix(event.threadID);

    // category -> command names (duplicate category ek kore merge hobe)
    const categories = {};
    for (const [, c] of commands) {
      if (c.config.role > role) continue;
      const cat = prettyName(normKey(c.config.category));
      if (!categories[cat]) categories[cat] = [];
      if (!categories[cat].includes(c.config.name)) categories[cat].push(c.config.name);
    }

    const sortedCategories = Object.keys(categories).sort((a, b) => a.localeCompare(b));
    const input = args.join(" ").trim();

    // ───── No input: show all categories + correct usage ─────
    if (!input) {
      let msg = `┍━━━[ 📂 𝗖𝗔𝗧𝗘𝗚𝗢𝗥𝗜𝗘𝗦 ]━━━◊\n`;
      sortedCategories.forEach((cat, i) => {
        msg += `┋➥ ${String(i + 1).padStart(2, "0")}. ${categoryEmoji(cat)} ${cat} (${categories[cat].length})\n`;
      });
      msg += `┍━━━[ 📊 𝗦𝗧𝗔𝗧𝗦 ]━━━◊
┋➥ 𝗧𝗼𝘁𝗮𝗹 𝗖𝗮𝘁𝗲𝗴𝗼𝗿𝗶𝗲𝘀: ${sortedCategories.length}
┋➥ 𝗧𝗼𝘁𝗮𝗹 𝗖𝗼𝗺𝗺𝗮𝗻𝗱𝘀: ${Object.values(categories).flat().length}
┍━━━[ 📘 𝗨𝗦𝗔𝗚𝗘 ]━━━◊
┋➥ ${prefix}helpcategory <category name>
┋➥ ${prefix}helpcategory <number>
┋➥ 𝗘𝘅𝗮𝗺𝗽𝗹𝗲: ${prefix}helpcategory ${sortedCategories[0] ? sortedCategories[0].toLowerCase() : "info"}
┕━━━━━━━━━━━━━━━━━━━━━━◊`;
      return sendReply(message, msg);
    }

    // ───── Find the category (number, exact, then partial) ─────
    let found = null;
    if (/^\d+$/.test(input)) {
      found = sortedCategories[parseInt(input) - 1] || null;
    }
    if (!found) {
      const q = normKey(input);
      found =
        sortedCategories.find(c => normKey(c) === q) ||
        sortedCategories.find(c => normKey(c).includes(q)) ||
        null;
    }

    if (!found) {
      return message.reply(
`┍━━━[ ❌ 𝗡𝗢𝗧 𝗙𝗢𝗨𝗡𝗗 ]━━━◊
┋➥ 🔍 𝗖𝗮𝘁𝗲𝗴𝗼𝗿𝘆: "${input}"
┋➥ 📌 𝗨𝘀𝗲: ${prefix}helpcategory
┋➥     𝗳𝗼𝗿 𝗮𝗹𝗹 𝗰𝗮𝘁𝗲𝗴𝗼𝗿𝗶𝗲𝘀
┕━━━━━━━━━━━━━━━━━━━━━◊`
      );
    }

    // ───── Show all commands of that category ─────
    const list = categories[found].sort();
    let msg = `┍━━━[ ${categoryEmoji(found)} ${fancyText(found.toUpperCase())} ]━━━◊\n`;
    for (let i = 0; i < list.length; i += 2) {
      msg += list[i + 1]
        ? `┋➥ ${list[i].padEnd(15)} ${list[i + 1]}\n`
        : `┋➥ ${list[i]}\n`;
    }
    msg += `┍━━━[ 📊 𝗦𝗧𝗔𝗧𝗦 ]━━━◊
┋➥ 𝗧𝗼𝘁𝗮𝗹 𝗖𝗼𝗺𝗺𝗮𝗻𝗱𝘀: ${list.length}
┋➥ 𝗨𝘀𝗲: ${prefix}help <command>
┕━━━━━━━━━━━━━━━━━━━━━━◊`;

    return sendReply(message, msg);
  }
};