// update on 06/11/2026
// portfolio : https://rx.agi.bd

module.exports = {
  config: {
    name: "cover",
    aliases: ["setcover", "coverphoto"],
    version: "1.0.0",
    author: "rX",
    countDown: 10,
    role: 2,
    shortDescription: "Change the bot account's cover photo",
    longDescription: "Upload a new cover photo for the bot's Facebook profile. Reply to an image or send an image with the command.",
    category: "facebook",
    guide: "{pn} — reply to an image to set it as cover\n{pn} <imageURL>"
  },
  langs: {
    en: {
      missing: "❌ | Reply to an image, attach one, or pass an image URL.",
      changing: "⏳ | Uploading and setting the cover photo...",
      success: "✅ | Cover photo updated.%1",
      failed: "❌ | Failed to change cover: %1"
    }
  },

  onStart: async function ({ api, event, args, message, getLang }) {
    if (typeof api.changeCover !== "function")
      return message.reply(getLang("failed", "this build has no changeCover API"));

    let image = null;
    const urlArg = args.find(a => /^https?:\/\//i.test(a));
    if (urlArg) image = urlArg;
    if (!image && event.messageReply && event.messageReply.attachments) {
      const a = event.messageReply.attachments.find(x => x.type === "photo" || x.type === "image");
      if (a) image = a.url || a.sourceUrl || a.thumbnailUrl;
    }
    if (!image && event.attachments) {
      const a = event.attachments.find(x => x.type === "photo" || x.type === "image");
      if (a) image = a.url || a.sourceUrl || a.thumbnailUrl;
    }
    if (!image) return message.reply(getLang("missing"));

    await message.reply(getLang("changing"));
    try {
      const res = await api.changeCover(image);
      return message.reply(getLang("success", res && res.url ? `\n🔗 ${res.url}` : ""));
    } catch (err) {
      const msg = (err && (err.error || err.message)) || JSON.stringify(err);
      return message.reply(getLang("failed", typeof msg === "string" ? msg : JSON.stringify(msg).slice(0, 200)));
    }
  }
};
