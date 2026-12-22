const os = require("os");
const { card, stamp } = require("./assets/msgCard");

function splitUptime(seconds) {
  return {
    d: Math.floor(seconds / 86400),
    h: Math.floor((seconds % 86400) / 3600),
    m: Math.floor((seconds % 3600) / 60),
    s: Math.floor(seconds % 60)
  };
}

function startedAt() {
  return stamp(new Date(Date.now() - process.uptime() * 1000));
}

function gb(bytes) {
  return (bytes / 1024 / 1024 / 1024).toFixed(1);
}

function mb(bytes) {
  return Math.round(bytes / 1024 / 1024);
}

// Kept short on purpose: Messenger drops the effect on very long bodies, and a
// short card is what makes the animation show up.
function buildCard() {
  const { d, h, m, s } = splitUptime(process.uptime());
  const mem = process.memoryUsage();
  const commandCount = global.GoatBot && global.GoatBot.commands ? global.GoatBot.commands.size : 0;

  return card("⏱", [
    `🟢 Online  • ${d}d ${h}h ${m}m ${s}s`,
    `📅 Since   • ${startedAt()}`,
    "",
    `💻 ${os.platform()} ${os.arch()} • ${os.cpus().length} cores`,
    `🧠 ${mb(mem.heapUsed)}/${mb(mem.heapTotal)} MB • 🗄 ${gb(os.freemem())} GB free`,
    `🟩 Node ${process.version} • 📦 ${commandCount} cmds`
  ]);
}

function isAdmin(senderID) {
  const admins = (global.GoatBot && global.GoatBot.config && global.GoatBot.config.adminBot) || [];
  return admins.includes(String(senderID));
}

module.exports = {
  config: {
    name: "uptime",
    version: "3.2",
    author: "RS RIFAT",
    countDown: 5,
    role: 0,
    shortDescription: "Pro uptime status",
    longDescription: "Show advanced bot uptime",
    category: "system",
    guide: "{pn}"
  },

  onStart: async function ({ api, event }) {
    return global.utils.sendMessageWithEffect(api, { body: buildCard() }, event.threadID, null, event.messageID);
  },

  // Prefix-less "uptime" is admin-only: a plain member typing it must not
  // trigger the command.
  onChat: async function ({ api, event }) {
    if (!event.body || event.body.trim().toLowerCase() !== "uptime")
      return;
    if (!isAdmin(event.senderID))
      return;

    return global.utils.sendMessageWithEffect(api, { body: buildCard() }, event.threadID, null, event.messageID);
  }
};
