import { test } from "node:test";
import assert from "node:assert/strict";
import { review } from "../review.ts";

test("local follow-up, attribution, jump and insufficient evidence", () => {
  const item = {
    source: "subtitle" as const,
    metadata: { bv: "BV1234567890", part: 2 },
    input: "private",
    segments: [{ start_ms: 2540, end_ms: 3400, text: "正在送样" }],
    sample_limit_reached: true,
    frames: [{ at_ms: 3100, ocr: [{ text: "试用" }] }],
  };
  const r = review(
    [item, item],
    ["视频里有没有提到送样？", "在哪？", "那「量产」呢？", "试用"],
  );
  assert.equal(r.exports.length, 1);
  assert.equal(r.exports[0].sample_limit_reached, true);
  assert.ok(!JSON.stringify(r).includes("private"));
  assert.match(r.answers[1].hits[0].url, /BV1234567890\/\?p=2&t=2$/);
  assert.equal(r.answers[2].status, "insufficient_evidence");
  assert.equal(r.answers[3].hits[0].kind, "ocr");
  assert.equal(
    review([{ ...item, source: "asr" }], ["送样"]).answers[0].hits[0].kind,
    "asr",
  );
});
