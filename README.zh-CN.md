# Bigfattyfish 小肥鱼

[English](README.md)

这是一个手动调用的 Codex 技能，负责筛选 B 站视频、比较内容并在本地记录推荐。它不定时运行，不保存账号凭据，也不会播放视频或参与互动。

## 开始使用

使用 PowerShell 7 和 Node.js 24 以上版本。在稳定的主仓库中运行 `./install.ps1 -DataRoot $env:DATA_ROOT`。数据根目录应为仓库外的私人目录，使用绝对路径。安装脚本会将技能复制到用户的 .agents/skills 目录。已有同名技能时会停止。打开新 Codex 会话，明确调用技能。

- `$bigfattyfish 找三期 AI 工程岗的简历教程，优先选有实际改稿案例的。`
- `$bigfattyfish 我看过 BV1234567890 了，以后优先推荐 AI 相关视频。`

请把示例编号换成实际推荐过的 BV 号。Codex 用公开搜索结果选片，也可以分析你提供的媒体材料。只有搜索摘要时只能做初筛。本地排序命令不访问 B 站，无需 Ego 登录、额外模型密钥或 Hermes 定时任务。对话中提交的材料仍会交给 Codex 处理。

历史和标签偏好保存在 `DATA_ROOT/bigfattyfish/library.sqlite`，请妥善保管。先按标签匹配数排序，再参考你明确表达的偏好。默认排除已推荐的视频。详见[命令说明](skills/bigfattyfish/SKILL.md)。使用 `node --test fish.test.mjs ego.test.mjs` 运行模拟数据测试。

设计参考了[兴趣记录](https://github.com/mochi-fish/dsh-fish)、[选片](https://github.com/Alterssss/dsh-bili-whale)和[离线运行](https://github.com/minedalang/dsh-dafeiyu-life)。没有引入上游插件代码。

## Windows 可选功能：读取已登录的首页

在 Ego 登录目标账号。将预期的公开 UID 以字符串形式存入 `CONFIG_ROOT/projects/bigfattyfish/ego.json`，例如 `{"uid":"123456"}`。安装时传入 `-ConfigRoot $env:CONFIG_ROOT`。使用 Node 24.2 以上版本和 Ego 当前的 Windows 命令行工具。升级前将旧技能备份到技能目录之外，再安装新版本。保留原有的本地数据和配置。

- `$bigfattyfish 检查 Ego 里的 B 站登录状态。`
- `$bigfattyfish 从我的 B 站首页推荐里挑两条视频。`

两种操作都只打开一次首页。第二种会在核对 UID 后读取最多十张已加载的视频卡片，标题会进入 Codex 上下文。技能不播放视频，不导出登录凭据，不访问观看历史或收藏夹。页面改版、出现验证或账号不符时可能停止。手动触发不代表已获平台许可，使用前请查看[B 站用户协议](https://www.bilibili.com/blackboard/protocal/licence.html)。

## Windows 媒体分析

安装 uv，安装技能时传入 `-ConfigRoot $env:CONFIG_ROOT`。在仓库外创建仅本人可读写的 `CONFIG_ROOT/projects/bigfattyfish/openai.json`，按 `{"api_key": ""}` 填入密钥。安装过程不下载模型。

```powershell
./skills/bigfattyfish/scripts/setup-media.ps1 -DataRoot $env:DATA_ROOT
$py = Join-Path $env:DATA_ROOT 'bigfattyfish/media-env/Scripts/python.exe'
& $py -B test_media.py
& $py -B skills/bigfattyfish/scripts/media.py ./talk.mp4 --data-root $env:DATA_ROOT --config-root $env:CONFIG_ROOT --language zh
```

支持本地 MP4、MKV、MOV、WebM、WAV、MP3、M4A、FLAC、OGG 和 UTF-8 编码的 SRT、VTT、ASS、SSA。用 --subtitle FILE 指定已有字幕，跳过转写。无声幻灯片使用 --frames-only。默认每 20 秒采样一次，最多 60 个位置，跳过近似重复画面。直接读字幕无需密钥。音频按 30 秒分段发给 OpenAI 的 gpt-transcribe，时间戳只精确到分段，切分处可能丢字。采样画面发给 gpt-5.4-mini 识别文字。两项服务均可能收费。用 --no-ocr 关闭图片上传，仅本地抽帧用 --frames-only --no-ocr。每次在 bigfattyfish/evidence 下单独保存私人截图、时间线和 JSON，不再需要时可自行清理。按要求由 Codex 整理对比，读入对话的文字和图片会交给 Codex 处理。不会自动获取站点视频。识别、抽样和术语提示都可能引入误差。
