# Bigfattyfish 小肥鱼

[English](README.md)

这是一个手动调用的 Codex 技能，负责筛选 B 站视频、比较内容并在本地记录推荐。它不定时运行，不保存账号凭据，也不会播放视频或参与互动。

## 开始使用

使用 PowerShell 7 和 Node.js 24 以上版本。在稳定的主仓库中运行 `./install.ps1 -DataRoot $env:DATA_ROOT`。数据根目录应为仓库外的私人目录，使用绝对路径。安装脚本会将技能复制到用户的 .agents/skills 目录。已有同名技能时会停止。打开新 Codex 会话，明确调用技能。

- `$bigfattyfish 找三期 AI 工程岗的简历教程，优先选有实际改稿案例的。`
- `$bigfattyfish 我看过 BV1234567890 了，以后优先推荐 AI 相关视频。`

请把示例编号换成实际推荐过的 BV 号。Codex 用公开搜索结果选片，也可以分析你提供的媒体材料。只有搜索摘要时只能做初筛。本地命令不访问 B 站，无需 Ego 登录、额外模型密钥或 Hermes 定时任务。对话中提交的材料仍会交给 Codex 处理。

历史和标签偏好保存在 `DATA_ROOT/bigfattyfish/library.sqlite`，请妥善保管。先按标签匹配数排序，再参考你明确表达的偏好。默认排除已推荐的视频。详见[命令说明](skills/bigfattyfish/SKILL.md)。使用 `node --test fish.test.mjs` 运行模拟数据测试。

设计参考了[兴趣记录](https://github.com/mochi-fish/dsh-fish)、[选片](https://github.com/Alterssss/dsh-bili-whale)和[离线运行](https://github.com/minedalang/dsh-dafeiyu-life)。没有引入上游插件代码。
