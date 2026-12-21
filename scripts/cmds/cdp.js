const axios = require("axios");
const fs = require("fs");
const path = require("path");

module.exports = {
        config: {
                name: "cdp",
                version: "1.7",
                author: "MahMUD",
                countDown: 5,
                role: 0,
                description: {
                        bn: "র‍্যান্ডম কাপল ডিপি এবং ছবি পান",
                        en: "Get random couple profile pictures",
                        vi: "Lấy ảnh đại diện đôi ngẫu nhiên"
                },
                category: "love",
                guide: {
                        bn: '   {pn}: র‍্যান্ডম কাপল ডিপি পান'
                                + '\n   {pn} list: মোট কতগুলো ডিপি আছে দেখুন',
                        en: '   {pn}: Get a random couple DP'
                                + '\n   {pn} list: Check total available DPs',
                        vi: '   {pn}: Nhận ảnh đại diện đôi ngẫu nhiên'
                                + '\n   {pn} list: Kiểm tra tổng số ảnh có sẵn'
                }
        },

        langs: {
                bn: {
                        total: "🎀 মোট কাপল ডিপি সংখ্যা: %1",
                        noData: "× কোনো ডিপি খুঁজে পাওয়া যায়নি!",
                        success: "🎀 | এই নাও তোমাদের ডিপি বেবি <😘",
                        error: "× সমস্যা হয়েছে: %1। প্রয়োজনে Contact MahMUD।"
                },
                en: {
                        total: "🎀 Total Couple DPs: %1",
                        noData: "× No Couple DP found.",
                        success: "🎀 | 𝐇𝐞𝐫𝐞'𝐬 𝐲𝐨𝐮𝐫 𝐜𝐝𝐩 𝐛𝐚𝐛𝐲",
                        error: "× API error: %1. Contact MahMUD for help."
                },
                vi: {
                        total: "🎀 Tổng số ảnh đôi: %1",
                        noData: "× Không tìm thấy ảnh đôi nào.",
                        success: "🎀 | Ảnh đôi của các cưng đây <😘",
                        error: "× Lỗi: %1. Liên hệ MahMUD để hỗ trợ."
                }
        },

        onStart: async function ({ api, event, args, message, usersData, getLang }) {
                const authorName = String.fromCharCode(77, 97, 104, 77, 85, 68);
                if (this.config.author !== authorName) {
                        return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
                }

                try {
                        if (args[0] === "list") {
                                return message.reply(getLang("total", "∞ (generated on demand)"));
                        }

                        const { buildCoupleDp, saveTempBuffer } = require("./assets/funImage");

                        let boyUid = event.senderID;
                        let girlUid = null;

                        if (event.type === "message_reply" && event.messageReply) girlUid = event.messageReply.senderID;
                        else if (event.mentions && Object.keys(event.mentions).length) girlUid = Object.keys(event.mentions)[0];

                        if (!girlUid && args[0]) girlUid = args[0];
                        if (!girlUid) girlUid = event.senderID;

                        const nameOf = async (uid) => (await Promise.resolve(usersData?.getName?.(uid)).catch(() => null)) || "User";

                        const [boyName, girlName] = await Promise.all([nameOf(boyUid), nameOf(girlUid)]);

                        const boy = await buildCoupleDp({ uid: boyUid, name: boyName, side: "boy" });
                        const girl = await buildCoupleDp({ uid: girlUid, name: girlName, side: "girl" });

                        const files = [saveTempBuffer(boy, "cdp_boy"), saveTempBuffer(girl, "cdp_girl")];

                        return message.reply({
                                body: getLang("success"),
                                attachment: files.map(f => fs.createReadStream(f))
                        }, () => {
                                for (const f of files) if (fs.existsSync(f)) fs.unlinkSync(f);
                        });

                } catch (err) {
                        console.error("CDP Error:", err);
                        return message.reply(getLang("error", err.message));
                }
        }
};
