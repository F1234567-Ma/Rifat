const { getPrefix } = global.utils;
const { commands, aliases } = global.GoatBot;
const fs = require("fs-extra");
const path = require("path");
const axios = require("axios");

const COMMAND_NAME = "help";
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
const TOTAL_PAGES = 2;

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
  'info': '📚', 'information': 'ℹ️', 'system': '⚙️', 'bot': '🤖', 'admin': '👑',
  'administration': '👑', 'owner': '👁️', 'group': '👥', 'groups': '👥', 'fun': '🎮',
  'entertainment': '🎭', 'game': '🎲', 'games': '🎮', 'media': '🎵', 'music': '🎶',
  'audio': '🎵', 'video': '🎬', 'utility': '🔧', 'tools': '🛠️', 'economy': '💰',
  'money': '💸', 'banking': '🏦', 'image': '🖼️', 'photo': '📸', 'picture': '🖼️',
  'education': '🎓', 'learning': '📚', 'nsfw': '🔞', 'adult': '🔞', 'chat': '💬',
  'communication': '💬', 'ai': '🤖', 'search': '🔍', 'productivity': '📈',
  'security': '🛡️', 'privacy': '🔒', 'misc': '📦', 'miscellaneous': '📦', 'other': '🎭',
  'action': '🎯', 'interaction': '🤝', 'creative': '🎨', 'design': '✏️', 'data': '📊',
  'analytics': '📈', 'gaming': '🎮', 'world': '🌍', 'geography': '🗺️', 'social': '📱',
  'food': '🍕', 'drink': '🍹', 'love': '💖', 'romance': '💘', 'friendship': '🤝',
  'family': '👨‍👩‍👧‍👦', 'health': '🏥', 'fitness': '💪', 'sports': '⚽', 'travel': '✈️',
  'shopping': '🛍️', 'business': '💼', 'work': '💼', 'study': '📖', 'book': '📚',
  'movie': '🎬', 'tv': '📺', 'anime': '🇯🇵', 'manga': '📖', 'comic': '📚',
  'cartoon': '🖼️', 'art': '🎨', 'drawing': '✏️', 'painting': '🎨', 'photography': '📷',
  'nature': '🌿', 'animal': '🐶', 'pet': '🐾', 'car': '🚗', 'vehicle': '🚗',
  'technology': '💻', 'computer': '💻', 'phone': '📱', 'internet': '🌐', 'web': '🌐',
  'network': '🔗', 'science': '🔬', 'math': '🧮', 'physics': '⚛️', 'chemistry': '🧪',
  'biology': '🧬', 'history': '📜', 'culture': '🎎', 'religion': '🕌', 'spiritual': '🙏',
  'weather': '🌤️', 'time': '🕒', 'date': '📅', 'calendar': '📅', 'reminder': '⏰',
  'alarm': '⏰', 'timer': '⏱️', 'stopwatch': '⏱️', 'counter': '🔢', 'default': '📁'
};

const categoryEmoji = (category) => {
  const cat = String(category).toLowerCase();
  if (emojiMap[cat]) return emojiMap[cat];
  for (const [key, emoji] of Object.entries(emojiMap)) {
    if (key !== 'default' && (cat.includes(key) || key.includes(cat))) return emoji;
  }
  return emojiMap.default;
};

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

// Category gulo ber kore 2 page e bhag kore
function collectPages(role) {
  const categories = {};
  for (const [, c] of commands) {
    if (c.config.role > role) continue;
    const cat = prettyName(normKey(c.config.category));
    if (!categories[cat]) categories[cat] = [];
    if (!categories[cat].includes(c.config.name)) categories[cat].push(c.config.name);
  }

  const sortedCategories = Object.keys(categories).sort((a, b) => a.localeCompare(b));
  const totalCommands = Object.values(categories).flat().length;

  const pages = Array.from({ length: TOTAL_PAGES }, () => []);
  const perPage = totalCommands / TOTAL_PAGES;
  let pageIndex = 0;
  let count = 0;
  for (const cat of sortedCategories) {
    if (pageIndex < TOTAL_PAGES - 1 && count >= perPage) {
      pageIndex++;
      count = 0;
    }
    pages[pageIndex].push(cat);
    count += categories[cat].length;
  }

  return { categories, sortedCategories, totalCommands, pages };
}

function buildPage(page, role, prefix) {
  const { categories, sortedCategories, totalCommands, pages } = collectPages(role);

  let msg = `┍━━━[ 📚 RS• 𝗕𝗢𝗧 𝗠𝗘𝗡𝗨 ( ${page}/${TOTAL_PAGES} ) ]━━━◊\n`;

  for (const cat of pages[page - 1]) {
    const commandsList = categories[cat].sort();
    msg += `┍━━━[ ${categoryEmoji(cat)} ${fancyText(cat.toUpperCase())} ]━━━◊\n`;
    for (let i = 0; i < commandsList.length; i += 2) {
      const c1 = commandsList[i];
      const c2 = commandsList[i + 1];
      msg += c2 ? `┋➥ ${c1.padEnd(15)} ${c2}\n` : `┋➥ ${c1}\n`;
    }
    msg += "┕━━━━━━━━━━━━━━━━━━━━━━◊\n";
  }

  const nav = [];
  if (page < TOTAL_PAGES) nav.push(`➡️ 𝗡𝗲𝘅𝘁: react ➡️ or reply ${page + 1}`);
  if (page > 1) nav.push(`⬅️ 𝗕𝗮𝗰𝗸: react ⬅️ or reply ${page - 1}`);

  msg += `┍━━━[ 📊 𝗦𝗧𝗔𝗧𝗦 ]━━━◊
┋➥ 𝗧𝗼𝘁𝗮𝗹 𝗖𝗼𝗺𝗺𝗮𝗻𝗱𝘀: ${totalCommands}
┋➥ 𝗧𝗼𝘁𝗮𝗹 𝗖𝗮𝘁𝗲𝗴𝗼𝗿𝗶𝗲𝘀: ${sortedCategories.length}
┋➥ 𝗣𝗮𝗴𝗲: ${page}/${TOTAL_PAGES}
┍━━━[ 🚀 𝗜𝗡𝗙𝗢 ]━━━◊
┋➥ 𝗪𝗲𝗹𝗰𝗼𝗺𝗲 𝘁𝗼 RS• 𝗕𝗼𝘁!
┋➥ 𝗣𝗿𝗲𝗳𝗶𝘅: [ ${prefix} ]
┋➥ 𝗗𝗲𝘃𝗲𝗹𝗼𝗽𝗲𝗿: RS•RIFAT
${nav.map(n => `┋➥ ${n}`).join("\n")}
┋➥ 𝗗𝗲𝘁𝗮𝗶𝗹𝘀: ${prefix}𝗵𝗲𝗹𝗽 <𝗰𝗼𝗺𝗺𝗮𝗻𝗱>
┕━━━━━━━━━━━━━━━━━━━━━━◊`;

  return msg;
}

// Page message pathiye reaction + reply listener set kore
async function sendPage(message, page, role, prefix, author) {
  const msg = buildPage(page, role, prefix);
  const info = await sendReply(message, msg);
  if (info && info.messageID) {
    const data = {
      commandName: COMMAND_NAME,
      messageID: info.messageID,
      author,
      page,
      role
    };
    global.GoatBot.onReaction.set(info.messageID, data);
    global.GoatBot.onReply.set(info.messageID, data);
  }
  return info;
}

// Notun page pathano ar purono message unsend EKSATHE (tai fast)
async function changePage(message, event, oldData, newPage) {
  const prefix = getPrefix(event.threadID);
  global.GoatBot.onReaction.delete(oldData.messageID);
  global.GoatBot.onReply.delete(oldData.messageID);

  const unsendTask = Promise.resolve()
    .then(() => message.unsend(oldData.messageID))
    .catch(e => console.log("Unsend failed:", e.message || e));

  await Promise.all([
    sendPage(message, newPage, oldData.role, prefix, oldData.author),
    unsendTask
  ]);
}

module.exports = {
  config: {
    name: COMMAND_NAME,
    version: "2.0.3",
    author: "RS•RIFAT",
    role: 0,
    countDown: 5,
    description: {
      en: "📚 Show command list (2 pages, react or reply to change page) or command details"
    },
    category: "Info",
    guide: {
      en: "{pn}: page 1\n{pn} 2: page 2\n{pn} <command_name>: command details\nReact ➡️ / ⬅️ or reply 1 / 2 to change page"
    }
  },

  onStart: async function ({ message, args, event, role }) {
    const prefix = getPrefix(event.threadID);
    const input = args[0]?.toLowerCase();

    // ───── Command details ─────
    if (input && !/^\d+$/.test(input)) {
      let cmd = null;
      if (commands.has(input)) {
        cmd = commands.get(input);
      } else if (aliases.has(input)) {
        cmd = commands.get(aliases.get(input));
      } else {
        return message.reply(
`┍━━━[ ❌ 𝗡𝗢𝗧 𝗙𝗢𝗨𝗡𝗗 ]━━━◊
┋➥ 🔍 𝗖𝗼𝗺𝗺𝗮𝗻𝗱: "${input}"
┋➥ 📌 𝗨𝘀𝗲: ${prefix}𝗵𝗲𝗹𝗽
┋➥     𝗳𝗼𝗿 𝗮𝗹𝗹 𝗰𝗼𝗺𝗺𝗮𝗻𝗱𝘀
┕━━━━━━━━━━━━━━━━━━━━━◊`
        );
      }

      const cfg = cmd.config;
      const desc = typeof cfg.description === "string" ? cfg.description : cfg.description?.en || "❌ 𝗡𝗼 𝗱𝗲𝘀𝗰𝗿𝗶𝗽𝘁𝗶𝗼𝗻";
      const usage = typeof cfg.guide?.en === "string"
        ? cfg.guide.en.replace(/\{pn\}/g, `${prefix}${cfg.name}`)
        : `${prefix}${cfg.name}`;
      const aliasesList = cfg.aliases && cfg.aliases.length
        ? cfg.aliases.map(a => `${prefix}${a}`).join(", ")
        : "❌ 𝗡𝗼𝗻𝗲";

      const helpMessage = `┍━━━[ 📚 RS• 𝗕𝗢𝗧 𝗛𝗘𝗟𝗣 ]━━━◊
┋➥ 📛 𝗡𝗮𝗺𝗲: ${prefix}${cfg.name}
┋➥ 🗂️ 𝗖𝗮𝘁𝗲𝗴𝗼𝗿𝘆: ${categoryEmoji(cfg.category || "other")} ${cfg.category ? prettyName(normKey(cfg.category)) : "❌ 𝗨𝗻𝗰𝗮𝘁𝗲𝗴𝗼𝗿𝗶𝘇𝗲𝗱"}
┋➥ 📄 𝗗𝗲𝘀𝗰𝗿𝗶𝗽𝘁𝗶𝗼𝗻: ${desc}
┋➥ ⚙️ 𝗩𝗲𝗿𝘀𝗶𝗼𝗻: ${cfg.version || "1.0"}
┋➥ ⏳ 𝗖𝗼𝗼𝗹𝗱𝗼𝘄𝗻: ${cfg.countDown || 1}s
┋➥ 🔒 𝗥𝗼𝗹𝗲: ${cfg.role === 0 ? "👤 𝗔𝗹𝗹" : cfg.role === 1 ? "👑 𝗔𝗱𝗺𝗶𝗻" : "⚡ 𝗢𝘄𝗻𝗲𝗿"}
┋➥ 👑 𝗔𝘂𝘁𝗵𝗼𝗿: ${cfg.author || "❌ 𝗨𝗻𝗸𝗻𝗼𝘄𝗻"}
┋➥ 🔤 𝗔𝗹𝗶𝗮𝘀𝗲𝘀: ${aliasesList}
┍━━━[ 📘 𝗨𝗦𝗔𝗚𝗘 ]━━━◊
${usage.split("\n").map(line => `┋➥ ${line}`).join("\n")}
┍━━━[ 💡 𝗡𝗢𝗧𝗘𝗦 ]━━━◊
┋➥ <text> = Replaceable content
┋➥ [a|b] = Choose option a or b
┋➥ ( ) = Optional parameter
┋➥ {pn} = Bot prefix
┕━━━━━━━━━━━━━━━━━━━━━◊`;

      return sendReply(message, helpMessage);
    }

    // ───── Page ─────
    const page = input ? parseInt(input) : 1;
    if (isNaN(page) || page < 1 || page > TOTAL_PAGES) {
      return message.reply(
`┍━━━[ ❌ 𝗜𝗡𝗩𝗔𝗟𝗜𝗗 𝗣𝗔𝗚𝗘 ]━━━◊
┋➥ 𝗨𝘀𝗲: ${prefix}𝗵𝗲𝗹𝗽 1  𝗼𝗿  ${prefix}𝗵𝗲𝗹𝗽 2
┕━━━━━━━━━━━━━━━━━━━━━◊`
      );
    }

    return sendPage(message, page, role, prefix, event.senderID);
  },

  // ───── Reply diye page change (reply "2" / "1") ─────
  onReply: async function ({ event, Reply, message }) {
    if (event.senderID !== Reply.author) return;

    const text = String(event.body || "").trim();
    if (!/^\d+$/.test(text)) return;

    const newPage = parseInt(text);
    if (newPage < 1 || newPage > TOTAL_PAGES || newPage === Reply.page) return;

    await changePage(message, event, Reply, newPage);
  },

  // ───── Reaction diye page change ─────
  onReaction: async function ({ event, Reaction, message }) {
    // Shudhu jei help command dise shei react korle kaj korbe
    if (event.userID !== Reaction.author) return;

    const reaction = event.reaction || "";
    let newPage = Reaction.page;

    if (reaction.includes("➡") && Reaction.page < TOTAL_PAGES) newPage++;
    else if (reaction.includes("⬅") && Reaction.page > 1) newPage--;
    else return;

    await changePage(message, event, Reaction, newPage);
  }
};