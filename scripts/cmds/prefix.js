const fs = require("fs-extra");

const BOT_NAME = "RS. CHAT BOT V3";

// এখানে আপনার ৪টি ভিডিও বা GIF এর ডাইরেক্ট লিংক বসান
const PREFIX_VIDEOS = [
  "https://files.catbox.moe/rr8dip.mp4",
  "https://files.catbox.moe/haj36u.mp4",
  "https://files.catbox.moe/jsxz8w.mp4",
  "https://files.catbox.moe/yuoyhr.mp4"
];

let videoIndex = 0; // প্রতিবার আলাদা আলাদা ভিডিও দেওয়ার জন্য

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatTime(date) {
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${minutes} ${ampm}`;
}

function formatDate(date) {
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function stamp(date = new Date()) {
  return `${formatTime(date)} • ${formatDate(date)}`;
}

function card(icon, lines, footer = stamp()) {
  return [
    `╭─〔 ${icon} ${BOT_NAME} 〕`,
    ...lines.map(line => (line ? `│ ${line}` : "│")),
    `╰─〔 ⏱ ${footer} 〕`
  ].join("\n");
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

      return message.reply(boxConfirm, (err, info) => {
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

      await message.reply(card("✅", [
        `👋 Hey ${changedByName}`,
        "",
        `🔧 Prefix updated : ${newPrefix}`,
        `🎯 Scope : ${setGlobal ? "Global" : "Thread"}`,
        `⚡ Global : ${global.GoatBot.config.prefix}`,
        `💬 Chat   : ${chatPrefix}`
      ]));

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

      // সিরিয়ালি একটির পর একটি ভিডিও সিলেক্ট করা
      const validLinks = PREFIX_VIDEOS.filter(url => url && url.trim() !== "");
      let stream = null;

      if (validLinks.length > 0) {
        const selectedVideoUrl = validLinks[videoIndex % validLinks.length];
        videoIndex = (videoIndex + 1) % validLinks.length;

        try {
          stream = await global.utils.getStreamFromURL(selectedVideoUrl);
        } catch (vidErr) {
          console.error("[prefix.js - Video error]", vidErr);
        }
      }

      return stream
        ? message.reply({ body: boxMessage, attachment: stream })
        : message.reply(boxMessage);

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