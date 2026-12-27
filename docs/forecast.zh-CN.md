# 怎样复核一条预测

[English](forecast.md) · [拖动日期看当时的记录](https://runchengxie.com/bilibili-research/zh/#forecast)

美联储会议参与者对美国实际 GDP 增速的预测中位数，从 1.4% 调到 2.0%，再到 2.5%。这里选取 [2023 年 12 月](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20231213.htm)、[2024 年 9 月](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240918.htm) 和 [2024 年 12 月](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20241218.htm) 三次发布。数字取自各期表 1 的实际 GDP 行，比较 2024 年第四季度和上年同季度。发布会文字稿供查阅当时的讨论。

[美国经济分析局 2025 年 1 月 30 日的首次估计](https://www.bea.gov/sites/default/files/2025-01/gdp4q24-adv.pdf#page=13)在表 6 第 1 行最后一列给出 2.5%。季度环比折年率和全年平均增速的比较基期不同。三次预测分别偏低 1.1、0.5 和 0.0 个百分点。它们对应同一个结果，提前量也不同，无法据此判断个人预测能力。

## 本地复算

在仓库根目录用 Node 24.2 或以上版本运行。无需联网或 API 密钥。

```sh
node src/forecast.ts 2024-09-18
node src/forecast.ts 2025-01-30
node src/forecast.ts 2025-01-30 "$DATA_ROOT/bilibili-research/ledger.json"
```

最后一条命令读取你自己的文件。下面是虚构的输入样例。

```json
{"metric":"example.Q4.yoy.percent","forecasts":[{"metric":"example.Q4.yoy.percent","speaker":"A","date":"2024-12-01","source":"clip-A","at_ms":8000,"value":2}],"outcomes":[{"metric":"example.Q4.yoy.percent","date":"2025-01-30","source":"table-A","value":2.5}]}
```

每份文件只放一个指标，名称写明期间和单位。统一时区，按公开日期统计到指定日结束。每名讲者每天最多一条预测，结果每天最多发布一次。预测必须早于首次公布日。结果未公布时，outcomes 可留空数组。调整幅度与同一讲者上次入选的预测相比，误差用预测值减去首次公布值。缺失项显示为 null。

## 从音视频整理出研究记录

1. 在字幕对照区选择有权使用的 SRT、WebVTT 或 BCC 字幕（UTF-8，每份最多 2 MB）。B 站、YouTube 和播客都可以用本地文件，音视频格式需浏览器支持。点时间戳定位，再按播放。搜索只筛选画面。保存笔记会导出两份完整字幕和两侧选中的片段、手填观点与出处，请妥善保管。
2. 人工核对原话、公开日期和引用来源。记录稳定的来源编号，可用毫秒标出片段起点。只录入表述明确的数值预测，另记适用条件、修改和共同来源。重复句子可以提供线索，换一种说法或独立核实都要另查。两侧各选一句即可绘制关系图。只有虚构示例带有预先写好的判断。
3. 可导出 forecast-ledger/v1 格式的当日研究记录，保留原始输入供以后复算。接入另类数据研究前，需要按原始来源去重，固定预测提前量和比较基准，留出未来时段验证。工具没有自动给博主排名、生成交易信号或向外部同步数据。

[SubTubular](https://github.com/h0lg/SubTubular) 可搜索 YouTube 字幕，[OpenVideoSearch](https://github.com/adnane-errazine/OpenVideoSearch) 提供视频索引和检索的参考。两份本地字幕可以直接复用命令行解析器，无需部署搜索服务。
