const path = require("path");
const fs = require("fs");
const axios = require("axios");

let Canvas = null;
let canvasError = null;
try {
	Canvas = require("canvas");
}
catch (err) {
	canvasError = err;
	console.error("[funImage] canvas module unavailable:", err.message);
}

function isAvailable() {
	return !!Canvas;
}

function requireCanvas() {
	if (!Canvas) throw new Error("canvas module is missing on this server: " + (canvasError ? canvasError.message : "unknown error"));
}

const createCanvas = (...args) => {
	requireCanvas();
	return Canvas.createCanvas(...args);
};
const loadImage = (...args) => {
	requireCanvas();
	return Canvas.loadImage(...args);
};

try {
	if (Canvas) {
		Canvas.registerFont(path.join(__dirname, "font", "Noto Emoji Regular 400.ttf"), { family: "NotoEmoji" });
		Canvas.registerFont(path.join(__dirname, "font", "NotoSansBengali-Regular.ttf"), { family: "Bengali" });
		Canvas.registerFont(path.join(__dirname, "font", "NotoSansBengali-Bold.ttf"), { family: "BengaliBold" });
	}
}
catch (e) { }

const TEMP_DIR = path.join(__dirname, "..", "cache");

function saveTempBuffer(buffer, prefix = "img") {
	if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });
	const filePath = path.join(TEMP_DIR, `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1e6)}.png`);
	fs.writeFileSync(filePath, buffer);
	return filePath;
}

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

const ACTIONS = {
	bed: { emoji: "1f6cf", caption: "Bed Scene", two: true, bg: ["#2c3e50", "#4ca1af"] },
	bro: { emoji: "1f91d", caption: "Bro & Sis", two: true, bg: ["#232526", "#414345"] },
	buttslap: { emoji: "1f351", caption: "Butt Slap 💥", two: true, bg: ["#41295a", "#2f0743"] },
	cockroach: { emoji: "1fab3", caption: "Cockroach 🪳", two: false, bg: ["#3e2723", "#6d4c41"] },
	cow: { emoji: "1f404", caption: "Cow 🐄", two: true, bg: ["#134e5e", "#71b280"] },
	elephant: { emoji: "1f418", caption: "Elephant 🐘", two: true, bg: ["#5a3f37", "#2c7744"] },
	jail: { emoji: "1f693", caption: "Jail 🚔", two: false, bg: ["#232526", "#535353"] },
	kiss: { emoji: "1f48b", caption: "Kiss 💋", two: true, bg: ["#ff5f6d", "#ffc371"] },
	trash: { emoji: "1f5d1", caption: "Trash 🗑️", two: false, bg: ["#485563", "#29323c"] },
	tuntun: { emoji: "1f425", caption: "Tuntun 🐥", two: true, bg: ["#f7971e", "#ffd200"] },
	myboy: { emoji: "1f499", caption: "My Boy 💙", two: true, bg: ["#2193b0", "#6dd5ed"] },
	myking: { emoji: "1f451", caption: "My King 👑", two: true, bg: ["#141e30", "#c9a227"] },
	myqueen: { emoji: "1f478", caption: "My Queen 👸", two: true, bg: ["#7b4397", "#dc2430"] }
};

async function buildActionScene({ type, uid1, uid2, name1 = "User", name2 = "Partner" }) {
	const theme = ACTIONS[type] || ACTIONS.kiss;
	const width = 900, height = 900;
	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");

	drawBackground(ctx, width, height, theme.bg, 12);

	const [avatar1, avatar2, emoji] = await Promise.all([
		loadAvatar(uid1),
		theme.two ? loadAvatar(uid2) : Promise.resolve(null),
		loadEmoji(theme.emoji)
	]);

	const radius = theme.two ? 138 : 210;
	const y = theme.two ? 330 : 340;
	const spots = theme.two
		? [[avatar1, 215, name1], [avatar2, width - 215, name2]]
		: [[avatar1, width / 2, name1]];

	for (const [image, x, name] of spots) {
		ctx.beginPath();
		ctx.arc(x, y, radius + 10, 0, Math.PI * 2);
		ctx.fillStyle = "rgba(255,255,255,0.15)";
		ctx.fill();
		ctx.lineWidth = 8;
		ctx.strokeStyle = "rgba(255,255,255,0.85)";
		ctx.stroke();

		if (image) circleImage(ctx, image, x, y, radius);
		else placeholder(ctx, x, y, radius, name);

		ctx.fillStyle = "#ffffff";
		ctx.font = `bold 30px ${NAME_FONT}`;
		ctx.textAlign = "center";
		ctx.textBaseline = "alphabetic";
		const short = String(name).length > 16 ? String(name).slice(0, 15) + "…" : String(name);
		ctx.fillText(short, x, y + radius + 58);
	}

	const badgeX = theme.two ? width / 2 : width / 2 + 200;
	const badgeY = theme.two ? y - 10 : y + 170;
	ctx.beginPath();
	ctx.arc(badgeX, badgeY, 74, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(0,0,0,0.4)";
	ctx.fill();
	ctx.lineWidth = 6;
	ctx.strokeStyle = "rgba(255,255,255,0.8)";
	ctx.stroke();
	drawEmoji(ctx, emoji, theme.emoji, badgeX, badgeY, 104);

	ctx.fillStyle = "#ffffff";
	ctx.font = `bold 52px ${NAME_FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.fillText(theme.caption, width / 2, height - 110);

	return canvas.toBuffer("image/png");
}

function wrapText(ctx, text, maxWidth) {
	const words = String(text).split(/\s+/);
	const lines = [];
	let line = "";
	for (const word of words) {
		const test = line ? line + " " + word : word;
		if (ctx.measureText(test).width > maxWidth && line) {
			lines.push(line);
			line = word;
		}
		else line = test;
	}
	if (line) lines.push(line);
	return lines;
}

async function buildSayImage(text, author) {
	const width = 900;
	const probe = createCanvas(width, 10).getContext("2d");
	probe.font = `48px ${NAME_FONT}`;
	const lines = wrapText(probe, text, width - 140);
	const height = Math.max(320, 140 + lines.length * 70 + (author ? 70 : 0));

	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");

	ctx.fillStyle = "#ffffff";
	ctx.fillRect(0, 0, width, height);
	ctx.fillStyle = "#111111";
	ctx.fillRect(0, 0, 18, height);

	ctx.font = `48px ${NAME_FONT}`;
	ctx.textAlign = "left";
	ctx.textBaseline = "top";
	let y = 70;
	for (const line of lines) {
		ctx.fillText(line, 70, y);
		y += 70;
	}

	if (author) {
		ctx.font = `32px ${NAME_FONT}`;
		ctx.fillStyle = "#555555";
		ctx.fillText("— " + author, width - 70 - ctx.measureText("— " + author).width, height - 70);
	}

	return canvas.toBuffer("image/png");
}

async function enhanceImage(url) {
	const image = await fetchImage(url, 30000);
	if (!image) throw new Error("could not download the image");

	const maxWidth = 2400;
	const scale = Math.min(2, maxWidth / image.width);
	const width = Math.round(image.width * scale);
	const height = Math.round(image.height * scale);

	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");
	ctx.imageSmoothingEnabled = true;
	ctx.imageSmoothingQuality = "high";
	ctx.filter = "contrast(1.08) saturate(1.15)";
	ctx.drawImage(image, 0, 0, width, height);

	return canvas.toBuffer("image/png");
}

// pollinations.ai free tier allows one image per 45s per network; it answers 402
// with a "Retry after Ns" hint that we honour instead of guessing.
const POLLINATIONS_GAP = 46000;
let pollinationsLastSuccess = 0;

function retryAfterMs(err) {
	const data = err && err.response && err.response.data;
	let text = "";
	if (Buffer.isBuffer(data)) text = data.toString("utf8");
	else if (typeof data === "string") text = data;
	else if (data) text = JSON.stringify(data);
	const match = /retry after (\d+)s/i.exec(text);
	return match ? Math.min((Number(match[1]) + 1) * 1000, 50000) : 0;
}

async function generateAiImage(prompt, { width = 512, height = 512, seed, attempts = 3 } = {}) {
	const safeSeed = Math.abs(Math.floor(Number(seed ?? Math.random() * 1e9))) % 2147483647;
	const url = "https://image.pollinations.ai/prompt/" + encodeURIComponent(prompt)
		+ `?width=${width}&height=${height}&nologo=true&seed=${safeSeed}`;

	let lastError;
	for (let attempt = 1; attempt <= attempts; attempt++) {
		const gap = pollinationsLastSuccess + POLLINATIONS_GAP - Date.now();
		if (pollinationsLastSuccess && gap > 0) await new Promise(resolve => setTimeout(resolve, gap));

		try {
			const res = await axios.get(url, {
				responseType: "arraybuffer",
				timeout: 120000,
				headers: { "User-Agent": "Mozilla/5.0" },
				validateStatus: status => status === 200
			});
			if (res.data && res.data.length > 1000) {
				pollinationsLastSuccess = Date.now();
				return Buffer.from(res.data);
			}
			lastError = new Error("empty image response");
		}
		catch (err) {
			lastError = err;
			const hint = retryAfterMs(err);
			await new Promise(resolve => setTimeout(resolve, hint || 5000));
		}
	}
	throw lastError || new Error("image generation failed");
}

async function buildCoupleDp({ uid, name = "User", side = "boy", seed = 0 }) {
	const size = 640;
	const themes = {
		boy: { bg: ["#1f4037", "#99f2c8"], ring: "#ffffff", label: "BOY" },
		girl: { bg: ["#4e54c8", "#8f94fb"], ring: "#ffffff", label: "GIRL" }
	};
	const theme = themes[side] || themes.boy;
	const canvas = createCanvas(size, size);
	const ctx = canvas.getContext("2d");

	drawBackground(ctx, size, size, theme.bg, 10);

	const avatar = await loadAvatar(uid, 480);
	const radius = 200, cx = size / 2, cy = size / 2 - 30;

	ctx.beginPath();
	ctx.arc(cx, cy, radius + 14, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(255,255,255,0.16)";
	ctx.fill();
	ctx.lineWidth = 12;
	ctx.strokeStyle = theme.ring;
	ctx.stroke();

	if (avatar) circleImage(ctx, avatar, cx, cy, radius);
	else placeholder(ctx, cx, cy, radius, name);

	const short = String(name).length > 16 ? String(name).slice(0, 15) + "…" : String(name);
	ctx.fillStyle = "#ffffff";
	ctx.font = `bold 40px ${NAME_FONT}`;
	ctx.textAlign = "center";
	ctx.textBaseline = "alphabetic";
	ctx.fillText(short, cx, size - 92);

	ctx.font = "bold 28px Arial";
	ctx.fillStyle = "rgba(255,255,255,0.75)";
	ctx.fillText(theme.label + " • COUPLE DP", cx, size - 44);

	return canvas.toBuffer("image/png");
}

async function removeBackground(url, tolerance = 32) {
	const image = await fetchImage(url, 30000);
	if (!image) throw new Error("could not download the image");

	const maxSide = 1600;
	const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
	const width = Math.round(image.width * scale), height = Math.round(image.height * scale);
	const canvas = createCanvas(width, height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(image, 0, 0, width, height);

	const data = ctx.getImageData(0, 0, width, height);
	const px = data.data;
	const visited = new Uint8Array(width * height);
	const queue = [];

	const near = (i, r, g, b) =>
		Math.abs(px[i] - r) <= tolerance &&
		Math.abs(px[i + 1] - g) <= tolerance &&
		Math.abs(px[i + 2] - b) <= tolerance;

	const push = (x, y, r, g, b) => {
		const p = y * width + x;
		if (visited[p]) return;
		const i = p * 4;
		if (!near(i, r, g, b)) return;
		visited[p] = 1;
		px[i + 3] = 0;
		queue.push(p);
	};

	const seeds = [];
	for (let x = 0; x < width; x++) { seeds.push([x, 0], [x, height - 1]); }
	for (let y = 0; y < height; y++) { seeds.push([0, y], [width - 1, y]); }

	for (const [x, y] of seeds) {
		const i = (y * width + x) * 4;
		push(x, y, px[i], px[i + 1], px[i + 2]);
	}

	while (queue.length) {
		const p = queue.pop();
		const x = p % width, y = (p - x) / width;
		const i = p * 4;
		const r = px[i], g = px[i + 1], b = px[i + 2];
		if (x > 0) push(x - 1, y, r, g, b);
		if (x < width - 1) push(x + 1, y, r, g, b);
		if (y > 0) push(x, y - 1, r, g, b);
		if (y < height - 1) push(x, y + 1, r, g, b);
	}

	ctx.putImageData(data, 0, 0);
	return canvas.toBuffer("image/png");
}

module.exports = { isAvailable, saveTempBuffer, buildCoupleDp, loadAvatar, loadAvatarBuffer, loadEmoji, buildPairCard, buildFunScene, buildActionScene, buildSayImage, enhanceImage, generateAiImage, removeBackground };
