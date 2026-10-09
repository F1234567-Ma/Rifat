// GoatBot v3 — starts the v3 runtime helpers once per process
if (!global.__v3boot) {
	global.__v3boot = true;
	require("./stats.js");
	require("./errorLog.js").install();
	require("./autoBackup.js").start();
	require("./health.js").start();
}
