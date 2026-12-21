module.exports = {
	config: {
		name: "all",
		version: "1.2",
		author: "NTKhang",
		countDown: 5,
		role: 2,
		description: {
			vi: "Tag tất cả thành viên trong nhóm chat của bạn",
			en: "Tag all members in your group chat"
		},
		category: "box chat",
		guide: {
			vi: "   {pn} [nội dung | để trống]",
			en: "   {pn} [content | empty]"
		}
	},

	onStart: async function ({ message, event, args, threadsData, api }) {
		let participantIDs = event.participantIDs;
		if (!Array.isArray(participantIDs) || !participantIDs.length) {
			const threadData = await threadsData.get(event.threadID);
			participantIDs = (threadData?.members || []).map(member => member.userID);
		}
		if (!participantIDs.length) {
			try {
				const threadInfo = await api.getThreadInfo(event.threadID);
				participantIDs = threadInfo?.participantIDs || [];
			}
			catch (e) { }
		}
		if (!participantIDs.length)
			return message.reply("⚠️ Could not get the member list of this group.");

		const lengthAllUser = participantIDs.length;
		const mentions = [];
		let body = args.join(" ") || "@all";
		let bodyLength = body.length;
		let i = 0;
		for (const uid of participantIDs) {
			let fromIndex = 0;
			if (bodyLength < lengthAllUser) {
				body += body[bodyLength - 1];
				bodyLength++;
			}
			if (body.slice(0, i).lastIndexOf(body[i]) != -1)
				fromIndex = i;
			mentions.push({
				tag: body[i],
				id: uid, fromIndex
			});
			i++;
		}
		message.reply({ body, mentions });
	}
};
