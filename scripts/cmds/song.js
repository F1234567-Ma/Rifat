const axios = require("axios");
const fs = require('fs-extra');
const path = require('path');

module.exports = {
    config: {
        name: "song",
        version: "2.0.0",
        author: "RS RIFAT",
        countDown: 5,
        role: 0,
        description: {
            bn: "ইউটিউব থেকে গান ডাউনলোড করুন",
            en: "Download songs/audio from YouTube",
            vi: "Tải nhạc từ YouTube"
        },
        category: "music",
        guide: {
            bn: '    {pn} [গানের নাম বা লিঙ্ক]\n    উদাহরণ: {pn} stay justin bieber',
            en: '    {pn} [song name or link]\n    Example: {pn} stay justin bieber',
            vi: '    {pn} [tên bài hát hoặc link]\n    Ví dụ: {pn} see you again'
        }
    },

    langs: {
        bn: {
            error: "❌ | সমস্যা হয়েছে: %1",
            noResult: "⭕ | দুঃখিত, \"%1\" এর জন্য কোনো গান পাওয়া যায়নি।",
            success: "✅ | ডাউনলোড সম্পন্ন: %1"
        },
        en: {
            error: "❌ | An error occurred: %1",
            noResult: "⭕ | No search results match: %1",
            success: "✅ | Successfully Downloaded: %1"
        }
    },

    onStart: async function ({ api, args, event, commandName, getLang }) {
        const authorName = String.fromCharCode(82, 83, 32, 82, 73, 70, 65, 84); // RS RIFAT
        if (this.config.author !== authorName) {
            return api.sendMessage("You are not authorized to change the author name.", event.threadID, event.messageID);
        }

        const { threadID, messageID, senderID } = event;
        const input = args.join(" ").trim();

        if (!input) return api.sendMessage("• Please provide a song name or YouTube link.", threadID, messageID);

        try {
            const yt = require("./assets/yt");
            const linkId = yt.videoIdOf(input);

            // Direct Link Download
            if (linkId) {
                api.setMessageReaction("⌛", messageID, () => {}, true);
                return handleDownload(api, threadID, messageID, linkId, getLang);
            }

            // Search Songs
            api.setMessageReaction("⏳", messageID, () => {}, true);
            const results = await yt.search(input, 6);

            if (results.length === 0) {
                api.setMessageReaction("❌", messageID, () => {}, true);
                return api.sendMessage(getLang("noResult", input), threadID, messageID);
            }

            let msg = "🎶 ──「 CHOOSE YOUR SONG 」── 🎶\n\n";
            const cacheDir = path.join(__dirname, 'cache');
            if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

            const thumbPaths = [];
            
            // Download all 6 thumbnails fast in parallel
            const downloadPromises = results.map(async (item, i) => {
                msg += `📌 ${i + 1}. ${item.title}\n⏳ Duration: ${item.time || 'N/A'}\n\n`;
                
                if (item.thumbnail) {
                    const thumbPath = path.join(cacheDir, `thumb_${senderID}_${Date.now()}_${i}.jpg`);
                    try {
                        const thumbRes = await axios.get(item.thumbnail, { responseType: 'arraybuffer' });
                        fs.writeFileSync(thumbPath, Buffer.from(thumbRes.data));
                        return thumbPath;
                    } catch (err) {
                        return null;
                    }
                }
                return null;
            });

            const downloadedThumbs = await Promise.all(downloadPromises);
            
            // Filter valid image paths and create read streams
            const validPaths = downloadedThumbs.filter(p => p !== null && fs.existsSync(p));
            const attachments = validPaths.map(p => fs.createReadStream(p));

            msg += "💬 Reply with the song number (1-6) to download!";

            return api.sendMessage({
                body: msg,
                attachment: attachments
            }, threadID, (err, info) => {
                // Delete image cache safely after message is sent
                validPaths.forEach(p => {
                    if (fs.existsSync(p)) fs.unlinkSync(p);
                });

                if (err) return api.sendMessage(getLang("error", err.message), threadID, messageID);

                api.setMessageReaction("✅", messageID, () => {}, true);

                global.GoatBot.onReply.set(info.messageID, {
                    commandName,
                    author: senderID,
                    results,
                    messageID: info.messageID
                });
            }, messageID);

        } catch (e) {
            api.setMessageReaction("❌", messageID, () => {}, true);
            return api.sendMessage(getLang("error", e.message || "Something went wrong!"), threadID, messageID);
        }
    },

    onReply: async function ({ event, api, Reply, getLang }) {
        const { results, author, messageID: replyMsgID } = Reply;
        
        if (event.senderID !== author) return;

        const choice = parseInt(event.body.trim());
        if (isNaN(choice) || choice <= 0 || choice > results.length) {
            return api.sendMessage("⚠️️ Invalid selection! Please reply with a valid number.", event.threadID, event.messageID);
        }

        const selectedVideo = results[choice - 1];
        const videoID = selectedVideo.id;

        if (replyMsgID) api.unsendMessage(replyMsgID);
        
        api.setMessageReaction("📥", event.messageID, () => {}, true);
        await handleDownload(api, event.threadID, event.messageID, videoID, getLang);
    }
};

async function handleDownload(api, threadID, messageID, videoID, getLang) {
    const cacheDir = path.join(__dirname, 'cache');
    if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });
    const filePath = path.join(cacheDir, `song_${Date.now()}.mp3`);

    try {
        const yt = require("./assets/yt");
        const { title } = await yt.download(videoID, "audio", filePath);

        api.sendMessage({
            body: getLang("success", title || "Music Track"),
            attachment: fs.createReadStream(filePath)
        }, threadID, () => {
            api.setMessageReaction("✅", messageID, () => {}, true);
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        }, messageID);

    } catch (e) {
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        api.setMessageReaction("❌", messageID, () => {}, true);
        api.sendMessage(getLang("error", e.message || "Download failed!"), threadID, messageID);
    }
}