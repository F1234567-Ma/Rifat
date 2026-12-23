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
  "18+": "🔞", system: "⚙️", admin: "👑", group: "👥", fun: "🎮", love: "💖",
  economy: "💰", game: "🎲", image: "🖼️", media: "🎬", anime: "🇯🇵", ai: "🤖",
  tools: "🛠️", info: "📚", owner: "👁️", facebook: "📘", other: "📦",
  default: "📁"
};

function categoryEmoji(category) {
  const name = normKey(category);
  return emojiMap[name] || emojiMap[name.toLowerCase()] || emojiMap.default;
}

// Ek-i category er shob spelling ek jaygay ano: "18+", "𝟭𝟴+", "18 plus",
// "NSFW", "Adult" sob "18+" hoy; "box chat"/"box"/"Group" sob "Group" hoy.
const CATEGORIES = {
  system: "System", admin: "Admin", group: "Group", fun: "Fun", love: "Love",
  "18+": "18+", economy: "Economy", game: "Game", image: "Image", media: "Media",
  anime: "Anime", ai: "AI", tools: "Tools", info: "Info", owner: "Owner",
  facebook: "Facebook", other: "Other"
};

const CAT_ALIASES = {
  "18": "18+", "18plus": "18+", "18+": "18+", adult: "18+", adults: "18+", nsfw: "18+",
  porn: "18+", sex: "18+", xxx: "18+", hot: "18+",
  box: "group", boxchat: "group", group: "group", groups: "group", gc: "group",
  funny: "fun", entertainment: "fun", meme: "fun", memes: "fun", prank: "fun",
  game: "game", games: "game", gaming: "game", rank: "game",
  economy: "economy", money: "economy", finance: "economy", betting: "economy", bet: "economy",
  image: "image", images: "image", img: "image", photo: "image", photos: "image",
  picture: "image", pictures: "image", aiimage: "image", editimg: "image", imageedit: "image",
  media: "media", medias: "media", music: "media", audio: "media", video: "media", download: "media",
  anime: "anime", animes: "anime", manga: "anime",
  ai: "ai", ais: "ai", gpt: "ai",
  tools: "tools", tool: "tools", utility: "tools", utilities: "tools",
  info: "info", information: "info", infos: "info", help: "info",
  owner: "owner", owners: "owner",
  admin: "admin", admins: "admin", moderation: "admin", protection: "admin",
  system: "system", bot: "system", config: "system", settings: "system",
  facebook: "facebook", fb: "facebook",
  other: "other", others: "other", misc: "other", uncategorized: "other", categoryname: "other"
};

// Jei nam-i likha hok, canonical category name ferot dey
function normKey(cat) {
  const raw = String(cat || "").normalize("NFKC").toLowerCase();
  const k = raw.replace(/[^\p{L}\p{N}]+/gu, "");
  if (!k) return CATEGORIES.other;
  if (CAT_ALIASES[k]) return CATEGORIES[CAT_ALIASES[k]];
  if (/(^|\D)18(\D|$)/.test(raw) || k.includes("nsfw") || k.startsWith("adult") || k.includes("18plus"))
    return CATEGORIES["18+"];
  if (CATEGORIES[k]) return CATEGORIES[k];
  for (const [alias, target] of Object.entries(CAT_ALIASES))
    if (k.includes(alias)) return CATEGORIES[target];
  return CATEGORIES.other;
}

function prettyName(key) {
  return normKey(key);
}

// User jei nam likhse seta kono category er nam/i alias kina; na hole null
// (unknown input ke "Other" dhore nile bhul category khule jay)
function categoryFromInput(input) {
  const raw = String(input || "").normalize("NFKC").toLowerCase();
  const k = raw.replace(/[^\p{L}\p{N}]+/gu, "");
  if (!k) return null;
  if (CAT_ALIASES[k]) return CATEGORIES[CAT_ALIASES[k]];
  if (CATEGORIES[k]) return CATEGORIES[k];
  if (/(^|\D)18(\D|$)/.test(raw) || k.includes("nsfw") || k.startsWith("adult")) return CATEGORIES["18+"];
  for (const [alias, target] of Object.entries(CAT_ALIASES))
    if (alias.length > 3 && k.includes(alias)) return CATEGORIES[target];
  return null;
}

// Exact, then alias, then unique prefix; ambiguous input resolves to nothing
function resolveCategory(input, names) {
  const canon = categoryFromInput(input);
  if (canon && names.includes(canon)) return canon;
  const lower = String(input || "").normalize("NFKC").toLowerCase().trim();
  if (!lower) return null;
  const prefix = names.filter(n => n.toLowerCase().startsWith(lower));
  return prefix.length === 1 ? prefix[0] : null;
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
    category: "info",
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
    if (!found) found = resolveCategory(input, sortedCategories);

    if (!found) {
      return message.reply(
`┍━━━[ ❌ 𝗡𝗢𝗧 𝗙𝗢𝗨𝗡𝗗 ]━━━◊
┋➥ 🔍 𝗖𝗮𝘁𝗲𝗴𝗼𝗿𝘆: "${input}"
┋➥ 📌 𝗨𝘀𝗲: ${prefix}helpcategory
┋➥     𝗳𝗼𝗿 𝗮𝗹𝗹 𝗰𝗮𝘁𝗲𝗴𝗼𝗿𝗶𝗲𝘀
┋➥ 🗂️ ${sortedCategories.join(", ")}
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