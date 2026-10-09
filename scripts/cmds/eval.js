const util = require("util");

module.exports = {
  config: {
    name: "eval",
    version: "1.0.0",
    author: "rX",
    role: 2, // 2 = Admin / Bot Owner
    shortDescription: "Run JavaScript code",
    longDescription: "Executes raw JavaScript code directly on the server.",
    category: "owner",
    guide: "{p}eval <code>"
  },

  onStart: async function ({ api, event, args, message }) {
    const code = args.join(" ");
    if (!code) {
      return message.reply("> ❌ Please provide code to execute.\nExample:\n{p}eval 1+1");
    }

    try {
      let result = await (async () => eval(code))();
      if (typeof result !== "string") {
        result = util.inspect(result, { depth: 2 });
      }
      if (result.length > 1900) {
        result = result.slice(0, 1900) + "\n...output truncated";
      }
      message.reply(`🧪 EVAL RESULT\n────────────\n${result}`);
    } catch (err) {
      console.error("eval command error:", err);
      message.reply(
        `❌ EVAL ERROR\n────────────\n${
          err.stack ? err.stack : JSON.stringify(err, null, 2)
        }`
      );
    }
  }
};