# Bilibili Research · 小肥鱼

[English](README.md) · [在线文档](https://runchengxie.com/bilibili-research/zh/)

[对照两份字幕](https://runchengxie.com/bilibili-research/zh/#desk) · [复核一条预测](docs/forecast.zh-CN.md)

小肥鱼是一个用来比较 B 站视频的 Codex 技能。给它 BV 号、视频链接、字幕或录音，它会区分讲者的观点和支撑观点的证据。推荐记录保存在本机 SQLite 数据库里。

仅凭链接有时只能拿到标题和简介。工具会读取公开页面和页面直接提供的字幕。有些页面列出了字幕语言，却没有提供字幕正文。这时可以补充自己的字幕或有权使用的媒体文件。工具不会绕过登录限制或自动播放视频。

## 离线演示

安装 Node.js 24.2 以上版本，在仓库根目录运行 `node src/demo.ts`。无需 Python、API 密钥或 B 站账号，也不用安装 npm 依赖。[演示字幕](examples/experiment.srt)是虚构的实验记录，输出如下。

```text
[00:00:01.250] subtitle | We timed the same export five times with each setting.
[00:00:08.000] subtitle | The median dropped from 12 seconds to 9 seconds.
[00:00:15.000] subtitle | All runs used one laptop. We did not measure battery use.
```

根据这段字幕，只能说在这台笔记本上，导出耗时的中位数缩短了 25%。实验没有测量耗电量，无法判断续航是否改善。

## 安装

将 `DATA_ROOT` 设为 Git 仓库外的私人目录，使用绝对路径。运行 `node src/install.ts`，打开新的 Codex 会话后就可以提出请求。

> $bilibili-research 比较这两个视频，标出每个观点对应的证据和时间戳，列出双方都没验证的问题。

本地媒体处理需要 FFmpeg。默认启用 OpenAI 转写和画面识别，可能产生费用。仅在本机读取字幕或抽帧时可加 `--offline`。读取已登录的首页需要 Windows 和 Ego。

[安装、命令和隐私说明](docs/usage.zh-CN.md) · [技能说明](src/skills/bilibili-research/SKILL.md) · [MIT 许可](LICENSE)

设计参考了[兴趣记录](https://github.com/mochi-fish/dsh-fish)、[选片](https://github.com/Alterssss/dsh-bili-whale)和[离线运行](https://github.com/minedalang/dsh-dafeiyu-life)。未引入上游插件代码。

## 本地追问

对带 BV 信息的授权文件运行 `node src/review.ts evidence.json '有没有提到「送样」？' '在哪？' '那「量产」呢？'`。按字面短语检索字幕、转写和画面文字，位置追问沿用上一次命中。未命中表示证据不足，尤其要看取样上限。可将 exports 数组中的每项单独保存为 Research Desk JSON 文件。命令不播放、不联网、不调用云模型。请按平台条款手动打开时间码链接。
