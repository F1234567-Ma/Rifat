module.exports = {
        config: {
                name: "effect",
                alias: ["effectmsg", "msgeffect"],
                version: "1.0",
                author: "RS RIFAT",
                countDown: 3,
                role: 0,
                shortDescription: "Send a message with an animated Messenger effect",
                longDescription: "Send your text with an animated message effect (hearts, gift, fire, confetti, sparkles, laugh, cry, angry, wow, kiss). Also lets you check whether an effect name is supported.",
                category: "utilities",
                guide: {
                        en: "{pn} <effect> <message> - send text with effect"
                                + "\n{pn} list - show all supported effects"
                                + "\n{pn} check <effect> - check if an effect name is supported"
                                + "\n{pn} <effect> <message> - you can also reply to a message with {pn} to apply the effect"
                }
        },

        langs: {
                en: {
                        missingEffect: "⚠️ Please provide an effect name and a message.\nExample: {pn} fire Hello world",
                        missingMessage: "⚠️ Please provide the message text.",
                        checkOk: "✅ Effect \"%1\" is supported (effect id: %2).",
                        checkFail: "❌ Effect \"%1\" is NOT supported. Use {pn} list to see all supported effects.",
                        list: "🎬 Supported message effects:\n%1\n\nUsage: {pn} <effect> <message>",
                        sending: "🎬 Sending your message with the \"%1\" effect..."
                }
        },

        onStart: async function ({ args, message, getLang, event }) {
                const effects = global.utils.EFFECTS || {};
                const first = (args[0] || "").toLowerCase();

                if (first === "list" || first === "all") {
                        const lines = Object.keys(effects)
                                .map(name => `• ${name} (id: ${effects[name]})`)
                                .join("\n");
                        return message.reply(getLang("list", lines));
                }

                if (first === "check" || first === "test") {
                        const name = (args[1] || "").toLowerCase();
                        if (!name)
                                return message.reply(getLang("missingEffect", global.utils.getPrefix(event.threadID)));
                        if (effects[name] !== undefined)
                                return message.reply(getLang("checkOk", name, effects[name]));
                        return message.reply(getLang("checkFail", name, global.utils.getPrefix(event.threadID)));
                }

                if (args.length < 2)
                        return message.reply(getLang("missingEffect", global.utils.getPrefix(event.threadID)));

                const effectName = first;
                let body = args.slice(1).join(" ");

                if (!body)
                        return message.reply(getLang("missingMessage"));

                const effectId = global.utils.resolveEffect(effectName);
                if (!effectId)
                        return message.reply(getLang("checkFail", effectName, global.utils.getPrefix(event.threadID)));

                return message.reply({
                        body,
                        effect: effectName
                });
        }
};
