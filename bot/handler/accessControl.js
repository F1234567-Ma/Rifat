/**
 * Central access control for whitelist mode (users + threads).
 * Used by bot/login/login.js before an event reaches the handlers.
 *
 * Rules:
 *  - Bot admins (config.adminBot) are ALWAYS allowed.
 *  - If whiteListMode.enable      -> sender must be in whiteListMode.whiteListIds
 *  - If whiteListModeThread.enable -> thread must be in whiteListModeThread.whiteListThreadIds
 *  - If BOTH are enabled          -> allowed when sender OR thread is whitelisted
 *  - Commands listed in whiteListMode.ignoreCommand (or whiteListModeThread.ignoreCommand)
 *    are allowed for everybody.
 *  - Sender is resolved from senderID / userID / author, so reactions and
 *    group events (which have no senderID) are handled correctly.
 */
const toStrArr = v => (Array.isArray(v) ? v : []).map(x => String(x));

function getActor(event) {
	const id = event.senderID || event.userID || event.author;
	return id ? String(id) : "";
}

function isIgnoredCommand(event, prefix, ignoreLists) {
	if (typeof event.body !== "string" || !event.body)
		return false;
	const ignore = ignoreLists.flatMap(toStrArr).map(s => s.toLowerCase());
	if (!ignore.length)
		return false;
	let body = event.body.trim();
	if (prefix && body.startsWith(prefix))
		body = body.slice(prefix.length).trim();
	else if (prefix)
		return false;
	const name = (body.split(/\s+/)[0] || "").toLowerCase();
	if (!name)
		return false;
	const cmds = global.GoatBot?.commands;
	const real = cmds?.get(name)?.config?.name
		|| cmds?.get(global.GoatBot?.aliases?.get(name))?.config?.name
		|| name;
	return ignore.includes(real.toLowerCase());
}

function isAllowedByWhitelist(event, prefix) {
	const config = global.GoatBot?.config || {};
	const userWL = config.whiteListMode || {};
	const threadWL = config.whiteListModeThread || {};
	const userOn = userWL.enable === true;
	const threadOn = threadWL.enable === true;
	if (!userOn && !threadOn)
		return true;

	const actor = getActor(event);
	const threadID = event.threadID ? String(event.threadID) : "";

	if (actor && toStrArr(config.adminBot).includes(actor))
		return true;

	if (isIgnoredCommand(event, prefix, [userWL.ignoreCommand, threadWL.ignoreCommand]))
		return true;

	const userOk = !!actor && toStrArr(userWL.whiteListIds).includes(actor);
	const threadOk = !!threadID && toStrArr(threadWL.whiteListThreadIds).includes(threadID);

	if (userOn && threadOn)
		return userOk || threadOk;
	if (userOn)
		return userOk;
	return threadOk;
}

module.exports = { isAllowedByWhitelist, getActor };
