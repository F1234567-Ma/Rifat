const axios = require("axios");

const MAX_BYTES = 60 * 1024 * 1024;
const MIME_EXT = {
"audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a",
"audio/mpeg": "mp3", "audio/mp3": "mp3",
"audio/ogg": "ogg", "audio/opus": "opus", "audio/wav": "wav", "audio/x-wav": "wav"
};

const URL_FIELDS = [
"audioUrl", "audio_url", "audio", "playableUrl", "playable_url",
"progressiveDownloadUrl", "progressive_download_url", "previewUrl",
"preview_url", "downloadUrl", "download_url", "streamUrl", "stream_url", "url"
];

function audioUrlOf(track) {
if (!track || typeof track !== "object") return null;
const found = URL_FIELDS.map(f => track[f]).find(u => typeof u === "string" && /^https?:\/\//i.test(u));
return found || null;
}

function labelOf(track) {
const title = track && track.title ? String(track.title) : "";
const artist = track && track.artist ? String(track.artist) : "";
if (title && artist) return `${title} — ${artist}`;
return title || artist || "";
}

function fileFor(track, contentType) {
const title = (track && track.title ? String(track.title) : "music").replace(/[^\w\- ]+/g, "").trim().slice(0, 40) || "music";
const ext = MIME_EXT[String(contentType || "").split(";")[0].trim().toLowerCase()] || "m4a";
return `${title}.${ext}`;
}

// fbcdn aborts gzip/br streams mid-file, so ask for identity bytes and keep one
// predictable download instead of the old segmented downloader.
async function fetchAudioBuffer(url, tries = 2) {
let lastErr;
for (let i = 0; i < tries; i++) {
try {
const res = await axios.get(url, {
responseType: "arraybuffer",
timeout: 60000,
maxContentLength: MAX_BYTES,
maxBodyLength: MAX_BYTES,
proxy: false,
headers: {
Accept: "*/*",
"Accept-Encoding": "identity",
"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
Referer: "https://www.facebook.com/"
}
});
const buffer = Buffer.from(res.data);
if (!buffer.length) throw new Error("empty audio response");
return { buffer, contentType: res.headers["content-type"] || "" };
} catch (err) {
lastErr = err;
if (i + 1 < tries) await new Promise(r => setTimeout(r, 700));
}
}
throw lastErr;
}

function logErr(step, err) {
try { console.error("[music] " + step + ": " + ((err && (err.message || err.error || err.code)) || err)); } catch (_) { }
}

module.exports = {
config: {
name: "music",
aliases: ["ms", "msticker", "musics"],
version: "3.0.0",
author: "RS Rifat",
countDown: 5,
role: 0,
shortDescription: "Search a song and send it as audio or a music sticker",
longDescription: "Searches the Messenger music catalogue and sends the best match as a playable audio bubble; -s asks for the music sticker card.",
category: "media",
guide: {
en: "   {pn} <song name> → audio\n   {pn} -s <song name> → music sticker\n   {pn} dbg <song name> → search/download report\n   Example: {pn} akash  |  {pn} -s akash"
}
},

langs: {
en: {
noApi: "⚠️ | Music search load hoyni (api.searchMusic nei).",
guide: "🎵 Music\n\n{pn} <song name> → audio\n{pn} -s <song name> → music sticker\n{pn} dbg <song name> → test report\n\nExample:\n {pn} akash",
notFound: "❌ | \"%1\" er jonno kono gaan paoa jayni.",
noUrl: "❌ | \"%1\" er audio URL paoa jayni.",
stickerUnsupported: "🎵 | Music sticker card ei version e support kore na, tai audio pathalam.",
failed: "❌ | Pathano gelo na: %1",
dbg: "🔎 \"%1\"\nsearch: %2 result\n1. %3\nurl: %4\ndownload: %5\nsend: %6"
}
},

onStart: async function ({ api, event, args, message, getLang }) {
const { threadID, messageID } = event;

if (typeof api.searchMusic !== "function")
return message.reply(getLang("noApi"));

let parts = args.slice();
let mode = "audio";
const first = (parts[0] || "").toLowerCase();
if (["-s", "--sticker", "-sticker", "/s", "sticker"].includes(first)) {
mode = "sticker";
parts = parts.slice(1);
} else if (["dbg", "debug", "test"].includes(first)) {
mode = "debug";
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
logErr("search", err);
react("❌");
return message.reply(getLang("failed", err && (err.message || err.error) || "search error"));
}

if (!Array.isArray(tracks) || !tracks.length) {
react("❌");
return message.reply(getLang("notFound", query));
}

const track = tracks[0];
const audioUrl = audioUrlOf(track);
if (!audioUrl && !Buffer.isBuffer(track.buffer)) {
react("❌");
return message.reply(getLang("noUrl", track.title || query));
}

if (mode === "debug") {
let report = "—";
try {
const got = Buffer.isBuffer(track.buffer) ? { buffer: track.buffer, contentType: "audio/mp4" } : await fetchAudioBuffer(audioUrl);
report = `${(got.buffer.length / 1048576).toFixed(2)} MB (${got.contentType || "unknown"})`;
} catch (err) {
report = "❌ " + (err && (err.message || err.code) || "download error");
}
react("🔎");
return message.reply(getLang("dbg", query, tracks.length, labelOf(track) || track.title || "-",
audioUrl ? String(audioUrl).split("?")[0].slice(0, 90) : "buffer",
report, typeof api.sendMessage === "function" ? "ok" : "missing"));
}

let audio = null;
try {
audio = Buffer.isBuffer(track.buffer)
? { buffer: track.buffer, contentType: "audio/mp4" }
: await fetchAudioBuffer(audioUrl);
} catch (err) {
logErr("download", err);
react("❌");
return message.reply(getLang("failed", "download: " + (err && (err.message || err.code) || "error")));
}

if (mode === "sticker" && api.musicCardSupported === true && typeof api.sendMusicSticker === "function") {
try {
await api.sendMusicSticker(track, threadID, { mode: "sticker" });
return react("🎵");
} catch (err) {
if (!err || err.code !== "MUSIC_CARD_UNSUPPORTED") {
react("❌");
return message.reply(getLang("failed", err && (err.message || err.error) || "sticker error"));
}
}
}

try {
await api.sendMessage({
body: labelOf(track),
attachment: {
buffer: audio.buffer,
filename: fileFor(track, audio.contentType),
contentType: audio.contentType || "audio/mp4"
}
}, threadID);
react("🎵");
if (mode === "sticker") return message.reply(getLang("stickerUnsupported"));
} catch (err) {
logErr("send", err);
react("❌");
return message.reply(getLang("failed", err && (err.message || err.error) || "send error"));
}
}
};
