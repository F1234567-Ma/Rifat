const fs = require("fs-extra");
const { card } = require("./assets/msgCard");

const PREFIX_VIDEOS = [
  "https://files.catbox.moe/rr8dip.mp4",
  "https://files.catbox.moe/haj36u.mp4",
  "https://files.catbox.moe/jsxz8w.mp4",
  "https://files.catbox.moe/yuoyhr.mp4"
];
const PREFIX_CHECK_GIF = "https://files.catbox.moe/ddo1rt.gif";

let videoIndex = 0;

// Rotates through PREFIX_VIDEOS so consecutive "prefix" calls show different
// clips, falling back to the static GIF if the chosen video cannot be fetched.
async function prefixMedia() {
  const links = PREFIX_VIDEOS.filter(url => url && url.trim() !== "");
  if (links.length) {
    const url = links[videoIndex % links.length];
    videoIndex = (videoIndex + 1) % links.length;
    try {
      const stream = await global.utils.getStreamFromURL(url);
      if (stream) return stream;
    } catch (vidErr) {
      console.error("[prefix.js - video error]", vidErr && vidErr.message ? vidErr.message : vidErr);
    }
  }
  try {
    return await global.utils.getStreamFromURL(PREFIX_CHECK_GIF);
  } catch (gifErr) {
    console.error("[prefix.js - GIF error]", gifErr && gifErr.message ? gifErr.message : gifErr);
    return null;
  }
}

// Messenger effects are picked per message and never twice in a row, so each
// reply animates differently. Avatar effects need their own GIF upload, so the
// "prefix" info card (which already carries a GIF) sticks to text effects.
const TEXT_EFFECTS = ["hearts", "gift", "confetti", "fire", "halloween", "nomnom", "newyear", "valentine", "antivalentine"];
const AVATAR_EFFECTS = ["avatar_love", "avatar_angry", "avatar_laugh", "avatar_cry"];
const ALL_EFFECTS = TEXT_EFFECTS.concat(AVATAR_EFFECTS);

let lastEffect = null;

function pickEffect(pool = ALL_EFFECTS) {
  const choices = pool.filter(effect => effect !== lastEffect);
  const effect = (choices.length ? choices : pool)[Math.floor(Math.random() * (choices.length ? choices.length : pool.length))];
  lastEffect = effect;
  return effect;
}

// Sends with a random effect, and retries the same form without the effect if
// the effect send is rejected, so a reply is never lost to an effect failure.
async function sendEffect(api, threadID, form, replyTo, callback, pool) {
  const withEffect = { ...form, textEffect: pickEffect(pool) };
  try {
    return replyTo
      ? await api.sendMessage(withEffect, threadID, callback, replyTo)
      : await api.sendMessage(withEffect, threadID, callback);
  } catch (err) {
    console.error("[prefix.js - effect send]", err && (err.error || err.message) ? (err.error || err.message) : err);
    return replyTo
      ? await api.sendMessage(form, threadID, callback, replyTo)
      : await api.sendMessage(form, threadID, callback);
  }
}

async function getUserFirstName(api, userID) {
  try {
    const userInfo = await api.getUserInfo(userID);
    const name = userInfo[userID] && userInfo[userID].name;
    if (name) return name.split(" ")[0] || name;
  } catch (err) {
    console.error("[prefix.js - getUserFirstName]", err);
  }
  return "User";
}

function uptimeText() {
  const total = Math.floor(process.uptime());
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  return `${hours}h ${minutes}m ${seconds}s`;
}

module.exports = {
  config: {
    name: "prefix",
    version: "2.4",
    author: "Azadx69x",
    countDown: 5,
    role: 0,
    description: "Change or check bot prefix in your chat or globally group",
    category: "config",
    guide: {
      en: "   {pn} <new prefix>: change prefix in your chat\n"
        + "   Example: {pn} #\n"
        + "   {pn} <new prefix> -g: change prefix globally (admin only)\n"
        + "   Example: {pn} # -g\n"
        + "   {pn} reset: reset prefix in your chat\n"
        + "   {pn} or just type 'prefix' to check current prefix",
      vi: "   {pn} <new prefix>: change prefix in your chat\n"
        + "   Example: {pn} #\n"
        + "   {pn} <new prefix> -g: change prefix globally (admin only)\n"
        + "   Example: {pn} # -g\n"
        + "   {pn} reset: reset prefix in your chat\n"
        + "   {pn} or just type 'prefix' to check current prefix"
    }
  },

  langs: {
    en: {
      reset: "✅ Prefix has been reset to default: %1",
      onlyAdmin: "⛔ Only admin can change system-wide prefix",
      confirmGlobal: "Please react to confirm system-wide prefix change",
      confirmThisThread: "Please react to confirm thread prefix change",
      successGlobal: "✅ System-wide prefix changed to: %1",
      successThisThread: "✅ Thread prefix changed to: %1",
      myPrefix: "🌐 System prefix: %1\n🛸 Thread prefix: %2"
    },
    vi: {
      reset: "Đã reset prefix về mặc định: %1",
      onlyAdmin: "Chỉ admin mới có thể thay đổi prefix toàn hệ thống",
      confirmGlobal: "Vui lòng react để xác nhận thay đổi prefix toàn hệ thống",
      confirmThisThread: "Vui lòng react để xác nhận thay đổi prefix nhóm chat",
      successGlobal: "Đã thay đổi prefix toàn hệ thống: %1",
      successThisThread: "Đã thay đổi prefix nhóm chat: %1",
      myPrefix: "🌐 System prefix: %1\n🛸 Thread prefix: %2"
    }
  },

  onStart: async function (ctx) {
    try {
      const { message, role, args, commandName, event, threadsData, getLang, api } = ctx;

      if (!args[0]) {
        return message.SyntaxError?.();
      }

      if (args[0] === "reset") {
        await threadsData.set(event.threadID, null, "data.prefix");
        return message.reply(getLang("reset", global.GoatBot.config.prefix));
      }

      const newPrefix = args[0];
      const formSet = {
        commandName,
        author: event.senderID,
        newPrefix,
        timestamp: Date.now()
      };

      if (args[1] === "-g") {
        if (role < 2) return message.reply(getLang("onlyAdmin"));
        formSet.setGlobal = true;
      } else {
        formSet.setGlobal = false;
      }

      const userName = await getUserFirstName(api, event.senderID);
      const currentPrefix = formSet.setGlobal
        ? global.GoatBot.config.prefix
        : ((await threadsData.get(event.threadID, "data.prefix")) || global.GoatBot.config.prefix);

      const boxConfirm = card("🤖", [
        `👋 Hey ${userName}`,
        "",
        `🔧 Prefix : ${currentPrefix} → ${newPrefix}`,
        `🎯 Scope  : ${formSet.setGlobal ? "Global" : "Thread"}`,
        "",
        "👍 React to confirm"
      ]);

      return sendEffect(api, event.threadID, { body: boxConfirm }, null, (err, info) => {
        if (err) {
          console.error("[prefix.js - reply error]", err);
          return;
        }

        if (!global.GoatBot.onReaction) {
          global.GoatBot.onReaction = new Map();
        }

        formSet.messageID = info.messageID;
        formSet.userName = userName;
        global.GoatBot.onReaction.set(info.messageID, formSet);

        setTimeout(() => {
          if (global.GoatBot.onReaction && global.GoatBot.onReaction.has(info.messageID)) {
            global.GoatBot.onReaction.delete(info.messageID);
          }
        }, 30 * 60 * 1000);
      });
    } catch (err) {
      console.error("[prefix.js - onStart]", err);
      return ctx.message.reply(card("⚠️", [
        "❌ Prefix change failed",
        `📝 ${err.message || "Unknown error"}`
      ]));
    }
  },

  onReaction: async function (ctx) {
    try {
      const { message, threadsData, event, Reaction, api } = ctx;

      if (!Reaction || event.userID !== Reaction.author) {
        return;
      }

      const { newPrefix, setGlobal, messageID, userName } = Reaction;
      const changedByName = userName || await getUserFirstName(api, event.userID);

      if (setGlobal) {
        global.GoatBot.config.prefix = newPrefix;
        try {
          fs.writeFileSync(global.client.dirConfig, JSON.stringify(global.GoatBot.config, null, 2));
        } catch (err) {
          console.error("[prefix.js - write config]", err);
          throw new Error("Failed to save global configuration");
        }
      } else {
        await threadsData.set(event.threadID, newPrefix, "data.prefix");
      }

      const chatPrefix = setGlobal
        ? newPrefix
        : ((await threadsData.get(event.threadID, "data.prefix")) || global.GoatBot.config.prefix);

      await sendEffect(api, event.threadID, {
        body: card("✅", [
          `👋 Hey ${changedByName}`,
          "",
          `🔧 Prefix updated : ${newPrefix}`,
          `🎯 Scope : ${setGlobal ? "Global" : "Thread"}`,
          `⚡ Global : ${global.GoatBot.config.prefix}`,
          `💬 Chat   : ${chatPrefix}`
        ])
      });

      try {
        await message.unsend(messageID);
      } catch (unsendErr) {
        console.error("[prefix.js - unsend error]", unsendErr);
      }

      if (global.GoatBot.onReaction && global.GoatBot.onReaction.has(messageID)) {
        global.GoatBot.onReaction.delete(messageID);
      }

    } catch (err) {
      console.error("[prefix.js - onReaction]", err);
      return ctx.message.reply(card("⚠️", [
        "❌ Reaction failed",
        `📝 ${err.message || "Unknown error"}`
      ]));
    }
  },

  onChat: async function (ctx) {
    try {
      const { event, message, api, threadsData } = ctx;

      const msgBody = event.body ? event.body.trim().toLowerCase() : "";
      if (msgBody !== "prefix") return;

      const userName = await getUserFirstName(api, event.senderID);

      let memberCount = "?";
      try {
        const threadInfo = await api.getThreadInfo(event.threadID);
        memberCount = String(threadInfo.participantIDs.length);
      } catch (err) {
        console.error("[prefix.js - getThreadInfo]", err);
      }

      let threadPrefix = null;
      try {
        threadPrefix = await threadsData.get(event.threadID, "data.prefix");
      } catch (err) {
        console.error("[prefix.js - get thread prefix]", err);
      }

      const globalPrefix = global.GoatBot.config.prefix;

      const boxMessage = card("🤖", [
        `👋 Hey ${userName}`,
        "",
        `⚡ Global : ${globalPrefix}`,
        `💬 Chat   : ${threadPrefix || globalPrefix}`,
        "",
        `🕰 Uptime : ${uptimeText()}`,
        `👥 Members : ${memberCount}`
      ]);

      const stream = await prefixMedia();
      const form = stream ? { body: boxMessage, attachment: stream } : { body: boxMessage };
      return sendEffect(api, event.threadID, form, event.messageID, null, TEXT_EFFECTS);

    } catch (err) {
      console.error("[prefix.js - onChat]", err);
      return ctx.message.reply(card("⚠️", [
        "❌ Prefix info failed",
        `📝 ${err.message || "Unknown error"}`
      ]));
    }
  },

  onLoad: function () {
    if (global.prefixCleanupInterval) {
      clearInterval(global.prefixCleanupInterval);
    }

    global.prefixCleanupInterval = setInterval(() => {
      if (global.GoatBot.onReaction) {
        const now = Date.now();
        let cleaned = 0;

        for (const [messageID, data] of global.GoatBot.onReaction.entries()) {
          if (now - (data.timestamp || 0) > 30 * 60 * 1000) {
            global.GoatBot.onReaction.delete(messageID);
            cleaned++;
          }
        }

        if (cleaned > 0) {
          console.log(`[prefix.js] Cleaned up ${cleaned} stale reactions`);
        }
      }
    }, 10 * 60 * 1000);
  },

  onUnload: function () {
    if (global.prefixCleanupInterval) {
      clearInterval(global.prefixCleanupInterval);
      delete global.prefixCleanupInterval;
    }
  }
};
