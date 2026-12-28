// GoatBot v3 — lightweight runtime counters (read by the status command)
const s = global.GoatBot.stats = global.GoatBot.stats || {
	startedAt: Date.now(), events: 0, commands: 0, errors: 0,
	lastEventAt: 0, lastRegularAt: 0, lastE2eeAt: 0, lastErrorAt: 0, refreshes: 0, lastRefreshAt: 0, lastErrorAt0: 0, lastError: "", perCommand: {}
};
module.exports = {
	data: s,
	onEvent(ev) { s.events++; const n = Date.now(); s.lastEventAt = n; if (ev && ev.isE2EE) s.lastE2eeAt = n; else s.lastRegularAt = n; },
	onCommand(name) { s.commands++; s.perCommand = s.perCommand || {}; s.perCommand[name] = (s.perCommand[name] || 0) + 1; },
	onError(name, err) { s.errors++; s.lastErrorAt = Date.now(); s.lastError = `${name}: ${(err && err.message) || err}`.slice(0, 200); }
};
