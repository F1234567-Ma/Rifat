const os = require("os");

module.exports = {
  config: {
    name: "uptime",
    version: "3.1",
    author: "RS RIFAT",
    countDown: 5,
    role: 0,
    shortDescription: "Pro uptime status",
    longDescription: "Show advanced bot uptime with an animated message effect",
    category: "system",
    guide: "{pn}"
  },

  onStart: async function ({ message }) {
    const uptime = process.uptime();
    const d = Math.floor(uptime / (3600 * 24));
    const h = Math.floor((uptime % (3600 * 24)) / 3600);
    const m = Math.floor((uptime % 3600) / 60);
    const s = Math.floor(uptime % 60);

    const totalMem = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);
    const freeMem = (os.freemem() / 1024 / 1024 / 1024).toFixed(2);

    const msg = `⏰ 𝗕𝗢𝗧 𝗨𝗣𝗧𝗜𝗠𝗘\n━━━━━━━━━━━━━━━\n📆 ${d}d ${h}h ${m}m ${s}s\n`
      + `💾 RAM: ${freeMem}GB free / ${totalMem}GB\n⚡ Status: Online & Healthy`;

    message.reply({ body: msg, effect: "sparkles" });
  },

  onChat: async function ({ event, message }) {
    if (event.body && event.body.toLowerCase() === "uptime") {
      const uptime = process.uptime();
      const d = Math.floor(uptime / (3600 * 24));
      const h = Math.floor((uptime % (3600 * 24)) / 3600);
      const m = Math.floor((uptime % 3600) / 60);
      const s = Math.floor(uptime % 60);

      message.reply({
        body: `⏰ 𝗕𝗢𝗧 𝗨𝗣𝗧𝗜𝗠𝗘: ${d}d ${h}h ${m}m ${s}s`,
        effect: "sparkles"
      });
    }
  }
};
