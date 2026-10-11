/**
 * @author R S Rifat
 * ! The source code is maintained by R S Rifat
 * ! Project: GoatBot v3
 */


const { spawn } = require("child_process");
const log = require("./logger/log.js");

function startProject() {
	// Use the current Node binary and no shell: passing args with shell:true
	// triggers Node's DEP0190 deprecation warning and is needlessly unsafe.
	const child = spawn(process.execPath, ["RSRifat.js"], {
		cwd: __dirname,
		stdio: "inherit",
		shell: false
	});

	child.on("close", (code) => {
		if (code == 2) {
			log.info("Restarting Project...");
			startProject();
		}
	});
}

startProject();
const express = require('express');
const app = express();

app.get('/', (req, res) => {
  res.send('Bot is running!');
});

app.listen(3000, () => {
  console.log('Uptime server running on port 3000');
});
