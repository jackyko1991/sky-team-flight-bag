"""Turn a YouTube auto-caption .vtt into plain text: strips timing/markup and the rolling duplicate lines.

Keeps a [mm:ss] marker roughly every 30 s so passages can be found in the video.
"""
import re
import sys
from pathlib import Path

src = Path(sys.argv[1])
out_lines: list[str] = []
last = ""
next_mark = 0
for block in src.read_text(encoding="utf-8").split("\n\n"):
    m = re.search(r"(\d+):(\d+):(\d+)\.\d+ -->", block)
    if not m:
        continue
    secs = int(m[1]) * 3600 + int(m[2]) * 60 + int(m[3])
    for line in block.splitlines():
        if "-->" in line or not line.strip():
            continue
        text = re.sub(r"<[^>]+>", "", line).strip()
        if text and text != last:
            if secs >= next_mark:
                out_lines.append(f"\n[{secs // 60:02d}:{secs % 60:02d}]")
                next_mark = secs + 30
            out_lines.append(text)
            last = text
dest = src.with_suffix(".txt")
dest.write_text(" ".join(out_lines).replace(" \n", "\n").strip() + "\n", encoding="utf-8")
print(f"{src.name} -> {dest.name}: {dest.stat().st_size} bytes")
