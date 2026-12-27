const axios = require("axios");
const fs = require("fs-extra");
const os = require("os");
const path = require("path");

const IMAGE_URLS = [
  "https://i.ibb.co/XxKN8Mvz/269fec4b4be1.jpg"
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const INTRO_TEXT = `
╭─── ✨ 𝐈𝐍𝐓𝐑𝐎 ✨ ───╮

🖤 𝐍𝐚𝐦𝐞 : 𝐀𝐫𝐢𝐲𝐚𝐧 𝐀𝐡𝐦𝐞𝐝
📍 𝐅𝐫𝐨𝐦 : 𝐃𝐡𝐚𝐤𝐚, 𝐊𝐞𝐫𝐚𝐧𝐢𝐠𝐚𝐧𝐣
🎂 𝐀𝐠𝐞 : 𝟐𝟏
💋 𝐑𝐥𝐬 : 𝐇𝐢𝐝𝐝𝐞𝐧
🌙 𝐕𝐢𝐛𝐞 : 𝐃𝐚𝐫𝐤 𝐀𝐧𝐠𝐞𝐥

╰─── 🦋 𝐃𝐀𝐑𝐊 𝐀𝐍𝐆𝐄𝐋𝐒 🦋 ───╯
`;

function isRetryable(err) {
  const status = err && err.response && err.response.status;
  if (status) return status === 429 || (status >= 500 && status < 600);
  return ["ECONNRESET", "ETIMEDOUT", "ECONNABORTED", "EAI_AGAIN"].includes(err && err.code);
}

function getExtension(url, contentType = "") {
  const cleanUrl = url.split("?")[0].toLowerCase();
  if (cleanUrl.endsWith(".png") || contentType.includes("png")) return "png";
  if (cleanUrl.endsWith(".gif") || contentType.includes("gif")) return "gif";
  if (cleanUrl.endsWith(".webp") || contentType.includes("webp")) return "webp";
  return "jpg";
}

async function downloadToTemp(url, attempt = 1) {
  try {
    const res = await axios.get(url, {
      responseType: "arraybuffer",
      timeout: 20000,
      maxRedirects: 5,
      maxContentLength: 25 * 1024 * 1024,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "image/*,*/*;q=0.8",
        Referer: "https://i.ibb.co/"
      },
      validateStatus: status => status >= 200 && status < 300
    });

    const contentType = (res.headers && res.headers["content-type"]) || "";
    if (!contentType.startsWith("image/")) {
      throw new Error(`Invalid content-type: ${contentType || "unknown"}`);
    }

    const ext = getExtension(url, contentType);
    const filePath = path.join(os.tmpdir(), `goatbot_intro_${Date.now()}.${ext}`);
    await fs.writeFile(filePath, Buffer.from(res.data));
    return filePath;
  } catch (err) {
    if (attempt < 3 && isRetryable(err)) {
      await sleep(1000 * attempt);
      return downloadToTemp(url, attempt + 1);
    }
    throw err;
  }
}

module.exports = {
  config: {
    name: "intro",
    version: "1.0.4",
    author: "RS RIFAT",
    countDown: 5,
    role: 0,
    description: "Aesthetic Intro",
    category: "fun",
    guide: "{pn}"
  },

  onStart: async function ({ api, event }) {
    let tempFile = null;

    for (const url of IMAGE_URLS) {
      try {
        tempFile = await downloadToTemp(url);
        await api.sendMessage({
          body: INTRO_TEXT,
          attachment: fs.createReadStream(tempFile)
        }, event.threadID, event.messageID);
        break;
      } catch (err) {
        const status = err && err.response && err.response.status;
        console.log(`[intro] failed (${status || err.code || err.message}) -> ${url}`);
        if (tempFile) {
          await fs.remove(tempFile).catch(() => {});
          tempFile = null;
        }
      }
    }

    if (tempFile) {
      setTimeout(() => {
        fs.remove(tempFile).catch(() => {});
      }, 15000);
      return;
    }

    return api.sendMessage(INTRO_TEXT, event.threadID, event.messageID);
  }
};