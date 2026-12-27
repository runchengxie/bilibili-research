# Bilibili Research · 小肥鱼

[简体中文](README.zh-CN.md) · [Documentation](https://runchengxie.com/bilibili-research/)

[Compare transcripts](https://runchengxie.com/bilibili-research/#desk) · [Check a dated forecast](docs/forecast.md)

A Codex skill for comparing Bilibili videos. Give it a BV link, a subtitle file or a recording. It separates the speaker's claims from the evidence and keeps recommendations in a local SQLite library.

**A link can return metadata only.** The tool reads public page data and any directly exposed captions. Bilibili often lists languages without providing the text. In that case supply your own captions or authorized media. There is no login bypass or automatic playback.

## Try the offline demo

From a checkout with Node.js 24.2+ run `node src/demo.ts`. No Python, API key, npm installation or Bilibili account is needed. The [synthetic example](examples/experiment.srt) yields this timeline.

```text
[00:00:01.250] subtitle | We timed the same export five times with each setting.
[00:00:08.000] subtitle | The median dropped from 12 seconds to 9 seconds.
[00:00:15.000] subtitle | All runs used one laptop. We did not measure battery use.
```

An evidence-based reading is that median export time fell 25% on one laptop. The experiment gives no evidence about battery life.

## Install

Set `DATA_ROOT` to a private absolute path outside Git and run `node src/install.ts`. Start a new Codex session and ask, for example,

> $bilibili-research Compare these two videos. Cite timestamps for the evidence behind each claim and flag anything neither speaker tested.

FFmpeg handles local media. OpenAI transcription and frame OCR are on by default and may incur charges. Use `--offline` for local captions or frame extraction. The optional signed-in homepage helper requires Ego on Windows.

[Setup, commands and privacy](docs/usage.md) · [Skill instructions](src/skills/bilibili-research/SKILL.md) · [MIT license](LICENSE)

Inspired by [interest tracking](https://github.com/mochi-fish/dsh-fish), [selection](https://github.com/Alterssss/dsh-bili-whale) and [offline operation](https://github.com/minedalang/dsh-dafeiyu-life). No upstream plugin code is bundled.

## Local follow-up

Run `node src/review.ts evidence.json 'Did they mention "trial"?' 'Where?' '"delivery"?'` on an authorized export with BV metadata. This searches literal phrases in subtitles, transcripts and OCR. Where refers to the last match. Empty results indicate insufficient evidence, especially with a sampling limit. Each exports array item can be saved as a separate Research Desk JSON file. No player, network or cloud model runs. Open timestamp links manually subject to platform terms.
