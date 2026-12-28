# 小肥鱼使用说明

[English](usage.md)

在 Windows、macOS 或 Linux 上使用 Node.js 24.2 以上版本。以下命令适用于 PowerShell 7 和 POSIX shell。数据目录 DATA_ROOT 和配置目录 CONFIG_ROOT 都要用仓库外的私人绝对路径。如果已有共享配置，请换成现有的根目录。

```sh
git clone https://github.com/runchengxie/bilibili-research.git
cd bilibili-research
node src/install.ts --data-root "$HOME/data" --config-root "$HOME/.config/bili"
```

安装器将技能复制到 `~/.agents/skills/bilibili-research`，仅在安装副本里记录路径。可用 `--skills-root` 指定其他位置。升级前将旧技能备份到技能目录外，保留原有数据库和配置。重启 Codex 后明确调用技能。

## 命令

音视频和 ASS、SSA 需要 PATH 中有 FFmpeg。单独处理 SRT、VTT、B 站 JSON 或 BCC 字幕只需要 Node。字幕使用 UTF-8。以下命令在仓库根目录运行，后两条需要自备文件。

```sh
node src/skills/bilibili-research/scripts/media.ts BV1GJ411x7h7 --metadata-only
node src/skills/bilibili-research/scripts/media.ts examples/experiment.srt --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts talk.mp4 --offline --subtitle talk.vtt --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts talk.mp4 --language zh --no-frames --data-root "$HOME/data" --config-root "$HOME/.config/bili"
```

- 可以传标准 HTTPS 视频链接或 BV 号，用 `?p=2` 指定分集。`--metadata-only` 只查公开页面，其他情况请指定数据根目录。普通查询先读本地字幕缓存，未命中才查公开字幕。加 `--captions-only` 时，找不到字幕就返回 `no_accessible_transcript`，可手动提供有权使用的字幕。省略该选项时仍可能使用页面公开的音频流（上限 100 MB）进行付费转写。工具不调用私有播放器接口，也不跟随重定向。
- 本地支持 MP4、MOV、MKV、WebM、MP3、M4A、WAV、OGG 和 FLAC。无声视频用 `--frames-only`，只处理语音用 `--no-frames`，不上传截图用 `--no-ocr`。默认 `--interval 20 --limit 60`，即每隔 20 秒采样，最多取 60 个位置，可上调到 120 个。工具会跳过相似画面，可能漏掉短暂变化。引用数字前请核对 PNG 原图。
- 云端功能可读取 `OPENAI_API_KEY`，也可以把密钥按 `{"api_key": ""}` 填入仅本人可访问的 `CONFIG_ROOT/shared/openai.json`。环境变量优先。仅处理有权分享的材料。默认开启云端分析。加 `--offline` 后只读取本地文件或字幕缓存，视频需配字幕或加 `--frames-only`。默认模式下如果没有字幕，工具会将音频按约 30 秒一段发给 gpt-transcribe。时间戳只标记分段，切分处可能丢字。可用 `--glossary` 提供术语。除非明确关闭，即使已有字幕，工具也会把采样画面发给 gpt-5.4-mini。每次请求都可能收费。读入对话的内容另由 Codex 处理。
- 每次分析将 timeline.txt、evidence.json 和截图存入 `DATA_ROOT/bilibili-research/evidence`，不再需要时可自行清理。历史保存在 library.sqlite。若新目录不存在，工具会继续使用原来的 bigfattyfish 目录。数据和 Ego 配置分别判断，避免新旧目录同时存在。

### 用 BrowserOS Neo 读取中文 AI 字幕（可选）

公开页面未提供字幕时，经用户授权，可对指定的视频使用当前浏览器会话。打开页面可能留下观看记录。无需安装扩展或导出 Cookie。

```sh
node src/skills/bilibili-research/scripts/player.js BV1234567890
```

在 BrowserOS Neo 中运行输出的脚本。它会在专用标签页暂停网站自动播放，选择可见的 `ai-zh` 轨道，最多等待 8 秒接收播放器加载的字幕，随后关闭标签页。初始字幕应处于关闭状态。遇到登录提示、验证、缺少轨道或播放器不兼容时停止。将返回的 JSON 私下保存到 Git 仓库外，再离线导入。

```sh
node src/skills/bilibili-research/scripts/media.ts BV1234567890 --offline --player-json "$HOME/data/capture.json" --data-root "$HOME/data"
```

两条命令使用同一视频和分集。导入时会核对标识，拒绝覆盖现有中文缓存，并标记来源为 `player`。AI 字幕可能漏字或误识别数字。暂不支持压在画面里的字幕。

### 按视频复用字幕

先核对字幕对应的 BV 号、分集和语言。下面用同一分集演示离线导入、离线读取和普通查询。请换成自己的视频和文件。

```sh
node src/skills/bilibili-research/scripts/media.ts "BV1234567890?p=2" --offline --subtitle talk.srt --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts "BV1234567890?p=2" --offline --data-root "$HOME/data"
node src/skills/bilibili-research/scripts/media.ts "BV1234567890?p=2" --captions-only --data-root "$HOME/data"
```

工具按 BV 号、分集和请求语言（`--language` 默认 `zh`）将字幕保存在 `DATA_ROOT/bilibili-research/subtitles`。返回的 `subtitle_cache` 标明是否命中、来源和保存时间。缓存不自动过期。离线未命中会报 `subtitle_cache_miss`，损坏时会报 `invalid_subtitle_cache`。重新导入，或用 `--refresh` 在线重查公开字幕，只有成功解析才替换旧字幕。链接配 `--subtitle` 会更新缓存，加 `--offline` 可免查网页。单独的文件、配 `--media` 的查询、语音转写与截图不参与缓存。 如页面只提供其他语言的字幕，工具会返回页面信息。根据 `listed_languages` 选择相应的 `--language` 再查。

## 可选首页功能与开发

Windows 用户可安装 Ego，在 `CONFIG_ROOT/projects/bilibili-research/ego.json` 中按 `{"uid":"123456"}` 绑定自己的公开 UID。可以让技能核对账号，或从首页可见的最多十张卡片中选片。标题会进入对话。账号不符或遇到验证时停止。工具不导出观看历史，也不参与互动。请查阅[B 站用户协议](https://www.bilibili.com/blackboard/protocal/licence.html)。

本地排序和反馈见 [JSON 命令说明](../src/skills/bilibili-research/SKILL.md)。开发验证依次运行 `npm ci --ignore-scripts`、`npm run check`、`npm test`、`npm run demo`。测试使用合成媒体和模拟网络响应。

## 文档站

在仓库根目录运行 `npm run docs:dev` 预览 Astro 站点，运行 `npm run docs:build` 生成 `site/dist`。页面和中英文文案放在 `site/src`，构建配置放在 `config`。主分支更新后，GitHub Actions 将静态文件发布到[文档站](https://runchengxie.com/bilibili-research/zh/)。
