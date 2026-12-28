const { db, utils, GoatBot } = global;
const { log, getText } = utils;
const { creatingThreadData, creatingUserData } = global.client.database;

// A thread whose info could not be fetched used to be dropped from every later
// event (createThreadDataError + an early return), so that group or inbox stayed
// silent until the process restarted. It now gets an in-memory placeholder that
// commands can work with, and a quiet background retry replaces it later.
const RETRY_DELAYS = [30 * 1000, 2 * 60 * 1000, 5 * 60 * 1000, 15 * 60 * 1000, 60 * 60 * 1000];

function fallbackThread(threadID) {
    return {
        threadID,
        threadName: "",
        threadThemeID: null,
        emoji: null,
        adminIDs: [],
        imageSrc: null,
        approvalMode: false,
        members: [],
        banned: {},
        settings: {},
        data: {},
        isFallback: true
    };
}

function fallbackUser(userID) {
    return {
        userID,
        name: "",
        gender: 0,
        vanity: "",
        exp: 0,
        money: 0,
        banned: {},
        settings: {},
        data: {},
        isFallback: true
    };
}

function replaceThread(threadID, fresh) {
    const list = global.db.allThreadData;
    const index = list.findIndex(t => t.threadID == threadID);
    if (index !== -1)
        list[index] = fresh;
    else
        list.push(fresh);
}

function retryThread(threadsData, threadID, attempt = 0) {
    const delay = RETRY_DELAYS[Math.min(attempt, RETRY_DELAYS.length - 1)];
    const timer = setTimeout(async () => {
        const current = global.db.allThreadData.find(t => t.threadID == threadID);
        if (!current || !current.isFallback)
            return;
        const index = global.db.allThreadData.findIndex(t => t.threadID == threadID);
        if (index !== -1)
            global.db.allThreadData.splice(index, 1);
        try {
            const created = await threadsData.create(threadID);
            replaceThread(threadID, created);
            log.info("DATABASE", `Thread info recovered: ${threadID} | ${created.threadName || "(no name)"}`);
            const errorList = global.temp.createThreadDataError;
            const at = errorList.indexOf(threadID);
            if (at !== -1)
                errorList.splice(at, 1);
        }
        catch (err) {
            const existing = global.db.allThreadData.find(t => t.threadID == threadID);
            if (!existing)
                global.db.allThreadData.push(fallbackThread(threadID));
            if (err.name != "DATA_ALREADY_EXISTS" && attempt + 1 < RETRY_DELAYS.length)
                retryThread(threadsData, threadID, attempt + 1);
        }
    }, delay);
    if (timer.unref)
        timer.unref();
}

async function ensureThreadData(threadsData, threadID, { isE2EE = false } = {}) {
    const known = global.db.allThreadData.find(t => t.threadID == threadID);
    if (known)
        return known;

    // E2EE threads cannot be queried through the Graph API at all. They still get
    // a cached record so per-thread settings (prefix, aliases, language) work.
    if (isE2EE) {
        const placeholder = fallbackThread(threadID);
        global.db.allThreadData.push(placeholder);
        return placeholder;
    }
    if (isNaN(threadID))
        return fallbackThread(threadID);

    const inflight = creatingThreadData.find(t => t.threadID == threadID);
    if (inflight) {
        try {
            return await inflight.promise;
        }
        catch { /* fall through to create */ }
    }

    try {
        return await threadsData.create(threadID);
    }
    catch (err) {
        if (err.name != "DATA_ALREADY_EXISTS")
            log.err("DATABASE", `Thread ${threadID} not loaded — using a placeholder until the retry succeeds`, err);
        const raced = global.db.allThreadData.find(t => t.threadID == threadID);
        if (raced)
            return raced;
        const placeholder = fallbackThread(threadID);
        global.db.allThreadData.push(placeholder);
        if (!global.temp.createThreadDataError.includes(threadID))
            global.temp.createThreadDataError.push(threadID);
        retryThread(threadsData, threadID);
        return placeholder;
    }
}

async function ensureUserData(usersData, userID) {
    const known = global.db.allUserData.find(u => u.userID == userID);
    if (known)
        return known;
    if (isNaN(userID)) {
        const placeholder = fallbackUser(userID);
        global.db.allUserData.push(placeholder);
        return placeholder;
    }

    const inflight = creatingUserData.find(u => u.userID == userID);
    if (inflight) {
        try {
            return await inflight.promise;
        }
        catch { /* fall through to create */ }
    }

    try {
        return await usersData.create(userID);
    }
    catch (err) {
        if (err.name != "DATA_ALREADY_EXISTS")
            log.err("DATABASE", getText("handlerCheckData", "cantCreateUser", userID), err);
        const raced = global.db.allUserData.find(u => u.userID == userID);
        if (raced)
            return raced;
        const placeholder = fallbackUser(userID);
        global.db.allUserData.push(placeholder);
        return placeholder;
    }
}

module.exports = async function (usersData, threadsData, event) {
    const { threadID } = event;
    const senderID = event.senderID || event.author || event.userID;

    if (threadID)
        await ensureThreadData(threadsData, threadID, { isE2EE: event.isE2EE === true });
    if (senderID)
        await ensureUserData(usersData, senderID);
};

module.exports.ensureThreadData = ensureThreadData;
module.exports.ensureUserData = ensureUserData;
module.exports.fallbackThread = fallbackThread;
module.exports.fallbackUser = fallbackUser;
