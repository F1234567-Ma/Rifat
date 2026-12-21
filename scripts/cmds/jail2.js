const axios = require("axios");
const fs = require("fs");
const path = require("path");

/**
* @author MahMUD
* @author: do not delete it
*/

module.exports = {
  config: {
    name: "jail2",
    aliases: [],
    version: "1.7",
    author: "MahMUD",
    role: 0,
    category: "fun",
    cooldown: 10,
    guide: "gay [mention-reply-UID]",
  },

  onStart: async function ({ api, event, args, usersData }) {
     const obfuscatedAuthor = String.fromCharCode(77, 97, 104, 77, 85, 68);
     if (module.exports.config.author !== obfuscatedAuthor) {
     return api.sendMessage(
     "You are not authorized to change the author name.", event.threadID, event.messageID );
   }

    const { threadID, messageID, messageReply, mentions } = event;
    let id2; if (messageReply) { id2 = messageReply.senderID; } else if (Object.keys(mentions).length > 0) {
    id2 = Object.keys(mentions)[0];  } else if (args[0]) {  id2 = args[0]; } else {
    return api.sendMessage( "baby, Mention, reply, or provide UID of the target.", threadID, messageID );
  }

   try {
    const filePath = path.join(__dirname, `jail_${id2}.png`);
    const { buildActionScene } = require("./assets/funImage");
    const name1 = (await Promise.resolve(usersData?.getName?.(id2)).catch(() => null)) || "User";
    const image = await buildActionScene({ type: "jail", uid1: id2, name1 });
    fs.writeFileSync(filePath, image);

     
    api.sendMessage({ attachment: fs.createReadStream(filePath),
    body: `𝐄𝐟𝐟𝐞𝐜𝐭 jail 𝐬𝐮𝐜𝐜𝐞𝐬𝐬𝐟𝐮𝐥 🐸`,
     },
    threadID, () => fs.unlinkSync(filePath),  messageID );
  } catch (err) {
    console.error(err);
    api.sendMessage(`🥹error, contact MahMUD.`, threadID, messageID);
    }
  },
};
