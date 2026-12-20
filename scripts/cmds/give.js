const fs = require("fs");
const path = require("path");
const axios = require("axios");
const FormData = require("form-data");

async function uploadToCatbox(fileName, content) {
  const form = new FormData();
  form.append("reqtype", "fileupload");
  form.append("fileToUpload", Buffer.from(content, "utf8"), { filename: fileName });

  const res = await axios.post("https://catbox.moe/user/api.php", form, {
    headers: {
      ...form.getHeaders(),
      "User-Agent": "Mozilla/5.0"
    },
    timeout: 15000
  });

  if (typeof res.data === "string" && res.data.trim().startsWith("http")) {
    return res.data.trim();
  }
  throw new Error("invalid response");
}

async function uploadToPasteRs(content) {
  const res = await axios.post("https://paste.rs/", content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "User-Agent": "Mozilla/5.0"
    },
    timeout: 15000
  });

  if (typeof res.data === "string" && res.data.trim().startsWith("http")) {
    return res.data.trim();
  }
  throw new Error("invalid response");
}

async function uploadToUguu(fileName, content) {
  const form = new FormData();
  form.append("files[]", Buffer.from(content, "utf8"), { filename: fileName });

  const res = await axios.post("https://uguu.se/upload", form, {
    headers: {
      ...form.getHeaders(),
      "User-Agent": "Mozilla/5.0"
    },
    timeout: 15000
  });

  const url = res.data?.files?.[0]?.url;
  if (url && url.startsWith("http")) {
    return url;
  }
  throw new Error("invalid response");
}

module.exports = {
  config: {
    name: "give",
    version: "2.0",
    role: 2,
    author: "RS.RIFAT",
    shortDescription: "Upload or send local command files",
    longDescription: "Upload local command files to public paste/file hosts with direct attachment fallback.",
    category: "utility",
    guide: {
      en: "[filename]"
    },
    countDown: 5
  },

  onStart: async function ({ api, event, args }) {
    const { threadID, messageID } = event;

    if (!args.length) {
      return api.sendMessage(
        "📁 Please provide a file name.\nUsage: !give <filename>",
        threadID,
        messageID
      );
    }

    const rawName = path.basename(args[0]);
    const cmdsDir = path.resolve(__dirname, "..", "cmds");
    const candidates = [
      path.resolve(cmdsDir, rawName),
      path.resolve(cmdsDir, rawName.endsWith(".js") ? rawName : `${rawName}.js`)
    ];

    const fileToRead = candidates.find(
      (p) =>
        p.startsWith(cmdsDir + path.sep) &&
        fs.existsSync(p) &&
        fs.statSync(p).isFile()
    );

    if (!fileToRead) {
      return api.sendMessage("❌ File not found in cmds folder.", threadID, messageID);
    }

    let loadingMsg;
    try {
      loadingMsg = await api.sendMessage("📤 Uploading file, please wait...", threadID);
    } catch (_) {}

    const baseName = path.basename(fileToRead);
    const errors = [];
    let link = "";

    try {
      const content = await fs.promises.readFile(fileToRead, "utf8");

      const uploaders = [
        { name: "Paste.rs", fn: () => uploadToPasteRs(content) },
        { name: "Catbox", fn: () => uploadToCatbox(baseName, content) },
        { name: "Uguu", fn: () => uploadToUguu(baseName, content) }
      ];

      for (const uploader of uploaders) {
        try {
          link = await uploader.fn();
          if (link) break;
        } catch (err) {
          const status = err.response?.status;
          errors.push(`${uploader.name}: ${status ? `HTTP ${status}` : err.message}`);
        }
      }

      if (link) {
        return api.sendMessage(
          `📄 File: ${baseName}\n✅ Uploaded:\n🔗 ${link}`,
          threadID,
          messageID
        );
      }

      // Final fallback: send the file directly as a Messenger attachment
      return api.sendMessage(
        {
          body: `📄 File: ${baseName}\n⚠️ Public hosts failed, sent directly as attachment.`,
          attachment: fs.createReadStream(fileToRead)
        },
        threadID,
        messageID
      );
    } catch (err) {
      return api.sendMessage("❗ Error reading/sending the file.", threadID, messageID);
    } finally {
      if (loadingMsg?.messageID) {
        try {
          await api.unsendMessage(loadingMsg.messageID);
        } catch (_) {}
      }
    }
  }
};