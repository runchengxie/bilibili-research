# Checking a dated forecast

[简体中文](forecast.zh-CN.md) · [Interactive example](https://runchengxie.com/bilibili-research/#forecast)

Three selected FOMC participant medians for US real GDP growth from Q4 2023 to Q4 2024 rose from 1.4% to 2.0% to 2.5%. Follow the real GDP row in Table 1 for [December 2023](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20231213.htm), [September 2024](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20240918.htm) and [December 2024](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20241218.htm). The press conference transcripts provide context. The values come from the tables.

The [BEA advance release, January 30, 2025](https://www.bea.gov/sites/default/files/2025-01/gdp4q24-adv.pdf#page=13) reports 2.5% in Table 6, row 1, last column. Quarterly annualized growth and full-year average growth have different denominators. Signed errors are −1.1, −0.5 and 0.0 percentage points. These observations share one outcome and differ in forecast horizon. They cannot establish individual forecasting skill.

## Reproduce locally

Run from the checkout with Node 24.2+. No network or API key is needed.

```sh
node src/forecast.ts 2024-09-18
node src/forecast.ts 2025-01-30
node src/forecast.ts 2025-01-30 "$DATA_ROOT/bilibili-research/ledger.json"
```

The last command takes your own file. Here is a fictional input.

```json
{"metric":"example.Q4.yoy.percent","forecasts":[{"metric":"example.Q4.yoy.percent","speaker":"A","date":"2024-12-01","source":"clip-A","at_ms":8000,"value":2}],"outcomes":[{"metric":"example.Q4.yoy.percent","date":"2025-01-30","source":"table-A","value":2.5}]}
```

Use one metric per file, including period and unit. Use public dates, inclusive through day end in one agreed time zone. Keep at most one forecast per speaker per day and one release per day. Forecasts must precede the first release. Leave outcomes empty until publication. Revision compares consecutive included forecasts by the same speaker. Error subtracts the first published result. Missing values are null.

## From a recording to a research note

1. Open the transcript desk with authorized SRT, WebVTT or BCC subtitles (UTF-8, up to 2 MB per file). Bilibili, YouTube and podcast recordings work through local files in browser-supported formats. Click a timestamp, then play. Search filters the display. Save notes exports both full transcripts and the selected cues with your manual claim and source. Treat downloads as private.
2. Check the original wording, publication date and cited source manually. Record a stable source ID and optional offset in milliseconds. Enter only unambiguous numeric forecasts. Record conditions, edits and shared sources separately. A repeated sentence can flag a lead. Paraphrases and independent corroboration require review. Select one cue on each side to build a map. Only the fictional example has prewritten judgments.
3. Export forecast-ledger/v1 for offline research. The export is a dated report, not the original input. Before any alternative-data study, deduplicate underlying sources, fix horizons and benchmarks and hold out later periods. No automatic creator ranking, trade signal or external sync is included.

[SubTubular](https://github.com/h0lg/SubTubular) covers YouTube caption search. [OpenVideoSearch](https://github.com/adnane-errazine/OpenVideoSearch) explores indexed video search. For two local files the site reuses the CLI parser and needs no search service.
