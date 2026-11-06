// update on 06/11/2026
// portfolio : https://rx.agi.bd

module.exports = {
  config: {
    name: "approve",
    aliases: ["approvemember", "pending"],
    version: "1.0.0",
    author: "rX",
    countDown: 5,
    role: 1,
    shortDescription: "Approve or list pending group members",
    longDescription: "Approve/deny pending members of a group or list the approval queue. Use in a group; the bot must be an admin.",
    category: "group",
    guide: "{pn} list — show pending members\n{pn} all — approve everyone pending\n{pn} <uid | @tag | reply> — approve that member\n{pn} -d <uid | @tag | reply> — deny that member"
  },
  langs: {
    en: {
      notGroup: "❌ | This command can only be used in a group.",
      notAdmin: "❌ | You need to be a group admin to use this command.",
      noPending: "✅ | There are no pending members to approve.",
      queue: "📋 | Pending members (%1):\n%2",
      approving: "⏳ | Approving %1 member(s)...",
      approved: "✅ | Approved %1 member(s):\n%2",
      denied: "✅ | Denied %1 member(s):\n%2",
      noTarget: "❌ | Reply to a member, mention them, or pass their user ID.",
      failed: "❌ | Failed: %1"
    }
  },

  onStart: async function ({ api, event, args, message, getLang }) {
    if (!event.isGroup) return message.reply(getLang("notGroup"));

    const threadID = event.threadID;

    if (typeof api.approveGroupMember !== "function" && typeof api.getThreadInfo !== "function")
      return message.reply(getLang("failed", "this build has no group-approval API"));

    const sub = (args[0] || "").toLowerCase();
    const deny = sub === "-d" || sub === "deny" || sub === "reject";
    const wantList = sub === "list" || sub === "queue" || sub === "-l" || args.length === 0;

    const getQueue = async () => {
      const info = await api.getThreadInfo(threadID);
      return (info && info.approvalQueue) || [];
    };

    if (wantList && !deny) {
      try {
        const queue = await getQueue();
        if (!queue.length) return message.reply(getLang("noPending"));
        const lines = queue.map((q, i) => `${i + 1}. ${q.requesterID}`).join("\n");
        return message.reply(getLang("queue", queue.length, lines));
      } catch (err) {
        return message.reply(getLang("failed", (err && (err.error || err.message)) || String(err)));
      }
    }

    // Collect targets
    let targets = [];
    if (sub === "all") {
      try {
        targets = (await getQueue()).map(q => q.requesterID);
      } catch (err) {
        return message.reply(getLang("failed", (err && (err.error || err.message)) || String(err)));
      }
      if (!targets.length) return message.reply(getLang("noPending"));
    } else {
      const mentions = event.mentions ? Object.keys(event.mentions) : [];
      if (event.messageReply && event.messageReply.senderID) targets.push(event.messageReply.senderID);
      if (mentions.length) targets = targets.concat(mentions);
      const idArg = args.find(a => /^\d{6,}$/.test(a));
      if (idArg) targets.push(idArg);
      targets = [...new Set(targets)];
      if (!targets.length) return message.reply(getLang("noTarget"));
    }

    await message.reply(getLang("approving", targets.length));
    const ok = [];
    const fail = [];
    for (const uid of targets) {
      try {
        await api.approveGroupMember(threadID, uid, !deny);
        ok.push(uid);
      } catch (err) {
        fail.push(`${uid} (${(err && (err.error || err.message)) || "error"})`);
      }
    }
    const body = ok.join("\n") + (fail.length ? "\n⚠️ " + fail.join("\n") : "");
    return message.reply(getLang(deny ? "denied" : "approved", ok.length, body || "-"));
  }
};
