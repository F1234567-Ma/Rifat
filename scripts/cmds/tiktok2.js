const axios = require("axios");
const fs = require("fs");
const path = require("path");

function isAdmin(senderID) {
  const admins = (global.GoatBot.config && global.GoatBot.config.adminBot) || [];
  return admins.map(String).includes(String(senderID));
}

module.exports = {
  config: {
    name: "tiktok2",
    aliases: ["tikt"],
    version: "1.2",
    author: "Azadx69x",
    role: 0,
    shortDescription: "Random TikTok video",
    longDescription: "Send random TikTok video",
    category: "media"
  },

  onStart: async function ({ message, args }) {
    return this.run({ message, args });
  },

  // Prefix-less use is for bot admins only; everyone else must type the prefix.
  // When config.noPrefix is on, the handler already routes admin messages to
  // onStart, so replying here too would send two answers.
  onChat: async function ({ message, event }) {
    if (!event.body) return;
    if (global.GoatBot.config.noPrefix?.enable === true) return;
    if (!isAdmin(event.senderID)) return;

    const match = event.body.trim().match(/^(?:tt|tiktok)\s+(.+)$/i);
    if (!match) return;

    return this.run({ message, args: match[1].trim().split(/\s+/) });
  },

  run: async function ({ message, args }) {
    try {
      const query = args.join(" ");
      if (!query) return message.reply("⚠️ Please enter a search keyword!");

      await message.reply(`🔍 Searching for *${query}*...`);

      const apiUrl = `https://azadx69x-tiktok-api.vercel.app/tiktok/search?query=${encodeURIComponent(query)}`;
      const { data } = await axios.get(apiUrl);

      if (!data?.list?.length) return message.reply("❌ No video found!");

      const random = data.list[Math.floor(Math.random() * data.list.length)];
      const videoUrl = random.play;
      const title = random.title || "Unknown";
      const author = random.author?.nickname || "Unknown";

      const filePath = path.join(__dirname, `tiktok_${Date.now()}.mp4`);

      const writer = fs.createWriteStream(filePath);
      const response = await axios({ url: videoUrl, responseType: "stream" });
      response.data.pipe(writer);

      writer.on("finish", async () => {
        await message.reply({
          body:
`━━━━━━━━━━━━━━━━━━━━━
   ✨ TikTok Video Fetched!
╭─╼━━━━━━━━━━━━━━╾─╮
│ 🔍 Search: ${query}
│ 🎞️ Title: ${title}
│ 👤 Creator: ${author}
╰─╼━━━━━━━━━━━━━━╾─╯
   💫 Made by: Azadx69x
━━━━━━━━━━━━━━━━━━━━━━`,
          attachment: fs.createReadStream(filePath)
        });

        fs.unlinkSync(filePath);
      });

      writer.on("error", () => message.reply("❌ Error saving video!"));

    } catch (err) {
      console.error(err);
      return message.reply("❌ Error fetching video!");
    }
  }
};
