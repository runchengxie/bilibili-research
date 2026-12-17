# Bigfattyfish

[简体中文](README.zh-CN.md)

A manual Codex skill for finding Bilibili videos, comparing evidence and remembering recommendations locally. It has no scheduler, credentials, playback or social actions.

## Start

Use PowerShell 7 and Node.js 24+. From a stable checkout run `./install.ps1 -DataRoot $env:DATA_ROOT` with an absolute, private data directory outside the repository. The installer copies the skill to the user's .agents/skills directory and refuses to overwrite an existing copy. Open a new Codex session and invoke it explicitly.

- `$bigfattyfish Find three resume tutorials for AI engineering roles. Favor concrete rewrites.`
- `$bigfattyfish I watched BV1234567890. Prefer AI videos in future.`

Replace the example ID with a real recommendation. Codex uses public search results for discovery and analyzes media you supply. Search snippets only support a preview. The ranking CLI is offline. No Ego login, additional model key or Hermes job is needed. Codex still processes material submitted in the conversation.

History and tag preferences use `DATA_ROOT/bigfattyfish/library.sqlite`. Keep the file private. Ranking uses exact tag matches then explicit preference. It excludes prior recommendations unless requested. See [the command contract](skills/bigfattyfish/SKILL.md). Run `node --test fish.test.mjs ego.test.mjs` with synthetic data.

The design draws on [interest tracking](https://github.com/mochi-fish/dsh-fish), [selection](https://github.com/Alterssss/dsh-bili-whale) and [offline operation](https://github.com/minedalang/dsh-dafeiyu-life). No upstream plugin code is bundled.

## Optional signed-in home page on Windows

Use Ego with the intended account. Store only the expected public UID as a string in `CONFIG_ROOT/projects/bigfattyfish/ego.json`, for example `{"uid":"123456"}`. Pass `-ConfigRoot $env:CONFIG_ROOT` at installation. Use Node 24.2+ and Ego's active Windows CLI. For an upgrade preserve the old skill outside the skills directory before installing the new one. Keep local data and configuration in place.

- `$bigfattyfish Check the Ego Bilibili login.`
- `$bigfattyfish Pick two videos from my signed-in homepage.`

Both actions open one home page. Only the second reads up to ten loaded cards after checking the UID. Titles enter Codex context. No playback, session export, history or favorites access. A changed page, challenge or mismatch can stop the request. Manual invocation does not grant platform permission. Check [Bilibili's user agreement](https://www.bilibili.com/blackboard/protocal/licence.html) before use.
