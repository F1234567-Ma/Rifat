module.exports = {
  config: {
    name: "intro",
    version: "1.0.6",
    author: "RS RIFAT",
    countDown: 5,
    role: 0,
    description: "Aesthetic Intro",
    category: "fun",
    guide: "{pn}"
  },

  onStart: async function ({ api, event }) {
    const msg = `
╭─── ✨ 𝐈𝐍𝐓𝐑𝐎 ✨ ───╮

🖤 𝐍𝐚𝐦𝐞 : 𝐀𝐫𝐢𝐲𝐚𝐧 𝐀𝐡𝐦𝐞𝐝
📍 𝐅𝐫𝐨𝐦 : 𝐃𝐡𝐚𝐤𝐚, 𝐊𝐞𝐫𝐚𝐧𝐢𝐠𝐚𝐧𝐣
🎂 𝐀𝐠𝐞 : 𝟐𝟏
💋 𝐑𝐥𝐬 : 𝐇𝐢𝐝𝐝𝐞𝐧
🌙 𝐕𝐢𝐛𝐞 : 𝐃𝐚𝐫𝐤 𝐀𝐧𝐠𝐞𝐥

╰─── 🦋 𝐃𝐀𝐑𝐊 𝐀𝐍𝐆𝐄𝐋𝐒 🦋 ───╯
    `;

    const attachment = await global.utils.getStreamFromURL("https://files.catbox.moe/csx94c.gif");

    return api.sendMessage({
      body: msg,
      attachment: attachment
    }, event.threadID, event.messageID);
  }
};