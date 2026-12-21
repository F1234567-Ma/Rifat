const path = require("path");
const axios = require("axios");
const Canvas = require("canvas");
const { createCanvas, loadImage } = Canvas;

try {
	Canvas.registerFont(path.join(__dirname, "font", "Noto Emoji Regular 400.ttf"), { family: "NotoEmoji" });
	Canvas.registerFont(path.join(__dirname, "font", "NotoSansBengali-Regular.ttf"), { family: "Bengali" });
	Canvas.registerFont(path.join(__dirname, "font", "NotoSansBengali-Bold.ttf"), { family: "BengaliBold" });
}
catch (e) { }

const NAME_FONT = "BengaliBold, Bengali, Arial";

const avatarCache = new Map();
const emojiCache = new Map();

async function fetchImage(url, timeout = 15000) {
	try {
		const res = await axios.get(url, { responseType: "arraybuffer", timeout, maxRedirects: 5 });
		if (!res.data || !res.data.length) return null;
		return await loadImage(Buffer.from(res.data));
	}
	catch (e) {
		return null;
	}
}

async function loadAvatar(uid, size = 420) {
	if (!uid) return null;
	if (avatarCache.has(uid)) return avatarCache.get(uid);
	const image =
		await fetchImage(`https://graph.facebook.com/${uid}/picture?width=${size}&height=${size}`) ||
		await fetchImage(`https://graph.facebook.com/${uid}/picture?type=large`);
	avatarCache.set(uid, image);
	if (avatarCache.size > 200) avatarCache.delete(avatarCache.keys().next().value);
	return image;
}

async function loadAvatarBuffer(uid, size = 720) {
	if (!uid) return null;
	const urls = [
		`https://graph.facebook.com/${uid}/picture?width=${size}&height=${size}`,
		`https://graph.facebook.com/${uid}/picture?type=large`
	];
	for (const url of urls) {
		try {
			const res = await axios.get(url, { responseType: "arraybuffer", timeout: 15000, maxRedirects: 5 });
			if (res.data && res.data.length) return Buffer.from(res.data);
		}
		catch (e) { }
	}
	return null;
}

async function loadEmoji(code) {
	if (emojiCache.has(code)) return emojiCache.get(code);
	const image = await fetchImage(`https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${code}.png`, 10000);
	emojiCache.set(code, image);
	return image;
}

function drawEmoji(ctx, image, code, x, y, size, fallback = "?") {
	if (image) {
		ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
		return;
	}
	ctx.font = `${Math.floor(size * 0.8)}px NotoEmoji, Arial`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillStyle = "#ffffff";
	ctx.fillText(fallback, x, y);
}

function circleImage(ctx, image, x, y, radius) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(x, y, radius, 0, Math.PI * 2);
	ctx.closePath();
	ctx.clip();
	ctx.drawImage(image, x - radius, y - radius, radius * 2, radius * 2);
	ctx.restore();
}

function placeholder(ctx, x, y, radius, letter) {
	ctx.save();
	ctx.beginPath();
	ctx.arc(x, y, radius, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(255,255,255,0.18)";
	ctx.fill();
	ctx.fillStyle = "#ffffff";
	ctx.font = `bold ${Math.floor(radius)}px Arial`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText((letter || "?").toUpperCase().slice(0, 1), x, y);
	ctx.restore();
}

function heartPath(ctx, x, y, size) {
	const top = y - size * 0.3;
	ctx.beginPath();
	ctx.moveTo(x, y + size * 0.38);
	ctx.bezierCurveTo(x + size * 0.62, y - size * 0.05, x + size * 0.42, top - size * 0.42, x, top);
	ctx.bezierCurveTo(x - size * 0.42, top - size * 0.42, x - size * 0.62, y - size * 0.05, x, y + size * 0.38);
	ctx.closePath();
}

function drawBackground(ctx, width, height, colors, blobs = 12) {
	const grad = ctx.createLinearGradient(0, 0, width, height);
	grad.addColorStop(0, colors[0]);
	grad.addColorStop(1, colors[1]);
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, width, height);

	ctx.fillStyle = "rgba(255,255,255,0.07)";
	for (let i = 0; i < blobs; i++) {
		ctx.beginPath();
		ctx.arc(Math.random() * width, Math.random() * height, Math.random() * 34 + 8, 0, Math.PI * 2);
		ctx.fill();
	}
}

const PAIR_STYLES = {
	2: { bg: ["#2b1055", "#7597de"], ring: "#ffd166", title: "PERFECT MATCH" },
	3: { bg: ["#141e30", "#243b55"], ring: "#4facfe", title: "TRUE LOVE" },
	4: { bg: ["#3a1c71", "#d76d77"], ring: "#ffaf7b", title: "SOULMATES" },
	5: { bg: ["#0f2027", "#2c5364"], ring: "#43e97b", title: "LOVE MATCH" }
};

async function buildPairCard({ style = 2, uid1, uid2, name1 = "User", name2 = "Partner", percent = 90 }) {
	const theme = PAIR_STYLES[style] || PAIR_STYLES[2];
	const width = 1000, height = 620;
	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");

	drawBackground(ctx, width, height, theme.bg, 14);

	ctx.fillStyle = "#ffffff";
	ctx.font = "bold 44px Arial";
	ctx.textAlign = "center";
	ctx.textBaseline = "alphabetic";
	ctx.fillText(theme.title, width / 2, 84);

	const [avatar1, avatar2, heart] = await Promise.all([
		loadAvatar(uid1), loadAvatar(uid2), loadEmoji("1f496")
	]);

	const radius = 150, leftX = 260, rightX = width - 260, avatarY = 270;

	for (const [image, x, name] of [[avatar1, leftX, name1], [avatar2, rightX, name2]]) {
		ctx.beginPath();
		ctx.arc(x, avatarY, radius + 10, 0, Math.PI * 2);
		ctx.fillStyle = "rgba(255,255,255,0.14)";
		ctx.fill();
		ctx.lineWidth = 8;
		ctx.strokeStyle = theme.ring;
		ctx.stroke();

		if (image) circleImage(ctx, image, x, avatarY, radius);
		else placeholder(ctx, x, avatarY, radius, name);

		ctx.fillStyle = "#ffffff";
		ctx.font = `bold 30px ${NAME_FONT}`;
		ctx.textAlign = "center";
		const short = String(name).length > 18 ? String(name).slice(0, 17) + "…" : String(name);
		ctx.fillText(short, x, avatarY + radius + 62);
	}

	if (heart) drawEmoji(ctx, heart, "1f496", width / 2, avatarY - 6, 150);
	else {
		heartPath(ctx, width / 2, avatarY + 6, 150);
		ctx.fillStyle = "#ff2e63";
		ctx.fill();
	}

	ctx.beginPath();
	ctx.arc(width / 2, height - 92, 66, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(0,0,0,0.35)";
	ctx.fill();
	ctx.lineWidth = 7;
	ctx.strokeStyle = theme.ring;
	ctx.stroke();
	ctx.fillStyle = "#ffffff";
	ctx.font = "bold 40px Arial";
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(`${percent}%`, width / 2, height - 88);

	return canvas.toBuffer("image/png");
}

const SCENES = {
	toilet: { bg: ["#4b6cb7", "#182848"], emoji: "1f6bd", caption: "ওয়াক থু" },
	tokai: { bg: ["#134e5e", "#71b280"], emoji: "1f438", caption: "টোকাই" }
};

async function buildFunScene({ type = "toilet", uid, name = "User", caption }) {
	const theme = SCENES[type] || SCENES.toilet;
	const width = 800, height = 800;
	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");

	drawBackground(ctx, width, height, theme.bg, 10);

	const [avatar, emoji, captionEmoji] = await Promise.all([
		loadAvatar(uid),
		loadEmoji(theme.emoji),
		loadEmoji("1f92e")
	]);

	const radius = 190, cx = width / 2, cy = 300;

	ctx.beginPath();
	ctx.arc(cx, cy, radius + 12, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(255,255,255,0.15)";
	ctx.fill();
	ctx.lineWidth = 10;
	ctx.strokeStyle = "#ffffff";
	ctx.stroke();

	if (avatar) circleImage(ctx, avatar, cx, cy, radius);
	else placeholder(ctx, cx, cy, radius, name);

	ctx.beginPath();
	ctx.arc(cx + 215, cy + 165, 95, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(0,0,0,0.35)";
	ctx.fill();
	drawEmoji(ctx, emoji, theme.emoji, cx + 215, cy + 165, 150);

	ctx.fillStyle = "#ffffff";
	ctx.font = `bold 34px ${NAME_FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "alphabetic";
	const short = String(name).length > 20 ? String(name).slice(0, 19) + "…" : String(name);
	ctx.fillText(short, cx, cy + radius + 70);

	ctx.font = `bold 44px ${NAME_FONT}`;
	ctx.fillText(caption || theme.caption, cx, height - 110);

	if (captionEmoji) drawEmoji(ctx, captionEmoji, "1f92e", cx, height - 52, 56);
	else ctx.fillText("🤮", cx, height - 50);

	return canvas.toBuffer("image/png");
}

module.exports = { loadAvatar, loadAvatarBuffer, loadEmoji, buildPairCard, buildFunScene };
