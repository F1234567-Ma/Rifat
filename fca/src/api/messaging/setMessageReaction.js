"use strict";

const logger = require("../../../func/logger");
const { generateOfflineThreadingID, getCurrentTimestamp } = require("../../utils/format");

// Messenger "Facebook reactions" row (the animated set Messenger shows above the
// plain emoji). All of them travel with reaction_style 2; "care" is the odd one:
// it is sent as the same heart as "love" but with reaction_style 3, which is what
// makes Messenger draw the hand-with-heart animation instead of the plain heart.
// Plain emoji keep reaction_style null, and forceCustomReaction sends 1.
const FACEBOOK_REACTIONS = {
  like: { value: "👍", style: 2 },
  love: { value: "❤", style: 2 },
  care: { value: "❤", style: 3 },
  haha: { value: "😆", style: 2 },
  wow: { value: "😮", style: 2 },
  sad: { value: "😢", style: 2 },
  angry: { value: "😡", style: 2 }
};

function normalizeReaction(reaction) {
  if (typeof reaction !== "string") return { value: reaction, style: null };
  const key = reaction.trim().toLowerCase().replace(/^:|:$/g, "");
  if (Object.prototype.hasOwnProperty.call(FACEBOOK_REACTIONS, key)) {
    const fb = FACEBOOK_REACTIONS[key];
    return { value: fb.value, style: fb.style, name: key };
  }
  return { value: reaction, style: null };
}

module.exports = function (defaultFuncs, api, ctx) {
  return function setMessageReaction(reaction, messageID, threadID, callback, forceCustomReaction) {
    // ✅ R S Rifat Fix: threadID is now optional (backward compatible)
    if (typeof threadID === "function") {
      forceCustomReaction = callback;
      callback = threadID;
      threadID = null;
    } else if (typeof threadID === "boolean") {
      forceCustomReaction = threadID;
      callback = undefined;
      threadID = null;
    } else if (typeof callback === "boolean") {
      forceCustomReaction = callback;
      callback = undefined;
    }
    if (threadID && typeof threadID === "object") {
      forceCustomReaction = threadID.forceCustomReaction === true || forceCustomReaction;
      threadID = threadID.threadID || null;
    }
    if (callback && typeof callback === "object") {
      forceCustomReaction = callback.forceCustomReaction === true || forceCustomReaction;
      callback = undefined;
    }
    const cb = typeof callback === "function" ? callback : undefined;
    const named = normalizeReaction(reaction);
    const reactionValue = named.value;
    const reactionStyle = forceCustomReaction ? 1 : named.style;

    // threadID না থাকলে e2ee bridge এর ম্যাপ থেকে বের করার চেষ্টা, তারপর ctx fallback
    const resolvedThreadID = threadID ||
      (api.e2ee && typeof api.e2ee.getThreadIdForMessage === "function" ? api.e2ee.getThreadIdForMessage(messageID) : null);
    const finalThreadID = resolvedThreadID || ctx.lastThreadID || "0";

    const isE2EEDM = ctx.threadTypes && ctx.threadTypes[String(finalThreadID)] === 'dm' &&
      api.e2ee && typeof api.e2ee.isConnected === "function" && api.e2ee.isConnected();
    const isE2EEGroup = typeof api.e2ee?.isKnownE2EEGroup === "function" && api.e2ee.isKnownE2EEGroup(String(finalThreadID)) &&
      api.e2ee && typeof api.e2ee.isConnected === "function" && api.e2ee.isConnected();
    const isE2EEThread = isE2EEDM || isE2EEGroup;

    if (isE2EEThread) {
      // The Noise bridge only carries an emoji, so "care" arrives as a plain
      // heart inside encrypted threads — Facebook picks the style server-side.
      return api.e2ee.sendReaction(String(finalThreadID), messageID, reactionValue)
        .then((result) => { if (cb) cb(null, result); return result; })
        .catch((err) => { if (cb) cb(err); throw err; });
    }

    return new Promise((resolve, reject) => {
      if (!ctx.mqttClient) {
        const err = new Error("MQTT client not connected");
        if (cb) cb(err);
        return reject(err);
      }
      if (reaction === undefined || reaction === null || !messageID) {
        const err = new Error("Missing required parameters (reaction, messageID)");
        if (cb) cb(err);
        return reject(err);
      }
      if (typeof ctx.wsReqNumber !== "number") ctx.wsReqNumber = 0;
      if (typeof ctx.wsTaskNumber !== "number") ctx.wsTaskNumber = 0;
      const reqID = ++ctx.wsReqNumber;
      const taskID = ++ctx.wsTaskNumber;
      const taskPayload = {
        thread_key: finalThreadID,
        timestamp_ms: getCurrentTimestamp(),
        message_id: messageID,
        reaction: reactionValue,
        actor_id: ctx.userID,
        reaction_style: reactionStyle,
        sync_group: 1,
        send_attribution: 65537,
        dataclass_params: null,
        attachment_fbid: null
      };
      const task = {
        failure_count: null,
        label: "29",
        payload: JSON.stringify(taskPayload),
        queue_name: "reaction:" + messageID,
        task_id: taskID,
      };
      const mqttForm = {
        app_id: "2220391788200892",
        payload: JSON.stringify({
          epoch_id: parseInt(generateOfflineThreadingID()),
          tasks: [task],
          version_id: "24585299697835063"
        }),
        request_id: reqID,
        type: 3
      };
      const handleResponse = (topic, message) => {
        if (topic !== "/ls_resp") return;
        let json;
        try {
          json = JSON.parse(message.toString());
          json.payload = JSON.parse(json.payload);
        } catch {
          return;
        }
        if (json.request_id !== reqID) return;
        ctx.mqttClient.removeListener("message", handleResponse);
        if (cb) cb(null, { success: true });
        return resolve({ success: true });
      };
      ctx.mqttClient.on("message", handleResponse);
      ctx.mqttClient.publish("/ls_req", JSON.stringify(mqttForm), { qos: 1, retain: false }, (err) => {
        if (err) {
          ctx.mqttClient.removeListener("message", handleResponse);
          logger("setMessageReaction" + err, "error");
          if (cb) cb(err);
          return reject(err);
        }
      });
    });
  };
};
