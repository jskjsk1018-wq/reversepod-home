#!/usr/bin/env python3
"""naekadang_index.src.html -> docs/index.html (루트) / docs/naekadang-ai/index.html (../ 경로)"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent
src = (root / "naekadang_index.src.html").read_text(encoding="utf-8")
prefixes = r"(?:assets/|apk/|pc/|latest\.json|all-welfare/|law/|puppy-village/)"
sub = re.sub(r'(href|src)="(' + prefixes + r')', r'\1="../\2', src)
sub = re.sub(r'(content=")(' + prefixes + r')', r'\1../\2', sub)
(root / "docs/index.html").write_text(src, encoding="utf-8")
(root / "docs/naekadang-ai/index.html").write_text(sub, encoding="utf-8")
print("built: docs/index.html, docs/naekadang-ai/index.html")
