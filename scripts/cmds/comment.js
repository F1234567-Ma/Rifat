// update on 06/11/2026
// portfolio : https://rx.agi.bd

module.exports = {
  config: {
    name: "comment",
    version: "1.0.0",
    author: "rX",
    countDown: 5,
    role: 0,
    shortDescription: "Comment on a Facebook post",
    longDescription: "Post a comment on a Facebook post using the bot account. Reply to a message that contains the post link, or pass the post link/ID directly.",
    category: "facebook",
    guide: "{pn} <text> — reply to a post link\n{pn} <postURL|postID> <text>"
  },
  langs: {
    en: {
      missingText: "❌ | Please enter the comment text.",
      missingPost: "❌ | Reply to a message that contains a Facebook post link, or pass the post link/ID.",
      commenting: "⏳ | Posting comment...",
      success: "✅ | Comment posted successfully.\n🔗 %1",
      failed: "❌ | Failed to comment: %1"
    }
  },

  onStart: async function ({ api, event, args, message, getLang }) {
    const extractPostID = (str) => {
      if (!str) return null;
      const s = String(str);
      if (/^\d{6,}$/.test(s.trim())) return s.trim();
      const patterns = [
        /story_fbid=(\d+)/,
        /\/posts\/(\d+)/,
        /\/permalink\/(\d+)/,
        /\/videos\/(\d+)/,
        /[?&]fbid=(\d+)/,
        /\/photo\/?\?fbid=(\d+)/
      ];
      for (const re of patterns) {
        const m = s.match(re);
        if (m) return m[1];
      }
      const idm = s.match(/(\d{8,})/);
      return idm ? idm[1] : null;
    };

    let postID = null;
    let text = args.join(" ").trim();

    if (event.messageReply) {
      const reply = event.messageReply;
      const cand = [reply.body, ...(reply.attachments || []).map(a => a.url || a.sourceUrl || a.href || "")];
      for (const c of cand) {
        postID = extractPostID(c);
        if (postID) break;
      }
      if (!text) return message.reply(getLang("missingText"));
    } else {
      const first = args[0] || "";
      if (extractPostID(first) && args.length > 1) {
        postID = extractPostID(first);
        text = args.slice(1).join(" ").trim();
      }
      if (!text) return message.reply(getLang("missingText"));
      if (!postID) return message.reply(getLang("missingPost"));
    }

    if (!postID) return message.reply(getLang("missingPost"));
    if (typeof api.sendComment !== "function")
      return message.reply(getLang("failed", "this build has no sendComment API"));

    await message.reply(getLang("commenting"));
    try {
      await api.sendComment(text, postID);
      return message.reply(getLang("success", `https://www.facebook.com/${postID}`));
    } catch (err) {
      const msg = (err && (err.error || err.message)) || JSON.stringify(err);
      return message.reply(getLang("failed", typeof msg === "string" ? msg : JSON.stringify(msg).slice(0, 200)));
    }
  }
};
