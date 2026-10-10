"use strict";

var utils = require("../../utils/nexca-utils");
var logger = require("../../utils/nexca-logger");
var bluebird = require("bluebird");
var { globalAntiSuspension } = require("../../utils/antiSuspension");

var allowedProperties = {
    attachment: true, url: true, sticker: true, emoji: true,
    emojiSize: true, body: true, mentions: true, location: true,
    effect: true, effect_id: true, effectID: true, effectId: true,
    textEffect: true, text_effect: true, text_effect_id: true,
    textEffectId: true, textEffectID: true,
    effectName: true, effect_name: true, text_effect_name: true
};

var TEXT_EFFECTS = {
    hearts: "1", heart: "1", love: "1", loveeffect: "1",
    gift: "2", present: "2", box: "2", giftbox: "2",
    fire: "3", flame: "3", hot: "3", fireeffect: "3",
    confetti: "4", party: "4", celebrate: "4", celebration: "4",
    sparkles: "5", sparkle: "5", star: "5", stars: "5", magic: "5",
    laugh: "6", lol: "6", lmao: "6", haha: "6",
    cry: "7", sad: "7", tears: "7", crieffect: "7",
    angry: "8", mad: "8", rage: "8", anryeffect: "8",
    wow: "9", surprised: "9", shock: "9", omg: "9",
    kiss: "10", kissy: "10", lovekiss: "10"
};

function toTextEffectId(effect) {
    if (effect === null || effect === undefined) return null;
    if (typeof effect === "number" && !isNaN(effect)) return String(effect);
    if (typeof effect === "string") {
        var str = effect.trim();
        if (!str) return null;
        if (TEXT_EFFECTS[str.toLowerCase()]) return TEXT_EFFECTS[str.toLowerCase()];
        if (/^\d+$/.test(str)) return str;
        return str;
    }
    return null;
}

// Unified message-effect ids used by the web composer (tags + message_effects).
var MESSAGE_EFFECTS = {
    heart: "369239263222822", hearts: "369239263222822", like: "369239263222822",
    love: "369239383222810", kiss: "369239383222810",
    celebration: "370940413392601", celebrate: "370940413392601", party: "370940413392601",
    confetti: "369239343222814", sparkles: "369239343222814", sparkle: "369239343222814",
    fire: "369239433222805", flame: "369239433222805", hot: "369239433222805"
};

function resolveMessageEffect(effect) {
    if (effect === null || effect === undefined) return null;
    if (typeof effect !== "string") return null;
    var key = effect.trim().toLowerCase();
    var id = MESSAGE_EFFECTS[key];
    if (!id) return null;
    return { id: id, name: key };
}

module.exports = function (defaultFuncs, api, ctx) {

    function uploadAttachment(attachments, callback) {
        var uploads = [];
        for (var i = 0; i < attachments.length; i++) {
            if (!utils.isReadableStream(attachments[i])) {
                return callback({ error: "Attachment must be a readable stream." });
            }
            uploads.push(
                defaultFuncs.postFormData("https://upload.facebook.com/ajax/mercury/upload.php", ctx.jar, {
                    upload_1024: attachments[i],
                    voice_clip: "true"
                })
                    .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
                    .then(resData => {
                        if (resData.error) throw resData;
                        return resData.payload.metadata[0];
                    })
            );
        }
        bluebird.all(uploads)
            .then(resData => callback(null, resData))
            .catch(err => { globalAntiSuspension.checkAccountHealth(err); logger.error("OldMessage.upload", err); callback(err); });
    }

    function getUrl(url, callback) {
        defaultFuncs.post("https://www.facebook.com/message_share_attachment/fromURI/", ctx.jar, {
            image_height: 960, image_width: 960, uri: url
        })
            .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
            .then(resData => {
                if (resData.error) return callback(resData);
                if (!resData.payload) return callback({ error: "Invalid URL" });
                callback(null, resData.payload.share_data.share_params);
            })
            .catch(err => { logger.error("OldMessage.getUrl", err); callback(err); });
    }

    function sendContent(form, threadID, isSingleUser, messageAndOTID, callback) {
        if (utils.getType(threadID) === "Array") {
            for (var i = 0; i < threadID.length; i++) form["specific_to_list[" + i + "]"] = "fbid:" + threadID[i];
            form["specific_to_list[" + threadID.length + "]"] = "fbid:" + ctx.userID;
            form["client_thread_id"] = "root:" + messageAndOTID;
        } else {
            if (isSingleUser) {
                form["specific_to_list[0]"] = "fbid:" + threadID;
                form["specific_to_list[1]"] = "fbid:" + ctx.userID;
                form["other_user_fbid"] = threadID;
            } else {
                form["thread_fbid"] = threadID;
            }
        }

        if (ctx.globalOptions.pageID) {
            form["author"] = "fbid:" + ctx.globalOptions.pageID;
            form["specific_to_list[1]"] = "fbid:" + ctx.globalOptions.pageID;
            form["creator_info[creatorID]"] = ctx.userID;
            form["creator_info[creatorType]"] = "direct_admin";
        }

        defaultFuncs.post("https://www.facebook.com/messaging/send/", ctx.jar, form)
            .then(utils.parseAndCheckLogin(ctx, defaultFuncs))
            .then(resData => {
                if (!resData.payload) {
                    globalAntiSuspension.checkAccountHealth(resData);
                    throw resData;
                }
                var messageID = (resData.payload.actions && resData.payload.actions[0] &&
                    resData.payload.actions[0].message_id) || null;
                var threadID2 = resData.payload.thread_fbid ||
                    (resData.payload.actions && resData.payload.actions[0] && resData.payload.actions[0].thread_fbid);
                callback(null, {
                    threadID: threadID2 ? String(threadID2) : String(threadID),
                    messageID: messageID ? String(messageID) : null,
                    timestamp: resData.payload.timestamp
                });
            })
            .catch(err => {
                globalAntiSuspension.checkAccountHealth(err);
                logger.error("OldMessage.send", (err && (err.error || err.message)) || err);
                callback(err);
            });
    }

    function send(form, threadID, isSingleUser, callback) {
        var messageAndOTID = utils.generateOfflineThreadingID();
        form.client = "mercury";
        form.action_type = "ma-type:user-generated-message";
        form.timestamp = Date.now();
        form.timestamp_absolute = "Today";
        form.timestamp_relative = "12:00";
        form.timestamp_time_passed = "0";
        form.is_unread = false;
        form.is_cleared = false;
        form.is_forward = false;
        form.is_filtered_content = false;
        form.is_filtered_content_bec = false;
        form.is_filtered_content_account = false;
        form.is_filtered_content_quasar = false;
        form.is_filtered_content_invalid_app = false;
        form.is_not_supported = false;
        form.message_id = messageAndOTID;
        form.offline_threading_id = messageAndOTID;
        form.ephemeral_ttl_mode = 0;
        form.manual_retry_cnt = 0;
        form.has_attachment = false;
        form.signatureID = utils.getGUID().replace(/-/g, "").slice(0, 8);
        const doSend = () => sendContent(form, threadID, isSingleUser, messageAndOTID, callback);
        if (!ctx.globalOptions || ctx.globalOptions.antiBan !== false) {
            globalAntiSuspension.prepareBeforeMessage(threadID, form.body || "").then(doSend).catch(doSend);
        } else {
            doSend();
        }
    }

    return function OldMessage(msg, threadID, callback, replyToMessage, isSingleUser) {
        if (typeof msg === "string") msg = { body: msg };

        if (msg.body && /(https?:\/\/|www\.|t\.me\/|fb\.me\/|youtu\.be\/|facebook\.com\/|youtube\.com\/)/i.test(msg.body)) {
            return require('./sendMessage')(defaultFuncs, api, ctx)(msg, threadID, callback, replyToMessage, false);
        }

        var resolveFunc = () => { };
        var rejectFunc = () => { };
        var promise = new Promise((res, rej) => { resolveFunc = res; rejectFunc = rej; });
        if (!callback) {
            callback = (err, data) => err ? rejectFunc(err) : resolveFunc(data);
        }

        for (var key in msg) {
            if (!allowedProperties[key]) {
                return callback({ error: "OldMessage: Unknown property '" + key + "'" });
            }
        }

        var form = {};
        if (msg.body) form.body = msg.body;

        if (msg.mentions && Array.isArray(msg.mentions)) {
            form.body = msg.body || "";
            form['profile_to_mention[0]'] = msg.mentions.map(m => m.id).join(",");
        }

        if (replyToMessage) form.replied_to_message_id = replyToMessage;

        var effectVal = msg.effect || msg.effect_id || msg.effectID || msg.effectId ||
            msg.textEffect || msg.text_effect || msg.text_effect_id ||
            msg.textEffectId || msg.textEffectID ||
            msg.effectName || msg.effect_name || msg.text_effect_name || msg.messageEffect;
        var effectId = toTextEffectId(effectVal);
        if (effectId) form.message_effect_id = effectId;
        var unifiedEffect = resolveMessageEffect(effectVal);
        if (unifiedEffect) {
            form.tags = [{
                id: unifiedEffect.id,
                offset: 0,
                length: (form.body || "").length,
                type: "message_effect"
            }];
            form.message_effects = {
                effect_id: unifiedEffect.id,
                effect_unified_id: unifiedEffect.id,
                effect_type: "MESSAGE_EFFECT",
                effect_name: unifiedEffect.name
            };
        }

        if (msg.sticker) {
            form["has_attachment"] = true;
            form["sticker_id"] = msg.sticker;
            return send(form, threadID, isSingleUser, callback);
        }

        if (msg.emoji) {
            form.body = msg.emoji;
            var size = msg.emojiSize || "small";
            form["emoji_size"] = size;
            return send(form, threadID, isSingleUser, callback);
        }

        if (msg.url) {
            return getUrl(msg.url, (err, shareData) => {
                if (err) return callback(err);
                form["has_attachment"] = true;
                form["image_ids[0]"] = shareData.image_ids && shareData.image_ids[0];
                form["share_params"] = JSON.stringify(shareData);
                send(form, threadID, isSingleUser, callback);
            });
        }

        if (msg.attachment) {
            var attachments = Array.isArray(msg.attachment) ? msg.attachment : [msg.attachment];
            return uploadAttachment(attachments, (err, uploaded) => {
                if (err) return callback(err);
                form["has_attachment"] = true;
                uploaded.forEach((u, i) => {
                    if (u.image_id) form["image_ids[" + i + "]"] = u.image_id;
                    else if (u.video_id) form["video_ids[" + i + "]"] = u.video_id;
                    else if (u.file_id) form["file_ids[" + i + "]"] = u.file_id;
                    else if (u.audio_id) form["audio_ids[" + i + "]"] = u.audio_id;
                });
                send(form, threadID, isSingleUser, callback);
            });
        }

        send(form, threadID, isSingleUser, callback);
        return promise;
    };
};
