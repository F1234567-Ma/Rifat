const fs = require("fs");
const path = require("path");

module.exports = {
	config: {
		name: "funcheck",
		version: "1.0.0",
		author: "RS RIFAT",
		countDown: 5,
		role: 1,
		description: {
			bn: "ফান/ইমেজ কমান্ডগুলোর সিস্টেম চেক (canvas, ফন্ট, অ্যাভাটার, অ্যাটাচমেন্ট)",
			en: "Diagnose the image commands (canvas, fonts, avatar, attachment)"
		},
		category: "system",
		guide: {
			bn: "{pn} — চেক রিপোর্ট পাঠাবে",
			en: "{pn} — sends a diagnostic report"
		}
	},

	onStart: async function ({ api, event }) {
		const { threadID, messageID, senderID } = event;
		const lines = [];
		const mark = ok => (ok ? "✅" : "❌");

		let fun = null;
		try {
			fun = require("./assets/funImage");
			lines.push(`${mark(true)} funImage module loaded`);
		}
		catch (e) {
			lines.push(`${mark(false)} funImage module: ${e.message}`);
		}

		const canvasOk = !!(fun && fun.isAvailable());
		lines.push(`${mark(canvasOk)} canvas module ${canvasOk ? "available" : "MISSING (npm install canvas)"}`);

		const fonts = ["NotoSansBengali-Regular.ttf", "NotoSansBengali-Bold.ttf", "Noto Emoji Regular 400.ttf"];
		const missingFonts = fonts.filter(f => !fs.existsSync(path.join(__dirname, "assets", "font", f)));
		lines.push(`${mark(missingFonts.length === 0)} fonts ${missingFonts.length ? "missing: " + missingFonts.join(", ") : "ok"}`);

		const cacheDir = path.join(__dirname, "cache");
		let cacheOk = false;
		try {
			if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
			const probe = path.join(cacheDir, `.probe_${Date.now()}`);
			fs.writeFileSync(probe, "ok");
			fs.unlinkSync(probe);
			cacheOk = true;
		}
		catch (e) { }
		lines.push(`${mark(cacheOk)} cache dir writable`);

		if (fun && canvasOk) {
			try {
				const card = await fun.buildPairCard({
					style: 2, uid1: senderID, uid2: senderID,
					name1: "Test", name2: "User", percent: 99
				});
				lines.push(`${mark(card.length > 1000)} card render ${Math.round(card.length / 1024)}KB`);

				const avatar = await fun.loadAvatarBuffer(senderID);
				lines.push(`${mark(!!avatar)} avatar fetch ${avatar ? Math.round(avatar.length / 1024) + "KB" : "failed (graph.facebook.com)"}`);

				const filePath = fun.saveTempBuffer(card, "funcheck");
				return api.sendMessage({
					body: "🔍 FUNCHECK\n" + lines.join("\n"),
					attachment: fs.createReadStream(filePath)
				}, threadID, () => {
					if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
				}, messageID);
			}
			catch (e) {
				lines.push(`${mark(false)} render error: ${e.message}`);
			}
		}

		return api.sendMessage("🔍 FUNCHECK\n" + lines.join("\n"), threadID, messageID);
	}
};
