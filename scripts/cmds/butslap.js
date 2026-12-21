const axios = require("axios");
const fs = require("fs");
const path = require("path");

/**
* @author MahMUD
* @author: do not delete it
*/

module.exports = {
  config: {
    name: "butslap",
    aliases: ["buttslap"],
    version: "1.7",
    author: "MahMUD",
    role: 0,
    category: "fun",
    cooldown: 8,
    guide: "slap [mention/reply/UID]",
  },

  onStart: async function ({ api, event, args, usersData }) {
    const obfuscatedAuthor = String.fromCharCode(77, 97, 104, 77, 85, 68);
    if (module.exports.config.author !== obfuscatedAuthor) {
      return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
    }

    const { threadID, messageID, messageReply, mentions, senderID } = event;
    const type = args[0];

    if (!type) return api.sendMessage("Use: fun slap @tag", threadID, messageID);

    let id = senderID;
    let id2;

    if (messageReply) {
      id2 = messageReply.senderID;
    } else if (Object.keys(mentions).length > 0) {
      id2 = Object.keys(mentions)[0];
    } else if (args[1]) {
      id2 = args[1];
    } else {
      return api.sendMessage("Mention, reply, or provide UID of the target.", threadID, messageID);
    }

    try {
      const filePath = path.join(__dirname, `slap_${id2}.png`);
      const { buildActionScene } = require("./assets/funImage");
      const name1 = (await Promise.resolve(usersData?.getName?.(id)).catch(() => null)) || "User";
      const name2 = (await Promise.resolve(usersData?.getName?.(id2)).catch(() => null)) || "Partner";
      const image = await buildActionScene({ type: "buttslap", uid1: id, uid2: id2, name1, name2 });
      fs.writeFileSync(filePath, image);

      api.sendMessage(
        {
          attachment: fs.createReadStream(filePath),
          body: `Effect: buttslap successful 💥`
        },
        threadID,
        () => fs.unlinkSync(filePath),
        messageID
      );
    } catch (err) {
      console.error(err);
      api.sendMessage(`🥹error, contact MahMUD.`, threadID, messageID);
    }
  }
};
