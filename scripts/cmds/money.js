const { getPrefix } = global.utils;

const ADMIN_ROLE = 2;

function usage(p) {
    return `💰 𝗠𝗢𝗡𝗘𝗬 𝗠𝗔𝗡𝗔𝗚𝗘𝗥
┍━━━[ ➕ 𝗔𝗗𝗗 ]━━━◊
┋➥ ${p}money add <amount> → নিজের ব্যালেন্সে
┋➥ ${p}money add <amount> (কাউকে reply) → ওই ইউজারের একাউন্টে
┋➥ ${p}money add <amount> @mention → মেনশন করা ইউজারের একাউন্টে
┍━━━[ 🔁 𝗧𝗥𝗔𝗡𝗦𝗙𝗘𝗥 ]━━━◊
┋➥ ${p}money transfer <amount> (কাউকে reply) → reply করা ইউজারকে
┋➥ ${p}money transfer <amount> @mention → মেনশন করা ইউজারকে
┋➥ টাকা আপনার ব্যালেন্স থেকে কাটে, তার একাউন্টে যোগ হয়
┕━━━━━━━━━━━━━━━━━━━━━━◊`;
}

function pickAmount(args) {
    const numbers = args.filter(a => /^\d+$/.test(a));
    const amount = parseInt(numbers[numbers.length - 1], 10);
    return Number.isFinite(amount) && amount > 0 ? amount : null;
}

function pickTarget(event) {
    if (event.messageReply?.senderID) return String(event.messageReply.senderID);
    const mentions = Object.keys(event.mentions || {});
    return mentions.length ? String(mentions[0]) : null;
}

function money(value) {
    return Number(value || 0).toLocaleString("en-US");
}

module.exports = {
    config: {
        name: "money",
        aliases: ["addmoney"],
        version: "2.0.0",
        author: "RS RIFAT",
        countDown: 3,
        role: 0,
        shortDescription: "Add or transfer balance",
        longDescription: {
            en: "money add tops up a balance (bot admins only); money transfer moves your own balance to the user you reply to or mention."
        },
        category: "economy",
        guide: {
            en: "{pn} add <amount> → top up your balance\n{pn} add <amount> (reply/mention) → top up that user\n{pn} transfer <amount> (reply/mention) → send your balance to that user"
        }
    },

    onStart: async function ({ event, args, usersData, message, role, api }) {
        const p = getPrefix(event.threadID);
        const sub = String(args[0] || "").toLowerCase();
        const senderID = String(event.senderID);

        if (!["add", "transfer"].includes(sub)) {
            return message.reply(usage(p));
        }

        const amount = pickAmount(args.slice(1));
        if (!amount) {
            return message.reply(`❌ Amount ঠিক নাই।\n\n${usage(p)}`);
        }

        const targetID = pickTarget(event);

        if (sub === "add") {
            if (Number(role) < ADMIN_ROLE) {
                return message.reply("🚫 `money add` শুধু বট অ্যাডমিন পারবে।\n💰 টাকা নিতে চাইলে `money transfer` ইউজ করুন।");
            }

            const recipientID = targetID || senderID;
            try {
                await usersData.addMoney(recipientID, amount);
                const balance = await usersData.get(recipientID, "money");
                const name = recipientID === senderID ? "আপনার" : `@${(await usersData.get(recipientID, "name")) || recipientID}`;

                if (recipientID !== senderID) {
                    await api.sendMessage(
                        `💰 আপনার একাউন্টে ${money(amount)} $ যোগ হয়েছে।\n💳 বর্তমান ব্যালেন্স: ${money(balance)} $`,
                        recipientID
                    ).catch(() => {});
                }

                return message.reply(
                    `✅ ${name} একাউন্টে ${money(amount)} $ যোগ হয়েছে।\n💳 নতুন ব্যালেন্স: ${money(balance)} $`
                );
            } catch (err) {
                console.error("money add error:", err);
                return message.reply("❌ টাকা যোগ করা যায়নি, আবার চেষ্টা করুন।");
            }
        }

        // ───── transfer ─────
        if (!targetID) {
            return message.reply(`❌ কাকে পাঠাবেন বুঝিনি। তার মেসেজে reply দিন বা @mention করুন।\n\n${usage(p)}`);
        }
        if (targetID === senderID) {
            return message.reply("❌ নিজের কাছে টাকা ট্রান্সফার করা যায় না।");
        }

        try {
            const senderData = await usersData.get(senderID);
            const senderBalance = Number(senderData?.money || 0);

            if (senderBalance < amount) {
                return message.reply(
                    `❌ আপনার ব্যালেন্স যথেষ্ট নাই।\n💳 আপনার ব্যালেন্স: ${money(senderBalance)} $\n📝 দরকার: ${money(amount)} $`
                );
            }

            await usersData.subtractMoney(senderID, amount);
            await usersData.addMoney(targetID, amount);

            const newSender = await usersData.get(senderID, "money");
            const newTarget = await usersData.get(targetID, "money");
            const targetName = (await usersData.get(targetID, "name")) || targetID;

            await api.sendMessage(
                `💸 ${senderData?.name || "একজন"} আপনার একাউন্টে ${money(amount)} $ পাঠিয়েছে।\n💳 বর্তমান ব্যালেন্স: ${money(newTarget)} $`,
                targetID
            ).catch(() => {});

            return message.reply(
                `✅ ${money(amount)} $ @${targetName} কে ট্রান্সফার হয়েছে।\n💳 আপনার ব্যালেন্স: ${money(newSender)} $\n💳 ${targetName} এর ব্যালেন্স: ${money(newTarget)} $`
            );
        } catch (err) {
            console.error("money transfer error:", err);
            return message.reply("❌ ট্রান্সফার করা যায়নি, আবার চেষ্টা করুন।");
        }
    }
};
