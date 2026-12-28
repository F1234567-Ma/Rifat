/**
 * @author R S Rifat
 * ! The source code is maintained by R S Rifat
 * ! Project: GoatBot v3
 */


const { spawn } = require("child_process");
const log = require("./logger/log.js");

// The supervisor restarts RSRifat.js when it asks for a clean restart (exit 2)
// or when it fell over. The delay backs off so a broken cookie or a locked
// account cannot spin the CPU for hours, and a healthy run resets it.
const MIN_DELAY = 3000;
const MAX_DELAY = 60000;
let delay = MIN_DELAY;
let running = false;

function startProject() {
    if (running)
        return;
    running = true;

    // Use the current Node binary and no shell: passing args with shell:true
    // triggers Node's DEP0190 deprecation warning and is needlessly unsafe.
    const child = spawn(process.execPath, ["RSRifat.js"], {
        cwd: __dirname,
        stdio: "inherit",
        shell: false
    });

    const startedAt = Date.now();
    child.on("close", (code) => {
        running = false;
        // exit 0 is an intentional stop (bad config, manual shutdown); anything
        // else means the bot fell over — retry, because most causes (checkpoint,
        // expired cookie, temporary block) clear up on their own.
        if (code == 0)
            return;
        if (code != 2)
            log.warn("SUPERVISOR", `Bot exited with code ${code} — retrying. If this repeats, check account.txt / logs/error.log`);
        if (Date.now() - startedAt > 5 * 60 * 1000)
            delay = MIN_DELAY;
        log.info("SUPERVISOR", `Restarting the bot in ${Math.round(delay / 1000)}s...`);
        const wait = delay;
        delay = Math.min(MAX_DELAY, delay * 2);
        setTimeout(startProject, wait);
    });

    child.on("error", (err) => {
        running = false;
        log.err("SUPERVISOR", "Cannot start RSRifat.js", err);
    });
}

startProject();

const express = require("express");
const app = express();

app.get("/", (req, res) => {
    res.send("Bot is running!");
});

const keepAlive = app.listen(3000, () => {
    console.log("Uptime server running on port 3000");
});

// Without this handler a taken port throws an uncaught exception and the whole
// process (bot included) dies on every deploy overlap.
keepAlive.on("error", (err) => {
    console.log(`Uptime server disabled: ${err.message}`);
});
