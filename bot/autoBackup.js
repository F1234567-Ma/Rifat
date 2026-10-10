// GoatBot v3 — automatic SQLite database backups (config.json > autoBackup)
const fs = require("fs"), path = require("path");
const dbFile = path.join(process.cwd(), "database", "data", "data.sqlite");
const dir = path.join(process.cwd(), "backups");
function cfg() { return Object.assign({ enable: true, intervalHours: 6, keep: 5 }, (global.GoatBot.config || {}).autoBackup || {}); }
function list() {
	if (!fs.existsSync(dir)) return [];
	return fs.readdirSync(dir).filter(f => /^data-.*\.sqlite$/.test(f)).sort().reverse()
		.map(f => ({ name: f, size: fs.statSync(path.join(dir, f)).size, time: fs.statSync(path.join(dir, f)).mtimeMs }));
}
function run() {
	if ((global.GoatBot.config.database || {}).type !== "sqlite") return { ok: false, reason: "Database type is not sqlite" };
	if (!fs.existsSync(dbFile)) return { ok: false, reason: "Database file not found yet" };
	fs.mkdirSync(dir, { recursive: true });
	const name = `data-${new Date().toISOString().replace(/[:.]/g, "-")}.sqlite`;
	fs.copyFileSync(dbFile, path.join(dir, name));
	for (const old of list().slice(Math.max(1, cfg().keep))) fs.unlinkSync(path.join(dir, old.name));
	return { ok: true, name };
}
let timer = null;
function start() {
	const c = cfg();
	if (!c.enable || timer) return;
	timer = setInterval(() => { try { run(); } catch (_) {} }, Math.max(0.1, c.intervalHours) * 3600 * 1000);
	if (timer.unref) timer.unref();
}
module.exports = { run, list, start, dir };
