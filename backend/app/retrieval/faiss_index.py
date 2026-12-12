"""
Per-jurisdiction FAISS retrieval (Section 4/5). One index per jurisdiction,
never one merged index with metadata filtering — same isolation-by-
construction reasoning as the graph layer.
"""
import importlib
import json
import math
import os
import re
from pathlib import Path

try:
    import faiss  # type: ignore
except Exception:  # pragma: no cover - optional dependency in local fallback mode
    faiss = None

try:
    import numpy as np  # type: ignore
except Exception:  # pragma: no cover - fallback mode does not require it
    np = None

SentenceTransformer = None

from app.config import FAISS_DIR, JURISDICTIONS, SENTENCE_EMBEDDING_MODEL
from app.graph.build_static_graph import load_statute_text

_MODEL_CACHE: dict[str, SentenceTransformer] = {}
_INDEX_CACHE: dict[tuple[str, str], tuple[object, list[dict]]] = {}


def _get_model():
    global SentenceTransformer
    if os.environ.get("Docket_ENABLE_EMBEDDINGS", "0").lower() not in {"1", "true", "yes", "on"}:
        return None

    if SentenceTransformer is None:
        try:
            module = importlib.import_module("sentence_transformers")
            SentenceTransformer = getattr(module, "SentenceTransformer", None)
        except Exception:
            SentenceTransformer = None
    if SentenceTransformer is None:
        return None
    try:
        model = _MODEL_CACHE.get(SENTENCE_EMBEDDING_MODEL)
        if model is None:
            model = SentenceTransformer(SENTENCE_EMBEDDING_MODEL)
            _MODEL_CACHE[SENTENCE_EMBEDDING_MODEL] = model
        return model
    except Exception:
        return None


_STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "from", "are", "was", "were",
    "shall", "may", "not", "any", "all", "such", "under", "into", "upon", "have",
    "has", "had", "will", "would", "can", "could", "been", "being", "their", "they",
    "them", "which", "who", "whom", "whose", "where", "when", "what", "how", "other",
    "party", "parties", "agreement", "contract", "clause", "section", "act",
}


def _tokenize(text: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", (text or "").lower()) if len(t) > 2 and t not in _STOPWORDS]


def _lexical_similarity(
    query: str,
    text: str,
    title: str = "",
    kind: str = "section",
    *,
    t_terms: set[str] | None = None,
    t_len: int | None = None,
    title_terms: set[str] | None = None,
) -> float:
    q_terms = set(_tokenize(query))
    if not q_terms:
        return 0.0
    if t_terms is None or t_len is None:
        t_tokens = _tokenize(text)
        t_len = len(t_tokens)
        t_terms = set(t_tokens)
    if not t_terms:
        return 0.0
    overlap = len(q_terms & t_terms)
    if overlap == 0:
        return 0.0

    # Length-normalized score so huge schedules do not outrank concise substantive sections.
    recall = overlap / len(q_terms)
    length_norm = 1.0 / (1.0 + math.log1p(t_len / 80.0))
    resolved_title_terms = title_terms if title_terms is not None else set(_tokenize(title))
    title_bonus = 0.35 * (len(q_terms & resolved_title_terms) / len(q_terms)) if resolved_title_terms else 0.0

    score = recall * length_norm + title_bonus
    lowered_title = (title or "").lower()
    if lowered_title.startswith(("short title", "extent", "commencement", "definitions", "interpretation")):
        score *= 0.45
    if kind == "schedule":
        score *= 0.6
    return score


def build_index_for_jurisdiction(jurisdiction: str, statute_sections: list[dict]) -> Path:
    """Build a per-jurisdiction FAISS index and a matching metadata sidecar."""
    FAISS_DIR.mkdir(parents=True, exist_ok=True)
    index_path = FAISS_DIR / f"{jurisdiction}.index"
    metadata_path = FAISS_DIR / f"{jurisdiction}.metadata.json"

    sections = [
        section for section in statute_sections if section.get("jurisdiction") == jurisdiction
    ]
    if not sections:
        return index_path

    metadata = []
    texts: list[str] = []
    for section in sections:
        clean_text = str(section.get("text_clean") or section.get("text") or "").strip()
        title = str(section.get("title") or "").strip()
        text_blob = f"{title}\n{clean_text}".strip() if title and not clean_text.lower().startswith(title.lower()) else (clean_text or title)
        if not text_blob:
            continue
        metadata.append(
            {
                "node_id": section.get("node_id") or section.get("section_id"),
                "section_id": section.get("section_id") or section.get("node_id"),
                "title": title,
                "act": section.get("act") or "",
                "act_short": section.get("act_short") or "",
                "level": section.get("level") or "",
                "kind": section.get("kind") or "section",
                "text": clean_text or title,
                "jurisdiction": jurisdiction,
            }
        )
        texts.append(text_blob)

    if not texts:
        with open(metadata_path, "w", encoding="utf-8") as f:
            json.dump([], f)
        return index_path

    model = _get_model()
    if model is not None and faiss is not None and np is not None:
        embeddings = model.encode(texts, convert_to_numpy=True, normalize_embeddings=True)
        embeddings = np.asarray(embeddings, dtype="float32")
        index = faiss.IndexFlatIP(embeddings.shape[1])
        index.add(embeddings)
        faiss.write_index(index, str(index_path))
    else:
        # Keep the metadata sidecar even when the embedding model is unavailable;
        # the search function can still do a deterministic lexical fallback.
        index_path.touch(exist_ok=True)

    with open(metadata_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f)

    _INDEX_CACHE.pop((jurisdiction, str(FAISS_DIR)), None)
    return index_path


def load_index_for_jurisdiction(jurisdiction: str):
    """Load the index and metadata for one jurisdiction only."""
    if jurisdiction not in JURISDICTIONS:
        return None, []

    cache_key = (jurisdiction, str(FAISS_DIR))
    if cache_key in _INDEX_CACHE:
        return _INDEX_CACHE[cache_key]

    index_path = FAISS_DIR / f"{jurisdiction}.index"
    metadata_path = FAISS_DIR / f"{jurisdiction}.metadata.json"

    if metadata_path.exists():
        with open(metadata_path, "r", encoding="utf-8") as f:
            metadata = json.load(f)
    else:
        try:
            sections = load_statute_text(jurisdiction)
        except FileNotFoundError:
            return None, []
        build_index_for_jurisdiction(jurisdiction, sections)
        with open(metadata_path, "r", encoding="utf-8") as f:
            metadata = json.load(f)

    for item in metadata:
        if "_t_terms" not in item:
            toks = _tokenize(item.get("text", ""))
            item["_t_len"] = len(toks)
            item["_t_terms"] = set(toks)
            item["_title_terms"] = set(_tokenize(item.get("title", "")))

    if not index_path.exists() or faiss is None:
        _INDEX_CACHE[cache_key] = (None, metadata)
        return None, metadata

    try:
        index = faiss.read_index(str(index_path))
    except Exception:
        index = None

    _INDEX_CACHE[cache_key] = (index, metadata)
    return index, metadata


def search(jurisdiction: str, query_text: str, top_k: int = 5) -> list[dict]:
    """Embed the query and return the top-k matches for this jurisdiction."""
    if not query_text or jurisdiction not in JURISDICTIONS:
        return []

    index, metadata = load_index_for_jurisdiction(jurisdiction)
    if not metadata:
        return []

    model = _get_model()
    if model is not None and index is not None and faiss is not None and np is not None:
        query_vector = model.encode([query_text], convert_to_numpy=True, normalize_embeddings=True)
        query_vector = np.asarray(query_vector, dtype="float32")
        k = min(top_k, len(metadata))
        scores, indices = index.search(query_vector, k)
        results = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(metadata):
                continue
            item = dict(metadata[int(idx)])
            item["score"] = float(score)
            item.setdefault("jurisdiction", jurisdiction)
            results.append(item)
        return results

    ranked = []
    for item in metadata:
        score = _lexical_similarity(
            query_text,
            item.get("text", ""),
            title=item.get("title", ""),
            kind=item.get("kind", "section"),
            t_terms=item.get("_t_terms"),
            t_len=item.get("_t_len"),
            title_terms=item.get("_title_terms"),
        )
        if score <= 0.12:
            continue
        cleaned = {k: v for k, v in item.items() if not k.startswith("_")}
        ranked.append({**cleaned, "score": float(score), "jurisdiction": jurisdiction})
    ranked.sort(key=lambda hit: hit["score"], reverse=True)
    return ranked[:top_k]
