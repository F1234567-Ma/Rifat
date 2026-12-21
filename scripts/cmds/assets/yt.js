const yts = require("yt-search");
const ytdl = require("@distube/ytdl-core");

const YT_URL = "https://www.youtube.com/watch?v=";

function videoIdOf(input) {
	const match = String(input).match(
		/^(?:https?:\/\/)?(?:m\.|www\.)?(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))((\w|-){11})(?:\S+)?$/
	);
	return match ? match[1] : null;
}

async function search(query, limit = 6) {
	const result = await yts(query);
	return (result.videos || [])
		.filter(v => v.videoId && v.seconds > 0)
		.slice(0, limit)
		.map(v => ({
			id: v.videoId,
			title: v.title,
			time: v.timestamp,
			thumbnail: v.thumbnail,
			author: v.author?.name,
			ago: v.ago
		}));
}

async function getInfo(videoID) {
	// the default WEB client is often blocked ("confirm you're not a bot")
	for (const playerClients of [["IOS"], ["ANDROID"], ["WEB_EMBEDDED"], undefined]) {
		try {
			const info = await ytdl.getInfo(YT_URL + videoID, playerClients ? { playerClients } : {});
			if (info && info.formats && info.formats.length) return info;
		}
		catch (e) { }
	}
	throw new Error("YouTube blocked this request, try another link");
}

function pickFormat(formats, type) {
	const withAudio = formats.filter(f => f.hasAudio);
	const pool = withAudio.length ? withAudio : formats;

	if (type === "video") {
		const withVideo = pool.filter(f => f.hasVideo);
		return (withVideo.length ? withVideo : pool)
			.sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0];
	}

	const audioOnly = pool.filter(f => !f.hasVideo);
	return (audioOnly.length ? audioOnly : pool)
		.sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0) || (b.bitrate || 0) - (a.bitrate || 0))[0];
}

function streamOf(info, type) {
	const format = pickFormat(info.formats || [], type);
	if (!format) throw new Error("no downloadable format found");
	return ytdl.downloadFromInfo(info, { format });
}

async function download(videoID, type = "audio", dest) {
	const info = await getInfo(videoID);
	const stream = streamOf(info, type);

	await new Promise((resolve, reject) => {
		const writer = require("fs").createWriteStream(dest);
		stream.pipe(writer);
		writer.on("finish", resolve);
		writer.on("error", reject);
		stream.on("error", reject);
	});

	return { title: info.videoDetails.title, filePath: dest };
}

module.exports = { videoIdOf, search, getInfo, streamOf, pickFormat, download };
