// update on 06/11/2026
// portfolio : https://rx.agi.bd

const fs = require("fs");
const path = require("path");
const axios = require("axios");

const SEARCH_LIMIT = 50;
const CACHE_DIR = path.join(__dirname, "cache");

function normalize(str) {
  return String(str || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

// Levenshtein-based similarity: 0 (completely different) .. 1 (identical)
function similarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const m = a.length, n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
    }
    prev = cur;
  }
  return 1 - prev[n] / Math.max(m, n);
}

// How well a track matches the query (0..1)
function matchScore(track, query) {
  const nq = normalize(query);
  const title = normalize(track.title);
  const artist = normalize(track.artist);
  let score = Math.max(
    similarity(nq, title),
    similarity(nq, title + artist),
    similarity(nq, artist + title)
  );
  if (nq && title.includes(nq)) score = Math.max(score, 0.85);
  return score;
}

function findBestTrack(tracks, query) {
  let best = null;
  let bestScore = -1;
  for (const track of tracks) {
    const s = matchScore(track, query);
    if (s > bestScore) {
      bestScore = s;
      best = track;
    }
  }
  return { best, bestScore };
}

function getAudioUrl(track) {
  const candidates = [
    track.audioUrl, track.audio_url, track.audio,
    track.playableUrl, track.playable_url,
    track.progressiveDownloadUrl, track.progressive_download_url,
    track.previewUrl, track.preview_url, track.previewAudioUrl,
    track.downloadUrl, track.download_url,
    track.streamUrl, track.stream_url,
    track.url, track.uri, track.src
  ];
  return candidates.find(u => typeof u === "string" && /^https?:\/\//i.test(u)) || null;
}

async function downloadAudio(url, filePath) {
  const res = await axios.get(url, {
    responseType: "stream",
    timeout: 60000,
    headers: { "User-Agent": "Mozilla/5.0" }
  });
  await new Promise((resolve, reject) => {
    const writer = fs.createWriteStream(filePath);
    res.data.pipe(writer);
    writer.on("finish", resolve);
    writer.on("error", reject);
    res.data.on("error", reject);
  });
}

module.exports = {
  config: {
    name: "music",
    aliases: ["ms", "msticker", "musics"],
    version: "1.4.0",
    author: "rX",
    countDown: 5,
    role: 0,
    shortDescription: "Search a song and send only the audio",
    longDescription: "Search the Messenger music catalogue (50 results), pick the closest match to your query, download it and send only the audio.",
    category: "media",
    guide: "{pn} <song name>"
  },
  langs: {
    en: {
      noApi: "⚠️ | Music API load hoyni. includes/metachat/plugins e searchMusic.js ache kina check koro.",
      guide: "🎵 Music\n\n{pn} <song name> → best match er audio pathabe\n\nExample:\n {pn} believer\n {pn} shape of you",
      searching: "⏳ | Searching...",
      searchFailed: "❌ | Search failed: %1",
      notFound: "❌ | \"%1\" er jonno kono gaan paoa jayni.",
      noUrl: "❌ | Audio URL paoa jayni.",
      failed: "❌ | Download/send failed: %1"
    }
  },

  onStart: async function ({ api, event, args, message, getLang }) {
    const { threadID, messageID } = event;

    if (typeof api.searchMusic !== "function")
      return message.reply(getLang("noApi"));

    const query = args.join(" ").trim();
    if (!query) return message.reply(getLang("guide"));

    const react = emoji => {
      try { api.setMessageReaction(emoji, messageID, () => { }, true); } catch (_) { }
    };
    react("⏳");

    let tracks;
    try {
      tracks = await api.searchMusic(query, { limit: SEARCH_LIMIT });
    } catch (err) {
      react("❌");
      return message.reply(getLang("searchFailed", err.message || err));
    }

    if (!tracks || !tracks.length) {
      react("❌");
      return message.reply(getLang("notFound", query));
    }

    const { best } = findBestTrack(tracks.slice(0, SEARCH_LIMIT), query);
    const audioUrl = getAudioUrl(best);
    if (!audioUrl) {
      react("❌");
      return message.reply(getLang("noUrl"));
    }

    if (!fs.existsSync(CACHE_DIR)) fs.mkdirSync(CACHE_DIR, { recursive: true });
    const filePath = path.join(CACHE_DIR, `music_${Date.now()}_${event.senderID}.mp3`);

    try {
      await downloadAudio(audioUrl, filePath);
      const info = await new Promise((resolve, reject) => {
        api.sendMessage({ attachment: fs.createReadStream(filePath) }, threadID, (err, data) => (err ? reject(err) : resolve(data)));
      });
      react("🎵");
      return info;
    } catch (err) {
      react("❌");
      return message.reply(getLang("failed", err.message || err));
    } finally {
      fs.unlink(filePath, () => { });
    }
  }
};
