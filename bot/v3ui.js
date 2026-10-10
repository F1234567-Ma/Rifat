// GoatBot v3 — shared message frame helpers (R S Rifat)
function bold(s) {
	let o = "";
	for (const ch of String(s)) {
		if (ch >= "A" && ch <= "Z") o += String.fromCodePoint(0x1D5D4 + ch.charCodeAt(0) - 65);
		else if (ch >= "a" && ch <= "z") o += String.fromCodePoint(0x1D5EE + ch.charCodeAt(0) - 97);
		else if (ch >= "0" && ch <= "9") o += String.fromCodePoint(0x1D7EC + ch.charCodeAt(0) - 48);
		else o += ch;
	}
	return o;
}
function box(icon, title, lines, foot) {
	const L = [`╭─❮ ${icon} ${bold(title)} ❯`, "│", ...lines.map(x => `│ ${x}`), "│"];
	L.push(foot ? `╰─➤ ${foot}` : "╰───────────");
	return L.join("\n");
}
function dur(sec) {
	sec = Math.max(0, Math.floor(sec));
	const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
	return (d ? d + "d " : "") + (d || h ? h + "h " : "") + (d || h || m ? m + "m " : "") + s + "s";
}
module.exports = { bold, box, dur };
