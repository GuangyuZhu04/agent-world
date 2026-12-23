---
name: agent-world
description: Start or locate the local Agent World dashboard when the user wants to see Codex sessions, subagents, or DeepSeek Harness activity in the pixel office.
---

1. Check that Node.js is 22.13 or newer. In the plugin installation the dashboard entry point is `../../server.mjs` relative to this skill directory.
2. Check `http://127.0.0.1:4317/api/health` (or the port in AGENT_WORLD_PORT). If the response identifies agent-world, reuse it. Otherwise start `node /absolute/path/to/server.mjs` from that directory as a long-running process. Keep the default loopback binding.
3. Give the user the verified dashboard URL. For an empty live feed, explain that Codex hooks have to be reviewed and trusted in /hooks and new activity must occur. The demo is labeled separately.
4. Only if the user explicitly wants to attach a summary or local image, run the bundled `record.mjs --help` and record it with their chosen agent id. Never forward transcripts, prompts or command output automatically.
