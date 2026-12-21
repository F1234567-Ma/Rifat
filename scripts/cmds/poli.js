const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "poli",
    author: "MahMUD",
    version: "1.7",
    cooldowns: 10,
    role: 0,
    category: "ai-image",
    guide: {
      en: "{p}poli <prompt>"
    }
  },

  onStart: async function ({ message, args, api, event }) {
    if (args.length === 0) {
      return api.sendMessage("❌ | Please provide a prompt.", event.threadID, event.messageID);
    }

    const prompt = args.join(" ");
    const cacheDir = path.join(__dirname, "cache");
    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir);

    api.sendMessage("𝐖𝐚𝐢𝐭 𝐤𝐨𝐫𝐨 𝐣𝐚𝐧 <😘", event.threadID, event.messageID);

    try {
      const { generateAiImage } = require("./assets/funImage");
      const buffer = await generateAiImage(`${prompt}, ultra detailed, 4k, cinematic lighting`, { seed: Date.now(), attempts: 2 });
      const filePath = path.join(cacheDir, `generated_${Date.now()}.png`);
      fs.writeFileSync(filePath, buffer);

      return message.reply({
        body: `✅ | 🎨 ${prompt.slice(0, 120)}`,
        attachment: fs.createReadStream(filePath)
      }, () => {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      });

    } catch (error) {
      console.error("Image generation error:", error.message);
      return message.reply("❌ | AI ছবি সার্ভিস এখন ব্যস্ত (ফ্রি লিমিট), ৪৫ সেকেন্ড পর আবার চেষ্টা করো।");
    }
  }
};
