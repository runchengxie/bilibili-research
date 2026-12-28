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

- Pass a canonical HTTPS video link or BV ID, optionally with `?p=2`. Use `--metadata-only` for a live public preview. Otherwise supply a data root. Normal lookups try the local subtitle cache before public captions. With `--captions-only`, missing captions return `no_accessible_transcript` so you can supply authorized subtitles manually. Without it, directly exposed audio (up to 100 MB) may be sent for paid transcription. The tool does not call private player endpoints or follow redirects.
- Local formats include MP4, MOV, MKV, WebM, MP3, M4A, WAV, OGG and FLAC. Use `--frames-only` for silent video, `--no-frames` for audio only, or `--no-ocr` to keep screenshots local. Sampling defaults to `--interval 20 --limit 60` (seconds, up to 120 positions). It skips near duplicates and may miss brief changes. Inspect PNGs before quoting figures.
- For default cloud processing use `OPENAI_API_KEY` or a private `CONFIG_ROOT/shared/openai.json` containing `{"api_key": ""}` with the key filled in. Restrict access to your account. An environment key takes precedence. Only use material you may share. Use `--offline` for local files or cached captions only, pairing video with captions or `--frames-only`. By default gpt-transcribe receives audio in roughly 30-second chunks when subtitles are absent. Timestamps mark chunks and words may be split. Optional `--glossary` supplies context. Unless disabled, gpt-5.4-mini receives sampled frames even when subtitles exist. Each request may cost money. Codex separately processes material you bring into chat.
- Each review writes timeline.txt, evidence.json and any frames under `DATA_ROOT/bilibili-research/evidence`. Remove private outputs when no longer needed. History stays in library.sqlite. Existing installations reuse the old bigfattyfish directory when the new directory does not exist, independently for data and Ego settings. Avoid creating both.

### Optional Chinese AI captions in BrowserOS Neo

With explicit permission for one video, use this after a public caption miss. Opening the page may affect viewing history. No extension or cookie export is needed.

```sh
node src/skills/bilibili-research/scripts/player.js BV1234567890
```

Run the printed script in BrowserOS Neo. It pauses site autoplay in a dedicated tab, selects the visible `ai-zh` track and listens for the player’s subtitle response for up to eight seconds. It closes the tab after the attempt. Start with subtitles off. Stop on a login prompt, challenge, missing track or unsupported player. Save the returned JSON privately outside Git, then import it offline.

```sh
node src/skills/bilibili-research/scripts/media.ts BV1234567890 --offline --player-json "$HOME/data/capture.json" --data-root "$HOME/data"
```

Use the same video and part in both commands. The importer checks the identifiers, refuses an existing zh cache entry and records origin `player`. AI captions may omit speech or misread figures. Burned-in text is unsupported.

### Reuse captions by video

Check the video, part and language before importing a file. Substitute your own ID and file for this offline import, offline lookup and normal lookup.

```sh
node src/skills/bilibili-research/scripts/media.ts "BV1234567890?p=2" --offline --subtitle talk.srt --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts "BV1234567890?p=2" --offline --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts "BV1234567890?p=2" --captions-only --data-root "$HOME/data"
```

Captions persist under `DATA_ROOT/bilibili-research/subtitles` by BV ID, part and requested language (`--language` defaults to `zh`). The `subtitle_cache` result reports hits, origin and save time. Entries do not expire. Offline misses return `subtitle_cache_miss`. Corrupt entries return `invalid_subtitle_cache`. Import again or use `--refresh` to check public captions online. Only successfully parsed subtitles replace an entry. Pairing a link with `--subtitle` updates the cache. Add `--offline` to skip the page lookup. Standalone files, requests with `--media`, speech transcriptions and frames bypass this cache. If only other languages have accessible captions, the tool returns metadata. Choose a different `--language` from `listed_languages` and try again.

## Optional homepage and development

For the Windows Ego helper, install Ego and bind the intended public UID in `CONFIG_ROOT/projects/bilibili-research/ego.json` as `{"uid":"123456"}`. Ask the skill to check the account or shortlist up to ten visible homepage cards. Titles enter chat. Stop on a mismatch or challenge. No history export or social actions. Review [Bilibili's terms](https://www.bilibili.com/blackboard/protocal/licence.html).

See the [JSON command contract](../src/skills/bilibili-research/SKILL.md) for local ranking and feedback. Run `npm ci --ignore-scripts`, `npm run check`, `npm test` and `npm run demo`. Tests use synthetic media and mocked network responses.

## Documentation site

Run `npm run docs:dev` from the repository root for the Astro preview. Use `npm run docs:build` to generate `site/dist`. Pages and translations live in `site/src`, with build settings in `config`. GitHub Actions publishes the [documentation site](https://runchengxie.com/bilibili-research/) on updates to main.
