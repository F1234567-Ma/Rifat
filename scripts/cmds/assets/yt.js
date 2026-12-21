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
	return ytdl.getInfo(YT_URL + videoID);
}

function streamOf(info, type) {
	const format = type === "video"
		? ytdl.chooseFormat(info.formats, { quality: "highest", filter: "audioandvideo" })
		: ytdl.chooseFormat(info.formats, { quality: "highestaudio", filter: "audioonly" });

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

module.exports = { videoIdOf, search, getInfo, streamOf, download };
