// GoatBot v3 — long-run watchdog (R S Rifat)
// Keeps the process alive for weeks instead of hours:
//   * an inbox that dies while groups still work (E2EE drop) is reconnected
//   * a listener that stops delivering events is refreshed, then the bot relogs
//   * chat caches are trimmed so memory and reply maps stop growing
//   * a runaway heap restarts the process cleanly instead of freezing it
const stats = require("./stats.js").data;
const log = require("../logger/log.js");

const TICK_MS = 60 * 1000;
const EVENT_SILENT_MS = 45 * 60 * 1000;
const EVENT_DEAD_MS = 90 * 60 * 1000;
const E2EE_STALE_MS = 5 * 60 * 1000;
const E2EE_RELOGIN_MS = 30 * 60 * 1000;
const HEAP_TRIM = 1.4 * 1024 * 1024 * 1024;
const HEAP_RESTART = 1.8 * 1024 * 1024 * 1024;
const MAP_LIMIT = 800;

const state = {
    api: null,
    timer: null,
    startedAt: Date.now(),
    lastE2eeOk: Date.now(),
    e2eeEverConnected: false,
    lastE2eeTry: 0,
    e2eeAttempts: 0,
    e2eeTrying: false,
    lastRefresh: 0,
    lastRelogin: 0,
    authBrokenSince: 0
};

function e2eeConnected(api) {
    try {
        if (!api || !api.e2ee || typeof api.e2ee.isConnected !== "function")
            return null;
        return api.e2ee.isConnected();
    }
    catch {
        return null;
    }
}

function pruneCaches() {
    const goat = global.GoatBot;
    if (!goat)
        return;
    for (const name of ["onReply", "onReaction"]) {
        const map = goat[name];
        if (map && typeof map.size === "number" && map.size > MAP_LIMIT) {
            let drop = map.size - MAP_LIMIT;
            for (const key of map.keys()) {
                if (drop-- <= 0)
                    break;
                map.delete(key);
            }
        }
    }
    if (goat.callbackListenTime && typeof goat.callbackListenTime === "object") {
        const keys = Object.keys(goat.callbackListenTime);
        if (keys.length > 50)
            for (const key of keys.slice(0, keys.length - 50))
                delete goat.callbackListenTime[key];
    }
    if (Array.isArray(goat.storage5Message) && goat.storage5Message.length > 10)
        goat.storage5Message.splice(0, goat.storage5Message.length - 10);
    const temp = global.temp;
    if (Array.isArray(temp && temp.createThreadDataError) && temp.createThreadDataError.length > 500)
        temp.createThreadDataError.splice(0, temp.createThreadDataError.length - 500);
    if (Array.isArray(temp && temp.createThreadData) && temp.createThreadData.length > 200)
        temp.createThreadData.splice(0, temp.createThreadData.length - 200);
}

function trimHeap() {
    const used = process.memoryUsage().heapUsed;
    if (used < HEAP_TRIM)
        return used;
    pruneCaches();
    if (global.gc) {
        try { global.gc(); } catch { /* ignore */ }
    }
    const after = process.memoryUsage().heapUsed;
    log.warn("WATCHDOG", `Heap ${(used / 1048576).toFixed(0)}MB -> ${(after / 1048576).toFixed(0)}MB after cache trim`);
    return after;
}

function relogin(reason) {
    const now = Date.now();
    if (now - state.lastRelogin < 10 * 60 * 1000)
        return;
    state.lastRelogin = now;
    try {
        if (typeof global.GoatBot?.reLoginBot === "function") {
            log.warn("WATCHDOG", `Relogging the bot (${reason})`);
            return global.GoatBot.reLoginBot();
        }
    }
    catch (err) {
        log.err("WATCHDOG", `Relogin failed (${reason})`, err);
    }
}

async function guardE2EE() {
    const api = state.api;
    if (!api || typeof api.connectE2EE !== "function" || global.GoatBot?.config?.e2ee?.enable === false)
        return;
    const connected = e2eeConnected(api);
    if (connected === true) {
        state.lastE2eeOk = Date.now();
        state.e2eeEverConnected = true;
        // fca reports "connected" even when the Noise socket is stuck on an
        // expired CAT token; a fresh login is the only way out of that state.
        if (api.e2ee && api.e2ee._e2eeAuthBroken) {
            state.authBrokenSince = state.authBrokenSince || Date.now();
            if (Date.now() - state.authBrokenSince > 10 * 60 * 1000) {
                state.authBrokenSince = 0;
                return relogin("e2ee-auth-broken");
            }
        }
        else {
            state.authBrokenSince = 0;
        }
        return;
    }
    if (connected === null)
        return;
    const now = Date.now();
    if (state.e2eeTrying)
        return;
    if (state.e2eeEverConnected && now - state.lastE2eeOk < E2EE_STALE_MS)
        return;
    if (state.e2eeEverConnected && now - state.lastE2eeOk > E2EE_RELOGIN_MS) {
        state.lastE2eeOk = now;
        return relogin("e2ee-dead");
    }
    const backoff = Math.min(15 * 60 * 1000, 30 * 1000 * Math.pow(2, state.e2eeAttempts));
    if (now - state.lastE2eeTry < backoff)
        return;
    state.lastE2eeTry = now;
    state.e2eeAttempts++;
    state.e2eeTrying = true;
    try {
        log.info("WATCHDOG", `E2EE inbox is down — reconnecting (attempt ${state.e2eeAttempts})`);
        await api.connectE2EE();
        if (e2eeConnected(api) !== false) {
            state.lastE2eeOk = Date.now();
            state.e2eeEverConnected = true;
            state.e2eeAttempts = 0;
            log.success("WATCHDOG", "E2EE inbox reconnected");
        }
    }
    catch (err) {
        log.warn("WATCHDOG", `E2EE reconnect failed: ${err && err.message ? err.message : err}`);
    }
    finally {
        state.e2eeTrying = false;
    }
}

function checkListener() {
    const api = state.api;
    const now = Date.now();
    const silent = now - Math.max(stats.lastEventAt || 0, state.startedAt);

    if (silent > EVENT_DEAD_MS) {
        relogin("listener-dead");
        return;
    }
    if (silent < EVENT_SILENT_MS || now - state.lastRefresh < 15 * 60 * 1000)
        return;

    state.lastRefresh = now;
    try {
        if (typeof api?.refreshMqtt === "function") {
            log.warn("WATCHDOG", "No events for a while — refreshing the MQTT listener");
            api.refreshMqtt();
        }
        else if (typeof api?.stopListening === "function" && typeof global.GoatBot?.callBackListen === "function") {
            log.warn("WATCHDOG", "No events for a while — restarting the listener");
            Promise.resolve(api.stopListening()).catch(() => { });
            const timer = setTimeout(() => {
                try {
                    const listen = typeof api.listenE2EE === "function" ? api.listenE2EE : api.listenMqtt;
                    global.GoatBot.Listening = listen(global.GoatBot.callBackListen);
                }
                catch { /* login.js reports listen failures */ }
            }, 2000);
            if (timer.unref)
                timer.unref();
        }
    }
    catch (err) {
        log.err("WATCHDOG", "Listener refresh failed", err);
    }
}

async function tick() {
    try {
        pruneCaches();
        const heap = trimHeap();
        if (heap > HEAP_RESTART) {
            log.warn("WATCHDOG", `Heap ${(heap / 1048576).toFixed(0)}MB is too high — restarting cleanly`);
            return process.exit(2);
        }
        await guardE2EE();
        checkListener();
    }
    catch (err) {
        log.err("WATCHDOG", "watchdog tick failed", err);
    }
}

module.exports = {
    state,
    pruneCaches,
    tick,
    start(api) {
        if (global.GoatBot?.config?.resilience?.enable === false)
            return;
        if (api)
            state.api = api;
        if (state.timer)
            return;
        state.startedAt = Date.now();
        state.timer = setInterval(tick, TICK_MS);
        // E2EE is not auto-connected at login; without this the inbox stays
        // dead until the first watchdog tick + stale window (~5-6 min),
        // which looks exactly like "commands do not work in E2EE chats".
        guardE2EE().catch(() => {});
        if (state.timer.unref)
            state.timer.unref();
        log.info("WATCHDOG", "Long-run watchdog started (E2EE, listener, cache and heap checks)");
    },
    stop() {
        if (state.timer) {
            clearInterval(state.timer);
            state.timer = null;
        }
    }
};
