"""
Hybrid GraphRAG retrieval (Section 3/5): combine FAISS vector search with
knowledge-graph traversal so every risk explanation is grounded in real
statute text, not just similarity.
"""
import re
import networkx as nx

from app.graph.build_static_graph import load_statute_text
from app.retrieval import faiss_index

_STATUTE_CACHE: dict[str, dict[str, dict]] = {}


def _get_statute_lookup(jurisdiction: str) -> dict[str, dict]:
    if jurisdiction in _STATUTE_CACHE:
        return _STATUTE_CACHE[jurisdiction]
    try:
        entries = load_statute_text(jurisdiction)
    except FileNotFoundError:
        _STATUTE_CACHE[jurisdiction] = {}
        return {}
    lookup = {entry["node_id"]: entry for entry in entries if entry.get("node_id")}
    _STATUTE_CACHE[jurisdiction] = lookup
    return lookup


def _format_extent(jurisdiction: str, level: str | None) -> str:
    lvl = (level or "").strip().lower()
    if jurisdiction == "india":
        if lvl.startswith("state:"):
            state = lvl.split(":", 1)[1].replace("_", " ").title()
            return f"{state} (State)"
        return "All India (Central)"
    if jurisdiction == "uk":
        return "United Kingdom"
    return jurisdiction.upper()


def _normalize_clause_type_node_id(clause_type_id: str) -> str:
    raw = (clause_type_id or "").strip()
    if raw.startswith("clause_type:"):
        return raw
    slug = re.sub(r"[^a-z0-9]+", "_", raw.lower()).strip("_")
    return f"clause_type:{slug}"


def _hydrate_hit(item: dict, jurisdiction: str, lookup: dict[str, dict]) -> dict | None:
    node_id = item.get("node_id") or item.get("section_id")
    if not node_id:
        return None
    statute = lookup.get(node_id)
    if lookup and statute is None:
        # Never return a node_id that does not exist in the real jurisdiction corpus.
        return None
    if statute is None:
        return None

    text = (statute.get("text_clean") or statute.get("text") or "").strip()
    if not text:
        return None

    return {
        **item,
        "node_id": statute["node_id"],
        "section_id": statute.get("section_id") or statute["node_id"],
        "act": statute.get("act") or "",
        "act_short": statute.get("act_short") or "",
        "extent": _format_extent(jurisdiction, statute.get("level")),
        "kind": statute.get("kind") or "section",
        "title": statute.get("title") or item.get("title") or "",
        "text": text,
        "jurisdiction": jurisdiction,
    }


def retrieve_grounding(
    graph: nx.MultiDiGraph, jurisdiction: str, clause_text: str, clause_type_id: str, top_k: int = 3
) -> list[dict]:
    """
    Walk direct graph links for a clause type, then fall back to vector similarity
    within the same jurisdiction. Graph hits are ranked above vector-only hits,
    and everything returned is already scoped to the requested jurisdiction.
    """
    if graph is None:
        return []

    lookup = _get_statute_lookup(jurisdiction)
    if not lookup:
        return []

    graph_node_id = _normalize_clause_type_node_id(clause_type_id)
    query_for_scoring = f"{clause_type_id.replace('clause_type:', '').replace('_', ' ')} {clause_text}".strip()

    graph_hits: list[dict] = []
    seen_graph_targets: set[str] = set()

    if graph.has_node(graph_node_id):
        for _, target_id, data in graph.out_edges(graph_node_id, data=True):
            edge_type = data.get("type")
            if edge_type not in {"REQUIRES", "INVOKES"}:
                continue

            target_node = graph.nodes.get(target_id)
            if target_node is None:
                continue

            target_jurisdiction = target_node.get("jurisdiction") or jurisdiction
            if target_jurisdiction != jurisdiction:
                continue

            if target_id in seen_graph_targets:
                continue
            seen_graph_targets.add(target_id)

            hydrated = _hydrate_hit(
                {
                    "node_id": target_id,
                    "section_id": target_node.get("section_id") or target_id,
                    "title": target_node.get("title") or (target_node.get("attrs") or {}).get("title"),
                    "source": "graph",
                    "edge_type": edge_type,
                },
                jurisdiction,
                lookup,
            )
            if hydrated is None:
                continue

            rel_score = faiss_index._lexical_similarity(
                query_for_scoring,
                hydrated["text"],
                title=hydrated["title"],
                kind=hydrated.get("kind", "section"),
            )
            if rel_score <= 0.08:
                continue
            hydrated["score"] = 1.0 + rel_score
            graph_hits.append(hydrated)

    vector_hits: list[dict] = []
    try:
        vector_hits = faiss_index.search(jurisdiction, query_for_scoring, top_k=max(top_k * 2, 6))
    except (NotImplementedError, AttributeError):
        vector_hits = []
    except Exception:
        vector_hits = []

    normalized_vector_hits: list[dict] = []
    for hit in vector_hits:
        item = dict(hit)
        if "node_id" not in item and "section_id" in item:
            item["node_id"] = item["section_id"]
        item.setdefault("jurisdiction", jurisdiction)
        item.setdefault("source", "vector")
        item.setdefault("score", 0.0)
        hydrated = _hydrate_hit(item, jurisdiction, lookup)
        if hydrated is not None:
            normalized_vector_hits.append(hydrated)

    combined: dict[str, dict] = {}
    for hit in graph_hits + normalized_vector_hits:
        key = hit.get("node_id") or hit.get("section_id") or hit.get("id")
        if not key:
            continue
        existing = combined.get(key)
        if existing is None:
            combined[key] = hit
            continue
        if hit.get("source") == "graph" and existing.get("source") != "graph":
            combined[key] = hit
        elif hit.get("source") == existing.get("source"):
            combined[key] = hit if float(hit.get("score", 0.0)) > float(existing.get("score", 0.0)) else existing

    ranked = sorted(
        combined.values(),
        key=lambda item: (
            0 if item.get("source") == "graph" else 1,
            -float(item.get("score") or 0.0),
        ),
    )

    return ranked[:top_k]


def retrieve_vector_only(jurisdiction: str, clause_text: str, top_k: int = 3) -> list[dict]:
    """Vector-only baseline, used by the ablation test (Section 6)."""
    return faiss_index.search(jurisdiction, clause_text, top_k=top_k)
