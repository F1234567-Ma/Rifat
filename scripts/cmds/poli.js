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
      const styles = ["ultra detailed", "4k resolution", "realistic lighting", "artstation"];
      const seed = Date.now();

      const { generateAiImage } = require("./assets/funImage");

      const imagePaths = (await Promise.all(styles.map(async (style, i) => {
        try {
          const buffer = await generateAiImage(`${prompt}, ${style}`, { seed: seed + i });
          const filePath = path.join(cacheDir, `generated_${Date.now()}_${i}.png`);
          fs.writeFileSync(filePath, buffer);
          return filePath;
        } catch (e) {
          return null;
        }
      }))).filter(Boolean);

      if (!imagePaths.length) throw new Error("image generation failed");

      const attachments = imagePaths.map(p => fs.createReadStream(p));
      message.reply({
        body: "✅ | Here are images generated from your prompt:",
        attachment: attachments
      });

    } catch (error) {
      console.error("Image generation error:", error);
      message.reply("❌ | Couldn't generate images. Try again later.");
    }
  }
};
