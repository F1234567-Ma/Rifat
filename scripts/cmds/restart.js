const fs = require("fs-extra");
const os = require("os");

const BOT_NAME = "RS. CHAT BOT V3";

function stamp(date = new Date()) {
  const time = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const day = date.getDate();
  const month = date.toLocaleString("en-US", { month: "short" });
  return `${time} • ${day} ${month} ${date.getFullYear()}`;
}

function card(icon, lines, footer = stamp()) {
  return [
    `╭─〔 ${icon} ${BOT_NAME} 〕`,
    ...lines.map(line => (line ? `│ ${line}` : "│")),
    `╰─〔 ⏱ ${footer} 〕`
  ].join("\n");
}

module.exports = {
  config: {
    name: "restart",
    version: "1.2",
    author: "NTKhang", // updated by SaGor 
    countDown: 5,
    role: 2,
    description: {
      vi: "Khởi động lại bot",
      en: "Restart bot"
    },
    category: "admin",
    guide: {
      vi: "   {pn}: Khởi động lại bot",
      en: "   {pn}: Restart bot"
    }
  },

  langs: {
    vi: {
      restartting: "🔄 | Đang khởi động lại bot..."
    },
    en: {
      restartting: "🔄 | Restarting RS. CHAT BOT V3..."
    }
  },

  onLoad({ api }) {
    const tmpDir = `${__dirname}/tmp`;
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);

    const pathFile = `${tmpDir}/restart.txt`;
    if (fs.existsSync(pathFile)) {
      setTimeout(() => {
        try {
          const [tid, startTime] = fs.readFileSync(pathFile, "utf-8").split(" ");
          const restartTime = ((Date.now() - startTime) / 1000).toFixed(2);
          const now = new Date();
          const mem = process.memoryUsage();
          const usedMem = Math.round(mem.heapUsed / 1024 / 1024);
          const totalMem = Math.round(mem.heapTotal / 1024 / 1024);

          const msg = card("✅", [
            `⚡ Restart : ${restartTime}s`,
            `💾 Memory  : ${usedMem}MB / ${totalMem}MB`,
            `🔧 Server  : ${os.platform()} ${os.release()}`,
            "",
            "🟢 Status : Online & Ready"
          ], stamp(now));

          api.sendMessage(msg, tid);
          fs.unlinkSync(pathFile);
        } catch (e) {
          console.error("Restart message error:", e);
        }
      }, 2000);
    }
  },

  onStart: async function ({ message, event, getLang, api }) {
    const admins = global.GoatBot?.config?.adminBot || [];
    if (!admins.includes(event.senderID)) {
      return api.sendMessage(
        card("🚫", ["❌ Restricted to admins only"]),
        event.threadID
      );
    }

    const tmpDir = `${__dirname}/tmp`;
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir);
    const pathFile = `${tmpDir}/restart.txt`;

    fs.writeFileSync(pathFile, `${event.threadID} ${Date.now()}`);

    await message.reply(getLang("restartting"));

    process.exit(2);
  }
};
