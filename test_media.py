import json
import sys
import tempfile
import unittest
import wave
from pathlib import Path

import av
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent / "skills/bigfattyfish/scripts"))
import media


class Evidence(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.captions = self.root / "中文.srt"
        self.captions.write_text("1\n00:00:00,125 --> 00:00:01,000\n你好\n世界\n", encoding="utf-8-sig")

    def run_job(self, path, *extra):
        args = media.parse([str(path), "--data-root", str(self.root), *map(str, extra)])
        result = media.prepare(args)
        folder = Path(result["folder"])
        return folder, json.loads((folder/"evidence.json").read_text(encoding="utf-8"))

    def test_subtitles(self):
        folder, data = self.run_job(self.captions)
        self.assertEqual(data["segments"][0]["text"], "你好 世界")
        self.assertIn("00:00:00.125", (folder/"timeline.txt").read_text(encoding="utf-8"))
        self.assertNotEqual(folder, self.run_job(self.captions)[0])
        for ext, content in [("vtt","WEBVTT\n\n00:00:01.000 --> 00:00:02.000\nExample\n"),
                ("ass", "[Events]\nDialogue: 0,0:00:01.00,0:00:02.00,Default,,0,0,0,,Example\n")]:
            path=self.root / ("demo."+ext)
            path.write_text(content, encoding="utf-8")
            self.assertEqual(self.run_job(path)[1]["segments"][0]["start_ms"],1000)

    def test_frame_limit_and_sidecar(self):
        video = self.root / "demo.mp4"
        with av.open(str(video), "w") as out:
            stream = out.add_stream("mpeg4", rate=2)
            stream.width,stream.height = (128,128)
            for i in range(8):
                frame = av.VideoFrame.from_image(Image.new("RGB",(128,128),"white" if i<4 else "black"))
                for packet in stream.encode(frame):
                    out.mux(packet)
            for packet in stream.encode():
                out.mux(packet)
        folder, d = self.run_job(video,"--subtitle",self.captions,"--interval",1,"--no-ocr")
        self.assertEqual(d["source"],"subtitle")
        self.assertEqual([f["at_ms"] for f in d["frames"]],[0,2000])
        self.assertTrue((folder/"frame-2000.png").is_file())
        self.assertTrue(self.run_job(video,"--frames-only","--interval",1,"--limit",1,"--no-ocr")[1]["sample_limit_reached"])

    def test_reject_invalid(self):
        for value in ("https://example.com/x.mp4",r"\\host\share\a.mp4"):
            with self.assertRaises(ValueError):
                self.run_job(value)
        with self.assertRaises(ValueError):
            self.run_job(self.captions,"--interval",0)
        self.captions.write_text("",encoding="utf-8")
        with self.assertRaises(ValueError):
            self.run_job(self.captions)

    def test_no_model_download(self):
        audio = self.root/"empty.wav"
        with wave.open(str(audio),"w") as out:
            out.setparams((1,2,16000,0,"NONE","NONE"))
            out.writeframes(bytes(32000))
        with self.assertRaisesRegex(ValueError,"missing_local_model"):
            self.run_job(audio)

if __name__ == "__main__":
    unittest.main()
