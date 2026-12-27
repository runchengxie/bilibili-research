export const catalog = {
  en: {
    title: 'Bilibili Research',
    lang: '简体中文',
    theme: 'Change color theme',
    themes: ['System', 'Light', 'Dark'],
    guide: 'Documentation',
    toc: 'On this page',
    eyebrow: 'CODEX SKILL',
    intro:
      'Compare Bilibili videos with timestamped evidence. Start with a link, a subtitle file or a recording.',
    start: 'Get started',
    demo: 'Try the demo',
    copy: 'Copy',
    copied: 'Copied',
    failed: 'Select text',
    sections: [
      'Quick start',
      'Offline demo',
      'Analyze a video',
      'OpenAI settings',
      'Local history',
      'Development',
    ],
    setup:
      'Install Node.js 24.2 or later and Git. Use a private data directory outside the checkout. These commands work in PowerShell 7 and POSIX shells.',
    restart:
      'Open a new Codex session. Give the skill two links or files and ask a question like this.',
    prompt:
      '$bilibili-research Compare these videos. Which claims do both speakers support? Give me timestamps and flag anything neither tested.',
    upgrade:
      'To upgrade, back up the existing skill outside the skills directory before reinstalling. Your database and settings can stay in place.',
    offline:
      'Run this from the checkout. The synthetic transcript needs no account, API key or FFmpeg.',
    example: 'Sample transcript',
    takeaway:
      'Median export time fell 25% on one machine. The experiment tells us nothing about battery life.',
    modes: ['BV link', 'Subtitles', 'Video', 'Cloud audio'],
    hints: [
      'For captions, replace --metadata-only with --captions-only --data-root "$HOME/data". The tool reuses captions by BV, part and language before checking the public page. Use --offline for cache only, or --refresh to check for updates. Omitting these flags on a normal review may trigger paid audio transcription.',
      'Read UTF-8 SRT, VTT or Bilibili JSON/BCC files locally. ASS and SSA also work with FFmpeg.',
      'Install FFmpeg on PATH and supply your own video and captions. The tool samples frames locally. Use --no-frames to skip them.',
      'Use a recording you have permission to share. This sends audio to OpenAI and skips frames. Configure a key first. API charges may apply.',
    ],
    fallback:
      'If a page returns metadata only, attach captions with --subtitle or a recording with --media. The tool does not bypass login or playback restrictions.',
    settings:
      'Cloud analysis is on by default and may incur charges. For local files only, use --offline with captions or --frames-only. By default, speech is sent in roughly 30-second chunks when captions are missing. Sampled frames are sent for text recognition even with captions unless you use --no-ocr or --no-frames.',
    key: 'Set OPENAI_API_KEY or fill in the private file below. The environment variable takes priority. Limit file access to your account and never commit the key.',
    history:
      'Recommendations and explicit preferences stay in library.sqlite. The evidence directory contains a timeline, structured JSON and any screenshots. Review files before sharing. Codex processes content you bring into chat.',
    legacy:
      'The installer uses ~/.agents/skills/bilibili-research. Older installations keep using bigfattyfish data and Ego settings when the new directories do not exist.',
    dev: 'The CLI and tests use TypeScript. The documentation uses Astro. From the checkout, run the checks and preview the site locally.',
    more: 'Full command reference and Ego setup',
    source: 'Source code',
    artwork: 'Cover credits',
    motion: 'Cover animation',
    note: 'Make the whale girl wink · tap three times for a surprise',
    top: 'Back to top',
  },
  zh: {
    title: '小肥鱼',
    lang: 'English',
    theme: '切换显示主题',
    themes: ['跟随系统', '浅色', '深色'],
    guide: '使用文档',
    toc: '本页目录',
    eyebrow: 'CODEX 技能',
    intro:
      '用时间戳核对 B 站视频里的观点和证据。可以从一个链接、一份字幕或一段录音开始。',
    start: '开始使用',
    demo: '查看演示',
    copy: '复制',
    copied: '已复制',
    failed: '选择文本',
    sections: [
      '快速安装',
      '离线演示',
      '分析视频',
      'OpenAI 配置',
      '本地记录',
      '开发与验证',
    ],
    setup:
      '先安装 Node.js 24.2 以上版本和 Git。请选择仓库外的私人数据目录。以下命令可在 PowerShell 7 和 POSIX shell 中运行。',
    restart: '打开新的 Codex 会话，附上两个链接或文件，就可以这样提问。',
    prompt:
      '$bilibili-research 比较这两个视频。哪些观点有双方的证据支持？请标出时间戳，再列出双方都没验证的问题。',
    upgrade:
      '升级前，请把旧技能备份到技能目录外，再重新安装。数据库和配置可以留在原处。',
    offline:
      '在仓库根目录运行下面的命令。示例使用虚构的实验字幕，无需账号、API 密钥或 FFmpeg。',
    example: '示例字幕',
    takeaway:
      '这台电脑上的导出耗时中位数缩短了 25%。实验没测耗电量，无法判断续航是否改善。',
    modes: ['BV 链接', '字幕文件', '本地视频', '云端转写'],
    hints: [
      '把 --metadata-only 换成 --captions-only --data-root "$HOME/data" 可按 BV 号、分集和语言复用字幕，未命中才查公开页面。用 --offline 只读本地缓存，用 --refresh 重新查询公开字幕。普通分析如果省略这些选项，可能会触发付费语音转写。',
      '本地直接读取 UTF-8 编码的 SRT、VTT 或 B 站 JSON、BCC 字幕。ASS 和 SSA 另需 FFmpeg。',
      '请将 FFmpeg 加入 PATH，并换成自己的视频和字幕。工具会在本地抽帧，加 --no-frames 可跳过。',
      '请使用有权分享的录音。这条命令将音频发给 OpenAI，跳过画面。需要先配置密钥，调用可能收费。',
    ],
    fallback:
      '如果链接只能返回标题和简介，可用 --subtitle 补充字幕，或用 --media 指定本地媒体。工具不会绕过登录或播放限制。',
    settings:
      '默认开启云端分析，可能产生费用。仅在本机处理时加 --offline，并提供字幕或使用 --frames-only。默认模式下，缺少字幕时会按约 30 秒一段上传音频。即使已有字幕，采样画面也会送去识别文字。如需保留在本机，请加 --no-ocr 或 --no-frames。',
    key: '设置 OPENAI_API_KEY 或将密钥填入下面的私有文件。环境变量优先。请将文件权限限制为仅本人可用，不要把密钥提交到仓库。',
    history:
      '推荐和明确记录的偏好保存在 library.sqlite。分析目录里有时间线、JSON 和截图，分享前请检查内容。读入对话的材料会交给 Codex 处理。',
    legacy:
      '技能安装在 ~/.agents/skills/bilibili-research。新目录不存在时，工具会继续使用原 bigfattyfish 目录中的数据和 Ego 设置。',
    dev: '命令行工具和测试统一使用 TypeScript，文档站使用 Astro。在仓库根目录运行以下命令，可以执行检查并在本机预览网页。',
    more: '完整命令与 Ego 设置',
    source: '查看源码',
    artwork: '封面署名',
    motion: '封面动画',
    note: '让鲸鱼娘眨眨眼，连按三次有彩蛋',
    top: '回到顶部',
  },
} as const

export const ids = [
  'start',
  'demo',
  'video',
  'openai',
  'history',
  'development',
]
export const repo = 'https://github.com/runchengxie/bilibili-research'
export const install =
  'git clone ' +
  repo +
  '.git\ncd bilibili-research\nnode src/install.ts --data-root "$HOME/data" --config-root "$HOME/.config/bili"'
export const commands = [
  'BV1GJ411x7h7 --metadata-only',
  'examples/experiment.srt --data-root "$HOME/data"',
  'talk.mp4 --offline --subtitle talk.vtt --data-root "$HOME/data"',
  'talk.mp4 --language zh --no-frames --data-root "$HOME/data" --config-root "$HOME/.config/bili"',
].map((args) => 'node src/skills/bilibili-research/scripts/media.ts ' + args)
