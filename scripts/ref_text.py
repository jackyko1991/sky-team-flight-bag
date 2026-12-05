"""Extract per-page text from reference PDFs (references/*.pdf -> *.txt) with page markers.

The output marks each page as '=== PAGE n ===' (1-based PDF page index, usable as #page=n in links).
"""
import sys
from pathlib import Path

from pypdf import PdfReader

folder = Path(sys.argv[1] if len(sys.argv) > 1 else "references")
for pdf in sorted(folder.glob("*.pdf")):
    reader = PdfReader(pdf)
    parts = []
    for i, page in enumerate(reader.pages, start=1):
        parts.append(f"=== PAGE {i} ===\n{page.extract_text() or ''}\n")
    out = pdf.with_suffix(".txt")
    out.write_text("\n".join(parts), encoding="utf-8")
    print(f"{pdf.name}: {len(reader.pages)} pages -> {out.name}")
