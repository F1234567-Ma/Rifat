const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
  config: {
    name: "horny",
    aliases: ["hornyvid", "hvideo"],
    version: "1.7",
    role: 0,
    author: "MahMUD",
    category: "adult",
    guide: {
      en: "Use {pn} to get a random horny video."
    }
  },

  onStart: async function ({ api, event }) {
    const obfuscatedAuthor = String.fromCharCode(77, 97, 104, 77, 85, 68); 
    if (module.exports.config.author !== obfuscatedAuthor) {
      return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
    }
    
    try {
      api.sendMessage(
        "❌ | এই সার্ভিসটি আর কাজ করছে না। পরে আবার চেষ্টা করো।",
        event.threadID,
        event.messageID
      );
    } catch (e) {
      console.error("ERROR:", e);
      api.sendMessage("🥹error, contact MahMUD.", event.threadID, event.messageID);
    }
  }
};
