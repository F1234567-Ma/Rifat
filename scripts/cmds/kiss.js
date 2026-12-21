const axios = require("axios");
const fs = require("fs");
const path = require("path");

/**
 * @author MahMUD
 * @author: do not delete it
 */

module.exports = {
  config: {
    name: "kiss",
    version: "1.7",
    author: "MahMUD",
    countDown: 5,
    role: 0,
    longDescription: "Generate anime-style kiss image",
    category: "love",
    guide: "{pn} @mention"
  },

  onStart: async function ({ message, event, api, usersData }) {
    try {
      const obfuscatedAuthor = String.fromCharCode(77, 97, 104, 77, 85, 68);
      if (module.exports.config.author.trim() !== obfuscatedAuthor) {
        return api.sendMessage(
          "❌ | You are not authorized to change the author name.",
          event.threadID,
          event.messageID
        );
      }

      const mention = Object.keys(event.mentions);
      if (mention.length === 0) {
        return message.reply("Please mention someone to kiss 💋");
      }

      const senderID = event.senderID;
      const targetID = mention[0];

      const imgPath = path.join(
        __dirname,
        `kiss_${senderID}_${targetID}.png`
      );
      const { buildActionScene } = require("./assets/funImage");
      const name1 = (await Promise.resolve(usersData?.getName?.(senderID)).catch(() => null)) || "User";
      const name2 = (await Promise.resolve(usersData?.getName?.(targetID)).catch(() => null)) || "Partner";
      const image = await buildActionScene({ type: "kiss", uid1: senderID, uid2: targetID, name1, name2 });
      fs.writeFileSync(imgPath, image);

      message.reply({
        body: "💋 Here’s your kiss image!",
        attachment: fs.createReadStream(imgPath)
      });

      setTimeout(() => {
        if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
      }, 10000);

    } catch (err) {
      console.error("Error in kiss command:", err.message || err);
      message.reply("🥹 error, contact MahMUD.");
    }
  }
};
