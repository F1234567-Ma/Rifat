// update on 06/11/2026
// portfolio : https://rx.agi.bd

module.exports = {
  config: {
    name: "poke",
    aliases: ["pokes"],
    version: "1.0.0",
    author: "rX",
    countDown: 5,
    role: 0,
    shortDescription: "Poke a Facebook user",
    longDescription: "Poke a user on Facebook. Reply to a message, mention them, or pass their user ID.",
    category: "facebook",
    guide: "{pn} <uid | @tag | reply>"
  },
  langs: {
    en: {
      missing: "❌ | Reply to a message, mention the user, or pass their user ID.",
      poking: "⏳ | Poking %1...",
      success: "✅ | Poked %1.",
      failed: "❌ | Failed to poke: %1"
    }
  },

  onStart: async function ({ api, event, args, message, getLang }) {
    if (typeof api.poke !== "function")
      return message.reply(getLang("failed", "this build has no poke API"));

    let uid = null;
    const mentions = event.mentions ? Object.keys(event.mentions) : [];
    if (mentions.length) uid = mentions[0];
    if (!uid && event.messageReply && event.messageReply.senderID) uid = event.messageReply.senderID;
    if (!uid) uid = args.find(a => /^\d{6,}$/.test(a));
    if (!uid) return message.reply(getLang("missing"));

    await message.reply(getLang("poking", uid));
    try {
      await api.poke(uid);
      return message.reply(getLang("success", uid));
    } catch (err) {
      const msg = (err && (err.error || err.message)) || JSON.stringify(err);
      return message.reply(getLang("failed", typeof msg === "string" ? msg : JSON.stringify(msg).slice(0, 200)));
    }
  }
};
