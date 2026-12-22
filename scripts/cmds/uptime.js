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
  return (bytes / 1024 / 1024 / 1024).toFixed(2);
}

function mb(bytes) {
  return Math.round(bytes / 1024 / 1024);
}

function buildCard() {
  const { d, h, m, s } = splitUptime(process.uptime());
  const mem = process.memoryUsage();
  const commandCount = global.GoatBot && global.GoatBot.commands ? global.GoatBot.commands.size : 0;

  return card("⏱", [
    "🟢 Status    : Online & Running",
    `⌛ Uptime    : ${d}d ${h}h ${m}m ${s}s`,
    `📅 Started   : ${startedAt()}`,
    "",
    `💻 Platform  : ${os.platform()} ${os.arch()}`,
    `🧠 Heap      : ${mb(mem.heapUsed)} / ${mb(mem.heapTotal)} MB`,
    `🗄 RAM       : ${gb(os.freemem())} / ${gb(os.totalmem())} GB free`,
    `⚙️ CPU       : ${os.cpus().length} cores • load ${os.loadavg()[0].toFixed(2)}`,
    "",
    `🟩 Node      : ${process.version}`,
    `📦 Commands  : ${commandCount}`
  ]);
}

function isAdmin(senderID) {
  const admins = (global.GoatBot && global.GoatBot.config && global.GoatBot.config.adminBot) || [];
  return admins.includes(String(senderID));
}

module.exports = {
  config: {
    name: "uptime",
    version: "3.1",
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
