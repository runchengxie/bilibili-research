"""Prepare local, timestamped evidence for a single manual research request."""
import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
SUBS = {".srt", ".vtt", ".ass", ".ssa"}
MEDIA = {".mp4", ".mkv", ".mov", ".webm", ".wav", ".mp3", ".m4a", ".flac", ".ogg"}


def local_file(name, allowed):
    if str(name).startswith(("//", "\\\\")) or "://" in str(name):
        raise ValueError("local_files_only")
    path = Path(name).resolve(strict=True)
    if not path.is_file() or path.suffix.lower() not in allowed:
        raise ValueError("unsupported_file")
    return path


def stamp(ms):
    s, ms = divmod(ms, 1000)
    return f"{s//3600:02}:{s//60%60:02}:{s%60:02}.{ms:03}"


def segment(start, end, text):
    if start < 0 or end < start:
        raise ValueError("invalid_timing")
    return {"start_ms": start, "end_ms": end, "text": " ".join(text.split())}


def subtitles(path):
    import pysubs2
    cues = pysubs2.load(str(path), encoding="utf-8-sig", format_=path.suffix[1:].lower())
    return sorted([segment(c.start, c.end, c.plaintext) for c in cues
                   if c.is_text and c.plaintext.strip()], key=lambda v: v["start_ms"])


def container(path):
    import av
    return av.open(str(path), options={"protocol_whitelist": "file",
        "format_whitelist": "mov,matroska,wav,mp3,flac,ogg"})


def transcribe(path, model, language, glossary):
    from faster_whisper import WhisperModel
    if not (model / "model.bin").is_file():
        raise ValueError("missing_local_model")
    engine = WhisperModel(str(model), device="cpu", compute_type="int8",
                          cpu_threads=4, local_files_only=True)
    with container(path) as media:
        if not media.streams.audio:
            raise ValueError("no_audio")
        # Decode only allowlisted containers with networking disabled.
        import av
        import numpy as np
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        audio = [chunk.to_ndarray().flatten() for frame in media.decode(audio=0)
                 for chunk in resampler.resample(frame)]
        audio.extend(chunk.to_ndarray().flatten() for chunk in resampler.resample(None))
    if not audio:
        raise ValueError("empty_audio")
    samples = np.concatenate(audio).astype(np.float32) / 32768
    parts, info = engine.transcribe(samples, language=language, vad_filter=True,
                                    condition_on_previous_text=False, beam_size=3,
                                    initial_prompt=glossary)
    return [segment(round(p.start*1000), round(p.end*1000), p.text)
            for p in parts if p.text.strip()], info.language


def frames(path, folder, interval, limit, ocr):
    import numpy as np
    if ocr:
        from rapidocr_onnxruntime import RapidOCR
        reader = RapidOCR(intra_op_num_threads=2, inter_op_num_threads=1)
    result, previous = [], None
    with container(path) as media:
        if not media.streams.video:
            return [], False
        stream = media.streams.video[0]
        base = stream.start_time or 0
        for i in range(limit + 1):
            target = i * interval
            if i:
                media.seek(base + int(target / stream.time_base), stream=stream)
            frame = next((f for f in media.decode(stream) if f.pts is not None
                          and float((f.pts-base)*stream.time_base) >= target), None)
            if frame is None:
                break
            if i == limit:
                return result, True
            image = frame.to_image()
            image.thumbnail((1600, 1200))
            thumb = np.array(image.resize((120, 80)).convert("L"), dtype=float)
            if previous is not None and np.abs(thumb - previous).mean() < 1.0:
                continue
            previous = thumb
            ms = round((frame.pts-base)*stream.time_base*1000)
            name = f"frame-{ms}.png"
            image.save(folder / name)
            lines = []
            if ocr:
                rows, _ = reader(np.asarray(image)[:, :, ::-1].copy())
                lines = [{"text": row[1], "score": round(float(row[2]), 3)}
                         for row in rows or []]
            result.append({"at_ms": ms, "file": name, "ocr": lines})
    return result, False


def prepare(args):
    root = Path(args.data_root)
    if not root.is_absolute():
        raise ValueError("absolute_data_root_required")
    root = root.resolve() / "bigfattyfish"
    script = Path(__file__).resolve()
    if root.is_relative_to(script.parents[1]) or any(
            (p / ".git").exists() for p in [root, *root.parents]):
        raise ValueError("unsafe_data_root")
    path = local_file(args.input, SUBS | MEDIA)
    media = path.suffix.lower() in MEDIA
    if args.subtitle and not media:
        raise ValueError("expected_media")
    if args.interval < 1 or not 1 <= args.limit <= 120:
        raise ValueError("invalid_sampling")
    lang = None
    cues = []
    source = "frames"
    if args.subtitle or not media:
        source = "subtitle"
        cues = subtitles(local_file(args.subtitle, SUBS) if media else path)
        if not cues:
            raise ValueError("empty_subtitles")
    elif not args.frames_only:
        source = "asr"
        cues, lang = transcribe(path, root / "models/base", args.language, args.glossary)
    parent = root / "evidence"
    parent.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(prefix="review-", dir=parent))
    shots, truncated = [], False
    if media and not args.no_frames:
        shots, truncated = frames(path, folder, args.interval, args.limit, not args.no_ocr)
    if not cues and not shots:
        raise ValueError("no_evidence")
    data = dict(input=path.name, glossary=args.glossary if source == "asr" else None, source=source, language=lang, segments=cues,
                frames=shots, sample_limit_reached=truncated,
                subtitle=Path(args.subtitle).name if args.subtitle else None)
    timeline = [(s["start_ms"], source, s["text"]) for s in cues]
    timeline.extend((f["at_ms"], f["file"], " ".join(r["text"] for r in f["ocr"]))
                    for f in shots)
    (folder/"timeline.txt").write_text("".join(
        f"[{stamp(ms)}] {kind} | {text}\n" for ms, kind, text in sorted(timeline)), encoding="utf-8")
    (folder/"evidence.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return dict(folder=str(folder), source=source, segments=len(cues), frames=len(shots),
                sample_limit_reached=truncated)


def parse(argv=None):
    p = argparse.ArgumentParser()
    p.add_argument("input")
    p.add_argument("--data-root", required=True)
    p.add_argument("--subtitle")
    p.add_argument("--language")
    p.add_argument("--glossary", help="Short list of expected domain terms")
    p.add_argument("--interval", type=int, default=20)
    p.add_argument("--limit", type=int, default=60)
    mode = p.add_mutually_exclusive_group()
    mode.add_argument("--frames-only", action="store_true")
    mode.add_argument("--no-frames", action="store_true")
    p.add_argument("--no-ocr", action="store_true")
    return p.parse_args(argv)


if __name__ == "__main__":
    try:
        print(json.dumps(prepare(parse())))
    except Exception as e:
        print(json.dumps({"error": type(e).__name__, "detail": str(e)[:250]}), file=sys.stderr)
        sys.exit(1)
