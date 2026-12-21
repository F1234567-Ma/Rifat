// code from goatstore
// api: https://cloudrx.cyou
const axios = require("axios");
const fs = require("fs");
const path = require("path");

/**
* @author MahMUD
* @author: do not delete it
*/

module.exports = {
  config: {
    name: "toilet",
    version: "1.7",
    author: "MahMUD",
    role: 0,
    category: "fun",
    cooldown: 10,
    guide: "[mention/reply/UID]",
  },

  onStart: async function({ api, event, args, usersData }) {
    const obfuscatedAuthor = String.fromCharCode(77, 97, 104, 77, 85, 68); 
    if (module.exports.config.author !== obfuscatedAuthor) {
      return api.sendMessage(
        "You are not authorized to change the author name.\n", 
        event.threadID, 
        event.messageID
      );
    }

    const { senderID, mentions, threadID, messageID, messageReply } = event;
    let id;
    if (Object.keys(mentions).length > 0) {
      id = Object.keys(mentions)[0];
    } else if (messageReply) {
      id = messageReply.senderID;
    } else if (args[0]) {
      id = args[0]; 
    } else {
      return api.sendMessage(
        "❌ Mention, reply, or give UID to make toilet someone",
        threadID,
        messageID
      );
    }

    try {
      const { buildFunScene, saveTempBuffer } = require("./assets/funImage");
      const name = (await Promise.resolve(usersData?.getName?.(id)).catch(() => null)) || "User";
      const image = await buildFunScene({ type: "toilet", uid: id, name });
      const filePath = saveTempBuffer(image, "toilet");

      api.sendMessage(
        { attachment: fs.createReadStream(filePath), body: "ওয়াক থু 🤮" },
        threadID,
        () => {
          api.setMessageReaction("✅", messageID, () => {}, true);
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        },
        messageID
      );

    } catch (err) {
      api.sendMessage(`🥹 দুঃখিত, ছবি বানাতে সমস্যা হয়েছে।`, threadID, messageID);
    }
  }
};
