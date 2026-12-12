"""
Stage 1b — Segmentation: split raw contract text into individual clauses.

Section 3: rule-based heading/section detection with spaCy sentence
boundaries doing the fine-grained split inside each section.
"""
import re
from dataclasses import dataclass
from typing import List


@dataclass
class RawClause:
    index: int
    heading: str | None
    text: str
    start_char: int
    end_char: int


def detect_section_headings(raw_text: str) -> List[tuple[int, str]]:
    """Very conservative heading detection for the minimal runtime pipeline."""
    pattern = re.compile(r"(?im)^(?:\d+[.)]\s*)?(?:ARTICLE|SECTION|CLAUSE|PART)\s*[IVXLC0-9.-]*\s*[:\-–—]?\s*[A-Z][A-Za-z0-9 &/()'-]*$")
    matches: list[tuple[int, str]] = []
    for match in pattern.finditer(raw_text):
        matches.append((match.start(), match.group(0).strip()))
    return matches


def segment_into_clauses(raw_text: str) -> List[RawClause]:
    """Split contract text into logical clause blocks, avoiding fragmented sentence-level noise."""
    text = (raw_text or "").strip()
    if not text:
        return []

    chunks: list[str] = []
    # Prefer blank-line paragraph blocks when present; merge short heading-only lines
    # (e.g. "1. CONFIDENTIALITY") with their following paragraph so headings do not
    # become duplicate cards.
    if "\n\n" in text or "\r\n\r\n" in text:
        raw_blocks = [re.sub(r"\s*\n\s*", " ", b).strip() for b in re.split(r"\r?\n\s*\r?\n", text) if b.strip()]
    elif "\n" in text:
        raw_blocks = [p.strip() for p in text.splitlines() if p.strip()]
    else:
        raw_blocks = [s.strip() for s in re.split(r"(?<=[.])\s+(?=[A-Z0-9])", text) if s.strip()]

    pending_heading: str | None = None
    for block in raw_blocks:
        words = block.split()
        is_heading_only = len(words) <= 6 and not block.endswith(".") and (
            bool(re.match(r"^(?:\d+[.)]\s*)?[A-Z][A-Za-z0-9 &/()'-]+:?$", block))
        )
        if is_heading_only:
            pending_heading = f"{pending_heading} {block}".strip() if pending_heading else block
            continue
        if pending_heading:
            chunks.append(f"{pending_heading} — {block}")
            pending_heading = None
        else:
            chunks.append(block)

    if pending_heading:
        chunks.append(pending_heading)

    if not chunks:
        chunks = [text]

    clauses: list[RawClause] = []
    cursor = 0
    for idx, chunk in enumerate(chunks):
        start = raw_text.find(chunk[:40], cursor)
        if start == -1:
            start = cursor
        end = min(len(raw_text), start + len(chunk))
        cursor = end
        clauses.append(
            RawClause(
                index=idx,
                heading=None,
                text=chunk,
                start_char=start,
                end_char=end,
            )
        )
    return clauses
