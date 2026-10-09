# Changelog

## 3.2.0 — R S Rifat — "groups stop after a few hours" fix
Root cause: the bundled FCA (1.1.7) had removed the periodic listener refresh and only checked the socket's `connected` flag. When Facebook silently stopped feeding the regular MQTT listener (stale sync queue / superseded session) the bot stayed "connected" but group events never arrived, while the separate E2EE channel kept working. Goat-Bot-Pro's FCA (1.0.5) refreshed hourly, which is why it ran for days.
- FCA: listener refreshed every 60 min (`optionsFca.mqttCycleMinutes`, 0 = off)
- FCA: connected-but-silent listener (no packets for 45 min, `optionsFca.mqttIdleMinutes`) is refreshed
- FCA: `/t_ms` sync-queue errors (ERROR_QUEUE_*) now reset the queue and reconnect instead of being treated as "ready"
- FCA: a refresh that hangs can no longer block recovery (2 min stuck guard)
- Bot: `bot/health.js` — if E2EE is active but no regular events for 60 min, refresh the group listener (30 min cooldown)
- `status` now shows group-listener state, last packet age, auto-refresh count

## 3.1.0 — R S Rifat
- New admin commands: `status` (live health, counters, top commands), `diag` (self-check of session, config, DB, backups, disk, memory), `dbbackup now|list`
- Automatic SQLite backups every 6h (configurable: `config.json > autoBackup`), keeps the newest 5 in `backups/`
- Persistent error log: `logs/error.log` (unhandled rejections/exceptions, rotated at 2 MB)
- Runtime counters (events, commands, errors) shared through `global.GoatBot.stats`

## 3.0.0 — R S Rifat
- Merged GoatBot-Pro base with selected features from Goat_updated_v3
- Bundled FCA (`fca/`, based on rs-rifat-fca, MIT) with MQTT, message effects, E2EE, stable client identity
- Removed remote-eval updater and all embedded credentials
- Restyled `languages/en.lang`: new framed message design for errors, permissions, cooldowns, bans, verification; cleaner console logs
- Suggestion list in "unknown command" reply now aligned with the new frame
