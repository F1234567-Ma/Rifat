"use strict";

// Music sticker command for GoatBot v3 (rs-rifat FCA).
//
// The FCA side already provides the feature:
//   api.searchMusic(query)                       -> catalogue tracks
//   api.sendMusicSticker(track, threadID, opts)  -> sticker / audio / both
//   api.sendMessage({ musicSticker: {...} })     -> XMA vinyl card
// (fca/src/api/messaging/searchMusic.js, sendMusicSticker.js and
//  fca/src/api/socket/sendMessage.js; the musicSticker payload handling
//  matches @eryxenxdev/fca-v2.)
// This command is the missing user-facing trigger: the repo shipped
// without a scripts/cmds/ folder, so nothing could call it from chat.
//
// Usage:
//   {prefix}ms <song name>        music sticker card
//   {prefix}ms -a <song name>     playable audio bubble
//   {prefix}ms -b <song name>     sticker card + audio
//   {prefix}ms -l <song name>     list 5 results, reply with a number
//   flags combine, e.g. {prefix}ms -l -a <song name>

async function react(message, emoji, messageID) {
  try {
    if (message && typeof message.reaction === "function")
      await message.reaction(emoji, messageID);
  } catch {}
}

async function sendTrack(api, event, message, track, mode) {
  await api.sendMusicSticker(track, event.threadID, { mode });
  await react(message, "✅", event.messageID);
}

module.exports = {
  config: {
    name: "musicsticker",
    aliases: ["ms", "msticker", "music"],
    version: "1.0.0",
    author: "RFT",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Send a song as a Messenger music sticker"
    },
    longDescription: {
      en: "Search the Messenger music catalogue and send the song as a music sticker card, a playable audio bubble, or both."
    },
    category: "music",
    guide: {
      en:
        "{pn} <song name> — music sticker card\n" +
        "{pn} -a <song name> — playable audio\n" +
        "{pn} -b <song name> — sticker + audio\n" +
        "{pn} -l <song name> — list theke number reply diye choose koro\n" +
        "Example: {pn} akash"
    }
  },

  onStart: async function ({ api, event, args, message }) {
    let mode = "sticker";
    let listMode = false;
    const words = [];

    for (const arg of args) {
      const flag = arg.toLowerCase();
      if (flag === "-s" || flag === "sticker") mode = "sticker";
      else if (flag === "-a" || flag === "audio") mode = "audio";
      else if (flag === "-b" || flag === "both") mode = "both";
      else if (flag === "-l" || flag === "list") listMode = true;
      else words.push(arg);
    }

    const query = words.join(" ").trim();
    if (!query) {
      return message.reply(
        "🎵 Song er nam dao!\n" +
        "Example: ms akash\n" +
        "Audio chaile: ms -a akash\n" +
        "List theke choose korte: ms -l akash"
      );
    }

    if (
      typeof api.searchMusic !== "function" ||
      typeof api.sendMusicSticker !== "function"
    ) {
      await react(message, "❌", event.messageID);
      return message.reply(
        "❌ Ei FCA build e music sticker support nai " +
        "(api.searchMusic / api.sendMusicSticker pawa gelo na)."
      );
    }

    await react(message, "⏳", event.messageID);

    try {
      const tracks = await api.searchMusic(query, { limit: 20 });

      if (!tracks || !tracks.length) {
        await react(message, "❌", event.messageID);
        return message.reply(`❌ "${query}" diye kono song pawa gelo na.`);
      }

      if (!listMode) {
        await sendTrack(api, event, message, tracks[0], mode);
        return;
      }

      const top = tracks.slice(0, 5);
      const list = top
        .map((track, i) =>
          `${i + 1}. ${track.title || "Unknown title"}` +
          (track.artist ? ` — ${track.artist}` : ""))
        .join("\n");

      const sent = await message.reply(
        `🎵 "${query}" er result:\n\n${list}\n\n` +
        "Jeita pathate chao, oi number ta reply dao (1-5)."
      );

      if (sent && sent.messageID && global.GoatBot && global.GoatBot.onReply) {
        global.GoatBot.onReply.set(sent.messageID, {
          commandName: "musicsticker",
          messageID: sent.messageID,
          author: event.senderID,
          tracks: top,
          mode
        });
      }
      await react(message, "✅", event.messageID);
    } catch (err) {
      console.error("[musicsticker]", err);
      await react(message, "❌", event.messageID);
      return message.reply(
        "❌ Music sticker pathate problem hoise.\n" +
        `Error: ${(err && err.message) || err}`
      );
    }
  },

  onReply: async function ({ api, event, Reply, message }) {
    if (event.senderID !== Reply.author) return;

    const choice = parseInt(event.body, 10);
    const track = Reply.tracks && Reply.tracks[choice - 1];

    if (!track) {
      return message.reply("❌ Thik number dao, jemon: 1, 2, 3, 4 ba 5");
    }

    await react(message, "⏳", event.messageID);
    try {
      await sendTrack(api, event, message, track, Reply.mode || "sticker");
      if (Reply.messageID && typeof api.unsendMessage === "function")
        api.unsendMessage(Reply.messageID).catch(() => {});
    } catch (err) {
      console.error("[musicsticker:onReply]", err);
      await react(message, "❌", event.messageID);
      return message.reply(
        "❌ Music sticker pathate problem hoise.\n" +
        `Error: ${(err && err.message) || err}`
      );
    }
  }
};
