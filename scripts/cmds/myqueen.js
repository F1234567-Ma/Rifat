const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

/**
* @author MahMUD
* @author: do not delete it
*/

module.exports = {
  config: {
    name: "myqueen",
    version: "1.7",
    author: "MahMUD",
    category: "love",
    guide: "{pn} @mention | reply | UID",
  },

  onStart: async function ({ api, usersData, event, args }) {
    const obfuscatedAuthor = String.fromCharCode(77, 97, 104, 77, 85, 68); 
    if (module.exports.config.author !== obfuscatedAuthor) {
      return api.sendMessage("You are not authorized to change the author name.\n", event.threadID, event.messageID);
    }
    const senderID = event.senderID;
    let target;

    const mention = Object.keys(event.mentions)[0];
    if (mention) target = mention;
    else if (event.messageReply) target = event.messageReply.senderID;
    else if (args[0] && /^\d+$/.test(args[0])) target = args[0];

    if (!target)
      return api.sendMessage(
        "❌ Mention, reply, or give UID to make someone your Queen!",
        event.threadID,
        event.messageID
      );

    const user1 = senderID;   
    const user2 = target;     

    const info1 = await usersData.get(user1);
    const info2 = await usersData.get(user2);

    const name1 = info1.name;
    const name2 = info2.name;

    try {
      const file = path.join(__dirname, `myqueen_${senderID}.png`);
      const { buildActionScene } = require("./assets/funImage");
      const image = await buildActionScene({ type: "myqueen", uid1: user1, uid2: user2, name1, name2 });
      fs.writeFileSync(file, image);

      api.sendMessage(
        {
          body: `𝐐𝐮𝐞𝐞𝐧 𝐨𝐟 𝐦𝐲 𝐡𝐞𝐚𝐫𝐭, 𝐫𝐮𝐥𝐞𝐫 𝐨𝐟 𝐦𝐲 𝐰𝐨𝐫𝐥𝐝 👸\n• ${name1}\n• ${name2}`,
          attachment: fs.createReadStream(file),
        },
        event.threadID,
        () => fs.unlinkSync(file),
        event.messageID
      );
    } catch (err) {
      api.sendMessage("🥹error, contact MahMUD." + err.message, event.threadID, event.messageID);
    }
  },
};
