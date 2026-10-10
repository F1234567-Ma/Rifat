// GoatBot v3 — listener health guard (R S Rifat)
// Symptom it fixes: group (regular MQTT) events silently stop while E2EE inbox keeps working.
// Rule: if E2EE traffic is flowing but NO regular event arrived for a long time, refresh the
// regular listener (same safe path FCA's heartbeat uses). Rate-limited, never touches E2EE.
const stats = require("./stats.js").data;
const SILENT_MS = 60 * 60 * 1000;      // no regular events for 60 min ...
const E2EE_RECENT_MS = 10 * 60 * 1000; // ... while E2EE spoke in the last 10 min
const COOLDOWN_MS = 30 * 60 * 1000;
let timer = null;
function tick() {
	try {
		const api = global.GoatBot && global.GoatBot.fcaApi;
		if (!api || typeof api.refreshMqtt !== "function") return;
		const now = Date.now();
		if (now - stats.lastRefreshAt < COOLDOWN_MS) return;
		const regularSilent = now - Math.max(stats.lastRegularAt, stats.startedAt) > SILENT_MS;
		const e2eeActive = stats.lastE2eeAt && now - stats.lastE2eeAt < E2EE_RECENT_MS;
		if (regularSilent && e2eeActive) {
			stats.refreshes++; stats.lastRefreshAt = now;
			console.log("[HEALTH] Group listener silent while E2EE is active — refreshing MQTT listener");
			api.refreshMqtt();
		}
	} catch (_) { /* never throw */ }
}
module.exports = {
	start() { if (!timer) { timer = setInterval(tick, 2 * 60 * 1000); if (timer.unref) timer.unref(); } },
	tick
};
