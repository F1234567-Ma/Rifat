module.exports = {
        config: {
                name: "nameChangeEffect",
                version: "1.0",
                author: "RS RIFAT",
                category: "events"
        },

        onStart: async ({ event, message, api, usersData }) => {
                const type = event.logMessageType;
                if (type !== "log:thread-name" && type !== "log:user-nickname") return;
                const { threadID } = event;

                if (type === "log:thread-name") {
                        const newName = event.logMessageData.name;
                        const authorName = await usersData.getName(event.author).catch(() => null);
                        return message.send({
                                body: `📝 𝗚𝗿𝗼𝘂𝗽 𝗻𝗮𝗺𝗲 𝗰𝗵𝗮𝗻𝗴𝗲𝗱\n━━━━━━━━━━━━━━━\nNew name: ${newName}\n${authorName ? `By: ${authorName}` : ""}`,
                                effect: "sparkles"
                        });
                }

                const { participant_id, nickname } = event.logMessageData;
                const targetName = await usersData.getName(participant_id).catch(() => "Someone");
                return message.send({
                        body: `✏️ 𝗡𝗶𝗰𝗸𝗻𝗮𝗺𝗲 𝗰𝗵𝗮𝗻𝗴𝗲𝗱\n━━━━━━━━━━━━━━━\n${targetName} → ${nickname || "removed"}`,
                        effect: "hearts"
                });
        }
};
