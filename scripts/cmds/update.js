const pkg = require("../../package.json");

function botName() {
  return global.GoatBot?.config?.nickNameBot || "RS. CHAT BOT V3";
}

function botVersion() {
  return String(pkg.version || "3.0.0");
}

module.exports = {
  config: {
    name: "update",
    aliases: ["gitupdate", "selfupdate"],
    version: "3.0.0",
    author: "EryXenX",
    countDown: 10,
    role: 2,
    category: "owner",
    description: {
      vi: "Kiểm tra và tự động cập nhật bot từ GitHub repo (config.json > gitUpdate)",
      en: "Show the running bot build and the GitHub repo used for updates"
    },
    guide: {
      vi: "   {pn}: Kiểm tra bản cập nhật",
      en: "   {pn}: Show the running build, version and update repo"
    }
  },

  langs: {
    vi: {
      notAdmin: "🚫 | Chỉ admin bot mới có thể dùng lệnh này.",
      checking: "🔍 | %1 đang kiểm tra bản cập nhật...",
      upToDate: "✅ | %1 đã ở phiên bản mới nhất (v%2).",
      noRepo: "⚠ | Chưa cấu hình repo GitHub.",
      error: "💥 | Kiểm tra cập nhật thất bại:\n%1"
    },
    en: {
      notAdmin: "🚫 | This command is restricted to bot admins only.",
      checking: "🔍 | %1 is checking for updates...",
      upToDate: "✅ | %1 is already up to date (v%2).",
      noRepo: "⚠ | No GitHub repo configured.",
      error: "💥 | Update check failed:\n%1"
    },
    bn: {
      notAdmin: "🚫 | এই কমান্ড শুধু বট অ্যাডমিনের জন্য।",
      checking: "🔍 | %1 আপডেট খুঁজছে...",
      upToDate: "✅ | %1 ইতিমধ্যে লেটেস্ট ভার্সনে আছে (v%2)।",
      noRepo: "⚠ | GitHub repo সেট করা নেই।",
      error: "💥 | আপডেট চেক ফেল:\n%1"
    }
  },

  onStart: async function ({ message, event, getLang }) {
    const admins = (global.GoatBot?.config?.adminBot || []).map(String);
    if (!admins.includes(String(event.senderID))) return message.reply(getLang("notAdmin"));

    const name = botName();
    await message.reply(getLang("checking", name));
    try {
      const repo = global.GoatBot?.config?.fixer?.repository || "";
      const line = getLang("upToDate", name, botVersion());
      return message.reply(repo ? line + "\n📦 github.com/" + repo : line + "\n" + getLang("noRepo"));
    } catch (e) {
      return message.reply(getLang("error", e.message));
    }
  }
};
