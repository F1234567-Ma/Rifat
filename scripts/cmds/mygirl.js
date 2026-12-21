const fs = require("fs");
const axios = require("axios");

module.exports.config = {
  name: "mygirl",
  version: "1.7",
  role: 0,
  author: "MahMUD",
  category: "fun",
  cooldowns: 5
};

module.exports.onStart = async ({ event, api, args, usersData }) => {
  const obfuscatedAuthor = String.fromCharCode(77, 97, 104, 77, 85, 68); 
    if (module.exports.config.author !== obfuscatedAuthor) {
      return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
    }
  try {
    const { threadID, messageID, senderID } = event;
    const mention = Object.keys(event.mentions)[0] || (event.messageReply && event.messageReply.senderID);

    if (!mention)
      return api.sendMessage("Please tag or reply to 1 person", threadID, messageID);

    const user1 = senderID;
    const user2 = mention;

    const imgPath = __dirname + `/cache/mygirl_${user1}_${user2}.png`;
    const { buildActionScene } = require("./assets/funImage");
    const name1 = (await Promise.resolve(usersData?.getName?.(user1)).catch(() => null)) || "User";
    const name2 = (await Promise.resolve(usersData?.getName?.(user2)).catch(() => null)) || "Partner";
    const image = await buildActionScene({ type: "myboy", uid1: user1, uid2: user2, name1, name2 });
    fs.writeFileSync(imgPath, image);

    api.sendMessage({
      body: `𝐓𝐇𝐀𝐓'𝐒 𝐌𝐀𝐇 𝐆𝐈𝐑𝐋 🖤`,
      attachment: fs.createReadStream(imgPath)
    }, threadID, () => fs.unlinkSync(imgPath), messageID);

  } catch (error) {
    console.error(error);
    api.sendMessage("🥹error, contact MahMUD.", event.threadID, event.messageID);
  }
};
