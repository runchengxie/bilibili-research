import { readFileSync, statSync } from "node:fs";
import { canonical } from "./skills/bilibili-research/scripts/link.ts";

type Clip = { start_ms: number; end_ms: number; text: string };
type Export = {
  metadata?: { bv: string; part?: number };
  source: "asr" | "frames" | "subtitle";
  segments: Clip[];
  frames?: { at_ms: number; ocr: { text: string }[] }[];
  sample_limit_reached?: boolean;
};

function time(ms: number) {
  if (!Number.isSafeInteger(ms) || ms < 0) throw Error("invalid_time");
  return ms;
}

export function review(inputs: Export[], questions: string[]) {
  if (!inputs.length || inputs.length > 64) throw Error("invalid_batch");
  const seen = new Map<string, Export>();
  for (const raw of inputs) {
    if (!raw.metadata || !/^BV[a-zA-Z0-9]{10}$/.test(raw.metadata.bv))
      throw Error("missing_bv");
    const { bv, part } = canonical(
      raw.metadata.bv + "?p=" + (raw.metadata.part ?? 1),
    );
    const source = raw.source;
    if (
      !["subtitle", "asr", "frames"].includes(source) ||
      (source === "frames" && raw.segments.length)
    )
      throw Error("invalid_source");
    function text(s: string) {
      if (typeof s !== "string" || !s.trim()) throw Error("missing_text");
      return s.trim();
    }
    const segments = raw.segments.map(({ start_ms, end_ms, text: s }, i) => {
      if (
        time(end_ms) < time(start_ms) ||
        (i && start_ms < raw.segments[i - 1].start_ms)
      )
        throw Error("invalid_clip");
      return { start_ms, end_ms, text: text(s) };
    });
    const frames = (raw.frames ?? []).map((f) => ({
      at_ms: time(f.at_ms),
      ocr: f.ocr.map((o) => ({ text: text(o.text) })),
    }));
    const sample_limit_reached = raw.sample_limit_reached;
    if (
      sample_limit_reached !== undefined &&
      typeof sample_limit_reached !== "boolean"
    )
      throw Error("invalid_limit");
    const item = {
      source,
      metadata: { bv, part },
      segments,
      frames,
      sample_limit_reached,
    };
    seen.set(JSON.stringify(item), item);
  }
  const exports = [...seen.values()];
  const clips = exports.flatMap((e) => {
    const { bv, part } = e.metadata!;
    return [
      ...e.segments.map((s) => ({
        at: s.start_ms,
        text: s.text,
        kind: e.source,
      })),
      ...e.frames!.flatMap((f) =>
        f.ocr.map((o) => ({ at: f.at_ms, text: o.text, kind: "ocr" })),
      ),
    ].map((c) => ({
      ...c,
      bv,
      part,
      url:
        "https://www.bilibili.com/video/" +
        bv +
        "/?p=" +
        part +
        "&t=" +
        Math.floor(c.at / 1000),
    }));
  });
  let previous = "";
  const answers = questions.map((q) => {
    const phrase =
      q.match(/[「“"]([^」”"]+)[」”"]/)?.[1] ??
      q
        .replace(
          /^(?:那|请问|视频里|有没有|是否|提到过|提到|what about |did they mention )+/i,
          "",
        )
        .replace(/(?:呢|吗|[?？])+$/, "")
        .trim();
    const term = /^(?:在哪|哪里|when|where)$/i.test(phrase) ? previous : phrase;
    const hits = term
      ? clips.filter((c) => c.text.toLowerCase().includes(term.toLowerCase()))
      : [];
    if (hits.length) previous = term;
    return {
      term,
      status: hits.length ? "excerpt" : "insufficient_evidence",
      hits,
    };
  });
  return { exports, answers };
}

if (import.meta.main) {
  const [file, ...questions] = process.argv.slice(2);
  if (!file || statSync(file).size > 2 * 1024 * 1024)
    throw Error("expected_local_export");
  console.log(
    JSON.stringify(review([JSON.parse(readFileSync(file, "utf8"))], questions)),
  );
}
