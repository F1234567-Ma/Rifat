"use strict";

var utils = require("../../utils/nexca-utils");
var logger = require("../../utils/nexca-logger");
var { globalAntiSuspension } = require("../../utils/antiSuspension");

var ALLOWED = {
    attachment: true, url: true, sticker: true, emoji: true,
    emojiSize: true, body: true, mentions: true, location: true,
    replyToMessage: true, replyTo: true, forwardAttachmentIds: true,
    effect: true, effect_id: true, effectID: true, effectId: true,
    textEffect: true, text_effect: true, text_effect_id: true,
    textEffectId: true, textEffectID: true,
    effectName: true, effect_name: true, text_effect_name: true,
    messageEffect: true, message_effect: true
};

var EMOJI_SIZES = { small: 1, medium: 2, large: 3 };

// Messenger animated message ("text") effects. Keys are friendly names,
// values are Facebook's effect ids sent as `text_effect_id`.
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

// Unified ids used by the Messenger web composer (tags + message_effects).
var MESSAGE_EFFECTS = {
    heart: "369239263222822", hearts: "369239263222822", like: "369239263222822",
    love: "369239383222810", kiss: "369239383222810",
    celebration: "370940413392601", celebrate: "370940413392601", party: "370940413392601",
    confetti: "369239343222814", sparkles: "369239343222814", sparkle: "369239343222814",
    fire: "369239433222805", flame: "369239433222805", hot: "369239433222805"
};

function resolveMessageEffect(effect) {
    if (typeof effect !== "string") return null;
    var key = effect.trim().toLowerCase();
    var id = MESSAGE_EFFECTS[key];
    return id ? { id: id, name: key } : null;
}

function toEmojiSize(size) {
    if (typeof size === "number" && !isNaN(size)) return Math.min(3, Math.max(1, size));
    if (typeof size === "string" && size in EMOJI_SIZES) return EMOJI_SIZES[size];
    return 1;
}

function hasLinks(text) {
    return /(https?:\/\/|www\.|t\.me\/|fb\.me\/|youtu\.be\/|facebook\.com\/|youtube\.com\/)/i.test(text);
}

function buildMentionData(msg, baseBody) {
    if (!Array.isArray(msg.mentions) || !msg.mentions.length) return null;
    var ids = [], offsets = [], lengths = [], types = [];
    for (var i = 0; i < msg.mentions.length; i++) {
        var mention = msg.mentions[i];
        // Ensure tag always has @ prefix — Facebook counts @ in both offset and length
        var tag = String(mention.tag || "");
        if (tag && !tag.startsWith("@")) tag = "@" + tag;
        var fromIndex = Number.isInteger(mention.fromIndex) ? mention.fromIndex : 0;
        var offset = baseBody.indexOf(tag, fromIndex);
        if (offset === -1) {
            // Fallback: search for bare name without @
            offset = baseBody.indexOf(tag.slice(1), fromIndex);
        }
        if (offset < 0) offset = 0;
        ids.push(String(mention.id || 0));
        offsets.push(offset);
        lengths.push(tag.length);   // includes @ — matches Facebook's expectation
        types.push("p");
    }
    return {
        mention_ids: ids.join(","),
        mention_offsets: offsets.join(","),
        mention_lengths: lengths.join(","),
        mention_types: types.join(",")
    };
}

function extractIdsFromPayload(payload) {
    var messageID = null, threadID = null;
    function walk(node) {
        if (!Array.isArray(node)) return;
        if (node[0] === 5 && (node[1] === "replaceOptimsiticMessage" || node[1] === "replaceOptimisticMessage")) {
            messageID = String(node[3]);
        }
        if (node[0] === 5 && node[1] === "writeCTAIdToThreadsTable") {
            var candidate = node[2];
            if (Array.isArray(candidate) && candidate[0] === 19) threadID = String(candidate[1]);
        }
        for (var i = 0; i < node.length; i++) walk(node[i]);
    }
    try { walk(payload && payload.step); } catch (_) { }
    return { threadID, messageID };
}

function publishLsRequestWithAck(mqttClient, content, requestId, timeout) {
    timeout = timeout || 15000;
    return new Promise((resolve, reject) => {
        var timer = setTimeout(() => {
            mqttClient.removeListener('message', onMessage);
            reject(new Error('MQTT sendMessage timed out after ' + timeout + 'ms'));
        }, timeout);

        function onMessage(topic, message) {
            if (topic !== '/ls_resp') return;
            try {
                var data = JSON.parse(message.toString());
                if (String(data.request_id) === String(requestId)) {
                    clearTimeout(timer);
                    mqttClient.removeListener('message', onMessage);
                    var extracted = extractIdsFromPayload(data.payload ? JSON.parse(data.payload) : {});
                    resolve({ threadID: extracted.threadID, messageID: extracted.messageID });
                }
            } catch (_) { }
        }

        mqttClient.on('message', onMessage);
        mqttClient.publish('/ls_req', JSON.stringify(content), { qos: 1 }, err => {
            if (err) {
                clearTimeout(timer);
                mqttClient.removeListener('message', onMessage);
                reject(err);
            }
        });
    });
}

module.exports = function (defaultFuncs, api, ctx) {
    var uploadAttachmentFn = require('../messaging/uploadAttachment')(defaultFuncs, api, ctx);

    async function uploadAttachments(attachments) {
        if (!Array.isArray(attachments)) attachments = [attachments];
        return uploadAttachmentFn(attachments);
    }

    async function sendViaMqtt(msg, threadID, replyToMessage) {
        var mqttClient = ctx.mqttClient || global.mqttClient;
        if (!mqttClient) throw new Error('MQTT client not available');

        var baseBody = msg.body != null ? String(msg.body) : "";
        var requestId = Math.floor(100 + Math.random() * 900);
        var epoch = (BigInt(Date.now()) * BigInt(4194304)).toString();

        var payload0 = {
            thread_id: String(threadID),
            otid: utils.generateOfflineThreadingID(),
            source: 0,
            send_type: 1,
            sync_group: 1,
            mark_thread_read: 1,
            text: baseBody === "" ? null : baseBody,
            initiating_source: 1,
            skip_url_preview_gen: 0,
            text_has_links: hasLinks(baseBody) ? 1 : 0,
            multitab_env: 0,
            metadata_dataclass: JSON.stringify({ media_accessibility_metadata: { alt_text: null } })
        };

        var mentionData = buildMentionData(msg, baseBody);
        if (mentionData) payload0.mention_data = mentionData;

        if (msg.sticker) { payload0.send_type = 2; payload0.sticker_id = msg.sticker; }
        if (msg.emoji) { payload0.send_type = 1; payload0.text = msg.emoji; payload0.hot_emoji_size = toEmojiSize(msg.emojiSize); }

        if (msg.location && msg.location.latitude != null && msg.location.longitude != null) {
            payload0.send_type = 1;
            payload0.location_data = {
                coordinates: { latitude: msg.location.latitude, longitude: msg.location.longitude },
                is_current_location: Boolean(msg.location.current),
                is_live_location: Boolean(msg.location.live)
            };
        }

        var effectiveReplyTo = replyToMessage || msg.replyToMessage || msg.replyTo;
        if (effectiveReplyTo) {
            payload0.reply_metadata = {
                reply_source_id: effectiveReplyTo,
                reply_source_type: 1,
                reply_type: 0
            };
        }

        // Animated message effect (hearts / gift / fire / confetti / sparkles ...)
        var effectVal = msg.effect || msg.effect_id || msg.effectID || msg.effectId ||
            msg.textEffect || msg.text_effect || msg.text_effect_id ||
            msg.textEffectId || msg.textEffectID ||
            msg.effectName || msg.effect_name || msg.text_effect_name || msg.messageEffect;
        var effectId = toTextEffectId(effectVal);
        var unifiedEffect = resolveMessageEffect(effectVal);
        var effectForm = null;
        if (unifiedEffect) {
            // Message effects must travel as a full Mercury form (with tags +
            // message_effects) inside the MQTT task, not as a bare task dict.
            var mid = utils.generateOfflineThreadingID();
            effectForm = {
                client: "mercury",
                action_type: "ma-type:user-generated-message",
                author: "fbid:" + ctx.userID,
                timestamp: Date.now(),
                timestamp_absolute: "Today",
                timestamp_relative: "12:00",
                timestamp_time_passed: "0",
                is_unread: false,
                is_cleared: false,
                is_forward: false,
                is_filtered_content: false,
                is_filtered_content_bh: false,
                is_filtered_content_account: false,
                is_filtered_content_quasar: false,
                is_filtered_content_invalid_app: false,
                is_spoof_warning: false,
                source: "source:chat:web",
                "source_tags[0]": "source:chat",
                body: baseBody,
                html_body: false,
                ui_push_phase: "V3",
                status: "0",
                offline_threading_id: mid,
                message_id: mid,
                threading_id: utils.generateThreadingID(ctx.clientID),
                manual_retry_cnt: "0",
                has_attachment: false,
                signatureID: utils.getGUID().replace(/-/g, "").slice(0, 8),
                thread_fbid: String(threadID),
                tags: [{
                    id: unifiedEffect.id,
                    offset: 0,
                    length: baseBody.length,
                    type: "message_effect"
                }],
                message_effects: {
                    effect_id: unifiedEffect.id,
                    effect_unified_id: unifiedEffect.id,
                    effect_type: "MESSAGE_EFFECT",
                    effect_name: unifiedEffect.name
                }
            };
            if (effectiveReplyTo) effectForm.replied_to_message_id = effectiveReplyTo;
            logger.info("Effect", "message_effects=" + unifiedEffect.id + " → thread " + threadID);
        } else if (effectId) {
            payload0.text_effect_id = effectId;
            logger.info("Effect", "text_effect_id=" + effectId + " → thread " + threadID);
        }

        if (msg.attachment) {
            payload0.send_type = 3;
            if (payload0.text === "") payload0.text = null;
            payload0.attachment_fbids = [];
            var list = Array.isArray(msg.attachment) ? msg.attachment : [msg.attachment];
            var preuploaded = [], toUpload = [];
            for (var item of list) {
                if (Array.isArray(item) && item.length >= 2 && typeof item[0] === "string") {
                    preuploaded.push(String(item[1]));
                } else if (utils.isReadableStream(item)) {
                    toUpload.push(item);
                }
            }
            if (preuploaded.length) payload0.attachment_fbids = payload0.attachment_fbids.concat(preuploaded);
            if (msg.forwardAttachmentIds && msg.forwardAttachmentIds.length) {
                payload0.attachment_fbids = payload0.attachment_fbids.concat(msg.forwardAttachmentIds.map(String));
            }

            if (toUpload.length) {
                var uploaded = await uploadAttachments(toUpload);
                for (var u of uploaded) {
                    if (!u) continue;
                    var fbid = u.image_id || u.video_id || u.audio_id || u.file_id || u.sticker_id || u.gif_id;
                    if (!fbid) {
                        var firstKey = Object.keys(u).find(function(k) { return u[k] && /^\d+$/.test(String(u[k])); });
                        if (firstKey) fbid = u[firstKey];
                    }
                    if (fbid) payload0.attachment_fbids.push(String(fbid));
                }
            }
            if (!payload0.attachment_fbids.length) delete payload0.attachment_fbids;
        }

        if (effectForm) {
            // Effect sends mirror the working Mercury-in-MQTT shape exactly.
            var effectContent = {
                app_id: '2220391788200892',
                payload: JSON.stringify({
                    payload: JSON.stringify(effectForm),
                    tasks: [{
                        label: 46,
                        payload: JSON.stringify(effectForm),
                        queue_name: String(threadID),
                        task_id: 0,
                        failure_count: null
                    }],
                    epoch_id: effectForm.offline_threading_id,
                    version_id: '7553237234719461'
                }),
                request_id: requestId,
                type: 3
            };
            try {
                var effectResult = await publishLsRequestWithAck(mqttClient, effectContent, requestId, 15000);
                logger.info("Effect", "ack ok for thread " + threadID);
                return effectResult;
            } catch (effectErr) {
                // Never swallow the message: if the effect variant is not acked
                // (stale effect id / server rejection), fall through and send
                // the plain message so the user still gets a reply.
                logger.warn("Effect", "send failed, falling back to plain message: " + (effectErr && effectErr.message));
            }
        }

        var tasks = [
            {
                label: '46',
                payload: JSON.stringify(payload0),
                queue_name: String(threadID),
                task_id: 0,
                failure_count: null
            },
            {
                label: '21',
                payload: JSON.stringify({
                    thread_id: String(threadID),
                    last_read_watermark_ts: Date.now(),
                    sync_group: 1
                }),
                queue_name: String(threadID),
                task_id: 1,
                failure_count: null
            }
        ];

        var content = {
            app_id: '2220391788200892',
            payload: JSON.stringify({
                tasks: tasks,
                epoch_id: epoch,
                version_id: '6120284488008082',
                data_trace_id: null
            }),
            request_id: requestId,
            type: 3
        };

        return publishLsRequestWithAck(mqttClient, content, requestId, 15000);
    }

    return async function sendMessage(msg, threadID, callback, replyToMessage, isSingleUser) {
        if (typeof msg === "string") msg = { body: msg };
        if (typeof callback !== "function") { callback = null; }

        var resolve, reject;
        var promise = new Promise((res, rej) => { resolve = res; reject = rej; });

        for (var key in msg) {
            if (!ALLOWED[key]) {
                var err = { error: "sendMessage: Unknown property '" + key + "'" };
                if (callback) callback(err);
                else reject(err);
                return promise;
            }
        }

        // Auto-detect isSingleUser from ctx.threadTypes if not explicitly provided.
        // parseDelta in listenMqtt.js populates ctx.threadTypes[senderID] = 'dm' | 'group'
        if (isSingleUser === undefined && ctx.threadTypes) {
            isSingleUser = ctx.threadTypes[String(threadID)] === 'dm';
        }

        // Rate-limit / pace outbound sends so the bot never floods a thread
        // (protects against spam loops and send errors). Opt-out via
        // globalOptions.antiBan === false; on by default. This never throws
        // in normal operation (it only adds delay), the try/catch is
        // defensive so a bug in here can never block a real send.
        if (!ctx.globalOptions || ctx.globalOptions.antiBan !== false) {
            try {
                await globalAntiSuspension.prepareBeforeMessage(threadID, msg.body || "");
            } catch (err) {
                logger("AntiSuspension prepareBeforeMessage error: " + (err && err.message ? err.message : err), "warn");
            }
        }

        // DM sends on E2EE threads — skip MQTT entirely, always.
        // Facebook does not deliver plaintext MQTT bodies into an E2EE (Signal Protocol)
        // thread — this applies to TEXT replies just as much as attachments. Previously
        // only attachment sends were routed through the E2EE bridge, so every plain-text
        // bot reply inside an E2EE DM silently vanished (sent over MQTT, never delivered).
        // Now: if the DM is E2EE-connected, ALL sends (text or attachment) go through the
        // Noise WebSocket / Signal Protocol bridge. Only non-E2EE DM attachments fall back
        // to OldMessage; everything else falls through to the normal MQTT path below.
        var useE2EE = isSingleUser && api.e2ee && typeof api.e2ee.isConnected === "function" && api.e2ee.isConnected();
        var useE2EEGroup = !isSingleUser && api.e2ee && typeof api.e2ee.isKnownE2EEGroup === "function" &&
            api.e2ee.isKnownE2EEGroup(String(threadID)) && typeof api.e2ee.isConnected === "function" && api.e2ee.isConnected();
        useE2EE = useE2EE || useE2EEGroup;

        if (useE2EE) {
            try {
                var e2eeResult = await api.e2ee.sendMessage(String(threadID), msg, replyToMessage);
                var wrapped = e2eeResult && e2eeResult.messageId
                    ? { threadID: String(threadID), messageID: String(e2eeResult.messageId) }
                    : e2eeResult;
                if (callback) callback(null, wrapped);
                else resolve(wrapped);
            } catch (e2eeErr) {
                globalAntiSuspension.checkAccountHealth(e2eeErr);
                logger.error("sendMessage", "E2EE DM send failed: " + (e2eeErr.message || e2eeErr));
                if (callback) callback(e2eeErr);
                else reject(e2eeErr);
            }
            return promise;
        }

        if (isSingleUser && msg.attachment) {
            // Non-E2EE DM with attachment.
            // /messaging/send/ with other_user_fbid routing works for plain DMs.
            try {
                var omResult = await new Promise((res2, rej2) => {
                    api.OldMessage(msg, threadID, (err2, data2) => err2 ? rej2(err2) : res2(data2), replyToMessage, true);
                });
                if (callback) callback(null, omResult);
                else resolve(omResult);
            } catch (omErr) {
                globalAntiSuspension.checkAccountHealth(omErr);
                logger.error("sendMessage", "DM attachment via OldMessage failed: " + (omErr.error || omErr.message || omErr));
                if (callback) callback(omErr);
                else reject(omErr);
            }
            return promise;
        }

        try {
            var result = await sendViaMqtt(msg, threadID, replyToMessage);
            if (callback) callback(null, result);
            else resolve(result);
        } catch (mqttErr) {
            logger.warn("sendMessage", "MQTT failed, falling back to OldMessage: " + (mqttErr.message || mqttErr));
            try {
                var fbResult = await new Promise((res2, rej2) => {
                    api.OldMessage(msg, threadID, (err2, data2) => err2 ? rej2(err2) : res2(data2), replyToMessage, isSingleUser);
                });
                if (callback) callback(null, fbResult);
                else resolve(fbResult);
            } catch (fbErr) {
                globalAntiSuspension.checkAccountHealth(fbErr);
                logger.error("sendMessage", fbErr.error || fbErr.message || fbErr);
                if (callback) callback(fbErr);
                else reject(fbErr);
            }
        }

        return promise;
    };
};