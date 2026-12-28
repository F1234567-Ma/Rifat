const axios = require("axios");

// The yt helper pulls @distube/ytdl-core; a host without it must lose only
// the YouTube fallback, not the whole command.
let yt = null;
try { yt = require("./assets/yt"); }
catch (err) { console.error("[music] yt helper unavailable: " + (err && err.message)); }

const MAX_BYTES = 60 * 1024 * 1024;
const MIME_EXT = {
	"audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a",
	"audio/mpeg": "mp3", "audio/mp3": "mp3",
	"audio/ogg": "ogg", "audio/opus": "opus", "audio/webm": "webm",
	"audio/wav": "wav", "audio/x-wav": "wav"
};

const URL_FIELDS = [
	"audioUrl", "audio_url", "audio", "playableUrl", "playable_url",
	"progressiveDownloadUrl", "progressive_download_url", "previewUrl",
	"preview_url", "downloadUrl", "download_url", "streamUrl", "stream_url", "url"
];

function logErr(step, err) {
	try { console.error("[music] " + step + ": " + ((err && (err.message || err.error || err.code)) || err)); } catch (_) { }
}

// A hung axios/GraphQL/MQTT call used to swallow the whole command: the user
// saw the reaction and nothing else. Every step now has a deadline.
function withTimeout(promise, ms, label) {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error(label + " timeout (" + ms + "ms)")), ms);
		if (timer.unref) timer.unref();
		promise.then(
			v => { clearTimeout(timer); resolve(v); },
			e => { clearTimeout(timer); reject(e); }
		);
	});
}

function fbAudioUrl(track) {
	if (!track || typeof track !== "object") return null;
	return URL_FIELDS.map(f => track[f]).find(u => typeof u === "string" && /^https?:\/\//i.test(u)) || null;
}

function labelOf(title, artist, fallback) {
	if (title && artist) return title + " — " + artist;
	return title || artist || fallback || "";
}

function fileFor(title, contentType) {
	const base = String(title || "music").replace(/[^\w\- ]+/g, "").trim().slice(0, 40) || "music";
	const ext = MIME_EXT[String(contentType || "").split(";")[0].trim().toLowerCase()] || "m4a";
	return base + "." + ext;
}

// fbcdn cuts gzip/br streams mid-file, so ask for identity bytes.
async function fetchBuffer(url, tries = 2) {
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

function bufferFromStream(stream) {
	return new Promise((resolve, reject) => {
		const chunks = [];
		let size = 0;
		stream.on("data", c => {
			size += c.length;
			if (size > MAX_BYTES) {
				try { stream.destroy(); } catch (_) { }
				return reject(new Error("file too large"));
			}
			chunks.push(c);
		});
		stream.on("end", () => resolve(Buffer.concat(chunks)));
		stream.on("error", reject);
	});
}

// Facebook catalogue first (it also gives the raw song id the sticker needs),
// YouTube second so any song name still plays.
async function fromCatalogue(api, query) {
	if (typeof api.searchMusic !== "function") throw new Error("api.searchMusic nei");
	const tracks = await api.searchMusic(query, { limit: 20 });
	const track = Array.isArray(tracks) && tracks.length ? tracks[0] : null;
	if (!track) return null;
	const url = fbAudioUrl(track);
	if (!url && !Buffer.isBuffer(track.buffer)) return null;
	const got = Buffer.isBuffer(track.buffer)
		? { buffer: track.buffer, contentType: "audio/mp4" }
		: await fetchBuffer(url);
	const title = track.title || query;
	return {
		engine: "catalogue",
		track,
		title,
		artist: track.artist || "",
		buffer: got.buffer,
		contentType: got.contentType
	};
}

async function fromYouTube(query) {
	if (!yt) throw new Error("YouTube helper nei (ytdl-core install kora nei)");
	const results = await yt.search(query, 3);
	if (!results.length) return null;
	const video = results[0];
	const info = await yt.getInfo(video.id);
	const format = yt.pickFormat(info.formats || [], "audio");
	const buffer = await bufferFromStream(yt.streamOf(info, "audio"));
	return {
		engine: "youtube",
		videoId: video.id,
		title: (info.videoDetails && info.videoDetails.title) || video.title || query,
		artist: (video.author && typeof video.author === "string" ? video.author : (video.author && video.author.name) || ""),
		buffer,
		contentType: (format && format.mimeType ? String(format.mimeType).split(";")[0] : "audio/mp4")
	};
}

module.exports = {
	config: {
		name: "music",
		aliases: ["ms", "msticker", "musics"],
		version: "4.2.0",
		author: "RS Rifat",
		countDown: 5,
		role: 0,
		shortDescription: "Send a song as audio, or as a music sticker with -s",
		longDescription: "Searches the Messenger music catalogue and YouTube, then sends the best match as a playable audio bubble. -s sends the Messenger music sticker and never falls back to audio.",
		category: "media",
		guide: {
			en: "   {pn} <song name> → audio\n   {pn} -s <song name> → music sticker\n   {pn} dbg <song name> → pipeline report\n   Example: {pn} akash  |  {pn} -s akash"
		}
	},

	langs: {
		en: {
			guide: "🎵 Music\n\n{pn} <song name> → audio\n{pn} -s <song name> → music sticker\n{pn} dbg <song name> → test report\n\nExample:\n {pn} akash",
			ack: "🔎 \"%1\" khujchi...",
			ids: "🔎 \"%1\" — %2 result\n%3",
			stickerSent: "✅ Music sticker pathano hoyeche: %1",
			notFound: "❌ | \"%1\" er jonno kono gaan paoa jayni (catalogue + YouTube dutoi try korechi).",
			noCard: "❌ | Music sticker pathano jacche na — ei FCA build e music card (XMA) support nei. Chat e audio pathano hobe na; card support add holei -s kaj korbe.",
			noCardTrack: "❌ | Music sticker er jonno ei gaan ti Messenger catalogue e paini, tai card banano jacche na.",
			failed: "❌ | %1",
			dbg: "🔎 \"%1\"\ncatalogue: %2\nyoutube: %3\nresult: %4\nsize: %5\nupload: %6\nnotes: %7"
		}
	},

	onStart: async function ({ api, event, args, message, getLang }) {
		const { threadID, messageID } = event;
		const reply = async text => {
			try { return await message.reply(text); }
			catch (err) {
				logErr("reply", err);
				try { return await api.sendMessage(text, threadID); } catch (e2) { logErr("reply2", e2); }
			}
		};
		const react = emoji => {
			try {
				const p = api.setMessageReaction(emoji, messageID, () => { }, true);
				if (p && p.catch) p.catch(() => { });
			} catch (_) { }
		};

		try {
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
			// ---- self checks: what the running build is, and what the sticker needs ----
			const arg0 = String((args && args[0]) || "").toLowerCase();
			if (["ver", "version", "about"].includes(arg0)) {
				let mtime = "?";
				try { mtime = require("fs").statSync(__filename).mtime.toISOString(); } catch (_) { }
				react("🔎");
				return await reply([
					"music v" + module.exports.config.version + " @ " + mtime,
					"api.searchMusic: " + typeof api.searchMusic,
					"api.sendMusicSticker: " + typeof api.sendMusicSticker,
					"api.musicCardSupported: " + String(api.musicCardSupported),
					"api.sendMessage: " + typeof api.sendMessage
				].join("\n"));
			}
			if (["id", "ids", "songid"].includes(arg0)) {
				const idsQuery = args.slice(1).join(" ").trim();
				if (!idsQuery) return await reply(getLang("guide"));
				let tracks = [];
				try { tracks = await withTimeout(api.searchMusic(idsQuery, { limit: 20, product: "FB_NOTES" }), 20000, "FB_NOTES search"); }
				catch (err) { logErr("ids", err); react("❌"); return await reply(getLang("failed", "FB_NOTES: " + ((err && (err.message || err.code)) || "error"))); }
				const list = (tracks || []).slice(0, 5).map((t, i) => (i + 1) + ". " + labelOf(t.title, t.artist, "-") + " | song_id: " + (t.raw_song_id ? String(t.raw_song_id) : "—"));
				react("🔎");
				return await reply(getLang("ids", idsQuery, (tracks || []).length, list.join("\n") || "-"));
			}

			if (!query) return await reply(getLang("guide"));

			react("⏳");
			// Chat ack before any network call: a hung step must never look
			// like "the bot sent a reaction and died".
			const ackText = getLang("ack", query) + " · v" + module.exports.config.version;
			try { await api.sendMessage(ackText, threadID); }
			catch (err) { logErr("ack", err); await reply(ackText); }

			// ---- sticker: card or nothing, never a plain audio substitute ----
			if (mode === "sticker") {
				if (api.musicCardSupported !== true || typeof api.sendMusicSticker !== "function") {
					react("❌");
					return await reply(getLang("noCard"));
				}
				let tracks = [];
				try { tracks = await withTimeout(api.searchMusic(query, { limit: 20, product: "FB_NOTES" }), 20000, "FB_NOTES search"); }
				catch (err) { logErr("sticker search", err); }
				if (!Array.isArray(tracks) || !tracks.length) {
					try { tracks = await withTimeout(api.searchMusic(query, { limit: 20 }), 20000, "catalogue search"); }
					catch (err) { logErr("sticker search 2", err); }
				}
				const track = (Array.isArray(tracks) && (tracks.find(t => t && t.raw_song_id) || tracks[0])) || null;
				if (!track) {
					react("❌");
					return await reply(getLang("noCardTrack"));
				}
				try {
					const out = await withTimeout(api.sendMusicSticker(track, threadID, { mode: "sticker" }), 45000, "sticker send");
					if (!out || !out.messageID) throw new Error("sticker send returned no message id");
					react("🎵");
					return await reply(getLang("stickerSent", labelOf(track.title, track.artist, query)));
				} catch (err) {
					logErr("sticker send", err);
					react("❌");
					return await reply(getLang("failed", "sticker: " + ((err && (err.message || err.error)) || "error")));
				}
			}

			// ---- debug: report both engines and the upload result ----
			if (mode === "debug") {
				let catalogue = "empty", youtube = "empty", audio = null;
				try {
					const got = await withTimeout(fromCatalogue(api, query), 60000, "catalogue");
					catalogue = got ? "ok: " + labelOf(got.title, got.artist) : "empty";
					audio = got;
				} catch (err) { catalogue = "❌ " + ((err && (err.message || err.code)) || "error"); }
				if (!audio) {
					try {
						const got = await withTimeout(fromYouTube(query), 60000, "youtube");
						youtube = got ? "ok: " + labelOf(got.title, got.artist) : "empty";
						audio = got;
					} catch (err) { youtube = "❌ " + ((err && (err.message || err.code)) || "error"); }
				}
				let upload = "-";
				let notes = "-";
				try {
					const note = await withTimeout(api.searchMusic(query, { limit: 20, product: "FB_NOTES" }), 20000, "FB_NOTES");
					const withId = (note || []).filter(t => t && t.raw_song_id);
					notes = (note || []).length + " rows, " + withId.length + " with song_id" +
						(withId[0] ? " (" + withId[0].raw_song_id + ")" : "");
				} catch (err) { notes = "❌ " + ((err && (err.message || err.code)) || "error"); }
				if (audio) {
					try {
						const ids = await withTimeout(api.uploadAttachment({
							buffer: audio.buffer,
							filename: fileFor(audio.title, audio.contentType),
							contentType: audio.contentType || "audio/mp4"
						}), 60000, "upload");
						const id = Array.isArray(ids) ? ids[0] : ids;
						upload = id && typeof id === "object" ? Object.keys(id).find(k => /_id$|^id$|fbid/.test(k)) || "object" : "ok";
					} catch (err) { upload = "❌ " + ((err && (err.message || err.error)) || "error"); }
				}
				react("🔎");
				return await reply(getLang("dbg", query, catalogue, youtube, audio ? audio.engine : "none",
					audio ? (audio.buffer.length / 1048576).toFixed(2) + " MB" : "-", upload, notes));
			}

			// ---- audio: catalogue first, YouTube as the fallback ----
			let audio = null;
			try { audio = await withTimeout(fromCatalogue(api, query), 60000, "catalogue"); } catch (err) { logErr("catalogue", err); }
			if (!audio) {
				try { audio = await withTimeout(fromYouTube(query), 60000, "youtube"); } catch (err) { logErr("youtube", err); }
			}
			if (!audio) {
				react("❌");
				return await reply(getLang("notFound", query));
			}

			try {
				await withTimeout(api.sendMessage({
					body: labelOf(audio.title, audio.artist),
					attachment: {
						buffer: audio.buffer,
						filename: fileFor(audio.title, audio.contentType),
						contentType: audio.contentType || "audio/mp4"
					}
				}, threadID), 120000, "audio send");
				return react("🎵");
			} catch (err) {
				logErr("send", err);
				react("❌");
				return await reply(getLang("failed", "send: " + ((err && (err.message || err.error)) || "error")));
			}
		} catch (err) {
			logErr("fatal", err);
			react("❌");
			await reply("❌ | music error: " + ((err && (err.message || err.error)) || err));
		}
	}
};

// Deployment proof in the bot log: which music build is actually running.
try { console.log("[music] command v" + module.exports.config.version + " loaded (sticker card = XMA)"); } catch (_) { }
