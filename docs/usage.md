# Using Bilibili Research

[简体中文](usage.zh-CN.md)

Use Node.js 24.2+ on Windows, macOS or Linux. Choose absolute private paths outside Git. The commands work in PowerShell 7 and POSIX shells. The example paths stand for DATA_ROOT and CONFIG_ROOT. If you already use shared settings, substitute their existing root.

```sh
git clone https://github.com/runchengxie/bilibili-research.git
cd bilibili-research
node src/install.ts --data-root "$HOME/data" --config-root "$HOME/.config/bili"
```

The installer copies the skill to `~/.agents/skills/bilibili-research` and records paths only in the installed copy. Override with `--skills-root`. Move an existing installation out of the skills directory before upgrading. Keep the library and configuration in place. Restart Codex. Only explicit requests invoke the skill.

## Commands

Install FFmpeg on PATH for audio, video and ASS/SSA. Standalone SRT, VTT and Bilibili JSON/BCC use only Node. Use UTF-8. Run these from the checkout. The last two require your own files.

```sh
node src/skills/bilibili-research/scripts/media.ts BV1GJ411x7h7 --metadata-only
node src/skills/bilibili-research/scripts/media.ts examples/experiment.srt --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts talk.mp4 --offline --subtitle talk.vtt --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts talk.mp4 --language zh --no-frames --data-root "$HOME/data" --config-root "$HOME/.config/bili"
```

- Pass a canonical HTTPS video link or BV ID, optionally with `?p=2`. Use `--metadata-only` for previews. Otherwise supply a data root. A link can also take `--subtitle FILE` or `--media FILE`. Check that the attachment matches the video. The tool prefers supplied captions, then directly exposed subtitles. If captions are missing it can use a directly exposed audio stream (100 MB cap). It does not call private player endpoints or follow redirects. If the page is unavailable, try a local file alone.
- Local formats include MP4, MOV, MKV, WebM, MP3, M4A, WAV, OGG and FLAC. Use `--frames-only` for silent video, `--no-frames` for audio only, or `--no-ocr` to keep screenshots local. Sampling defaults to `--interval 20 --limit 60` (seconds, up to 120 positions). It skips near duplicates and may miss brief changes. Inspect PNGs before quoting figures.
- For default cloud processing use `OPENAI_API_KEY` or a private `CONFIG_ROOT/shared/openai.json` containing `{"api_key": ""}` with the key filled in. Restrict access to your account. An environment key takes precedence. Only use material you may share. Use `--offline` for local files only, pairing video with captions or `--frames-only`. By default gpt-transcribe receives audio in roughly 30-second chunks when subtitles are absent. Timestamps mark chunks and words may be split. Optional `--glossary` supplies context. Unless disabled, gpt-5.4-mini receives sampled frames even when subtitles exist. Each request may cost money. Codex separately processes material you bring into chat.
- Each review writes timeline.txt, evidence.json and any frames under `DATA_ROOT/bilibili-research/evidence`. Remove private outputs when no longer needed. History stays in library.sqlite. Existing installations reuse the old bigfattyfish directory when the new directory does not exist, independently for data and Ego settings. Avoid creating both.

## Optional homepage and development

For the Windows Ego helper, install Ego and bind the intended public UID in `CONFIG_ROOT/projects/bilibili-research/ego.json` as `{"uid":"123456"}`. Ask the skill to check the account or shortlist up to ten visible homepage cards. Titles enter chat. Stop on a mismatch or challenge. No history export or social actions. Review [Bilibili's terms](https://www.bilibili.com/blackboard/protocal/licence.html).

See the [JSON command contract](../src/skills/bilibili-research/SKILL.md) for local ranking and feedback. Run `npm ci --ignore-scripts`, `npm run check`, `npm test` and `npm run demo`. Tests use synthetic media and mocked network responses.

## Documentation site

Run `npm run docs:dev` from the repository root for the Astro preview. Use `npm run docs:build` to generate `site/dist`. Pages and translations live in `site/src`, with build settings in `config`. GitHub Actions publishes the [documentation site](https://runchengxie.github.io/bilibili-research/) on updates to main.
