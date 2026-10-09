// GoatBot v3 — persistent error log (logs/error.log, rotated at 2 MB)
const fs = require("fs"), path = require("path");
const dir = path.join(process.cwd(), "logs"), file = path.join(dir, "error.log"), MAX = 2 * 1024 * 1024;
let installed = false;
function write(kind, err) {
	try {
		fs.mkdirSync(dir, { recursive: true });
		if (fs.existsSync(file) && fs.statSync(file).size > MAX) fs.renameSync(file, file + ".old");
		const msg = err && err.stack ? err.stack : String(err);
		fs.appendFileSync(file, `[${new Date().toISOString()}] ${kind}: ${msg}\n`);
		if (global.GoatBot && global.GoatBot.stats) { global.GoatBot.stats.errors++; global.GoatBot.stats.lastErrorAt = Date.now(); global.GoatBot.stats.lastError = `${kind}: ${(err && err.message) || err}`.slice(0, 200); }
	} catch (_) { /* never throw from the logger */ }
}
module.exports = {
	file, write,
	install() {
		if (installed) return; installed = true;
		process.on("unhandledRejection", e => write("unhandledRejection", e));
		process.on("uncaughtException", e => write("uncaughtException", e));
	}
};
