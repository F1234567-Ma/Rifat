module.exports = {
config: {
name: "music",
aliases: ["ms", "msticker", "musics"],
version: "2.0.0",
author: "RS Rifat",
countDown: 5,
role: 0,
shortDescription: "Search a song and send it as audio or a music sticker",
longDescription: "Searches the Messenger music catalogue and sends the best match: audio by default, music sticker with -s.",
category: "media",
guide: {
en: "   {pn} <song name> → audio\n   {pn} -s <song name> → music sticker\n   Example: {pn} akash  |  {pn} -s akash"
}
},

langs: {
en: {
noApi: "⚠️ | Music search load hoyni (api.searchMusic nei).",
guide: "🎵 Music\n\n{pn} <song name> → audio\n{pn} -s <song name> → music sticker\n\nExample:\n {pn} akash\n {pn} -s akash",
notFound: "❌ | \"%1\" er jonno kono gaan paoa jayni.",
stickerUnsupported: "🎵 | Music sticker card ei version e support kore na, tai cover art soho audio pathalam.",
failed: "❌ | Pathano gelo na: %1"
}
},

onStart: async function ({ api, event, args, message, getLang }) {
const { threadID, messageID } = event;

if (typeof api.searchMusic !== "function" || typeof api.sendMusicSticker !== "function")
return message.reply(getLang("noApi"));

let parts = args.slice();
let mode = "audio";
const first = (parts[0] || "").toLowerCase();
if (first === "-s" || first === "--sticker" || first === "/s" || first === "sticker") {
mode = "sticker";
parts = parts.slice(1);
}

const query = parts.join(" ").trim();
if (!query) return message.reply(getLang("guide"));

const react = emoji => {
try {
const p = api.setMessageReaction(emoji, messageID, () => { }, true);
if (p && p.catch) p.catch(() => { });
} catch (_) { }
};

react("⏳");

let tracks;
try {
tracks = await api.searchMusic(query, { limit: 20 });
} catch (err) {
react("❌");
return message.reply(getLang("failed", err.message || err));
}

if (!tracks || !tracks.length) {
react("❌");
return message.reply(getLang("notFound", query));
}

try {
await api.sendMusicSticker(tracks[0], threadID, { mode });
return react("🎵");
} catch (err) {
if (mode === "sticker" && err && err.code === "MUSIC_CARD_UNSUPPORTED") {
// The native vinyl card needs an XMA task this FCA build does not
// have; album art + title in an audio bubble is the closest render.
try {
await api.sendMusicSticker(tracks[0], threadID, { mode: "audio", cover: true });
react("🎵");
return message.reply(getLang("stickerUnsupported"));
} catch (audioErr) {
react("❌");
return message.reply(getLang("failed", audioErr.message || audioErr));
}
}
react("❌");
return message.reply(getLang("failed", err.message || err));
}
}
};
