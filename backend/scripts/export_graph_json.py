"""Offline script to export trusted local .gpickle statute graphs to JSON.

Requires networkx>=3.0 (pinned for reproducible spring_layout 3D coordinates).
Never load pickle files from untrusted user input or HTTP requests.
"""

from __future__ import annotations

import json
import math
import pickle
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import networkx as nx

ALLOWED_JURISDICTIONS = ("india", "uk")
BASE_DIR = Path(__file__).resolve().parent.parent
GRAPHS_DIR = BASE_DIR / "data" / "graphs"
OUTPUT_DIR = BASE_DIR / "data" / "graphs_json"


def _act_seed_center(act: str, index: int, total: int) -> tuple[float, float, float]:
    """Place nodes of the same Act near a deterministic centre on a sphere."""
    if total <= 1:
        return (0.0, 0.0, 0.0)
    angle = (2.0 * math.pi * index) / max(total, 1)
    z = ((index % 5) - 2) * 0.25
    return (0.6 * math.cos(angle), 0.6 * math.sin(angle), z)


def _normalize_positions(pos: dict[Any, Any]) -> dict[Any, tuple[float, float, float]]:
    if not pos:
        return {}
    max_norm = 0.0
    for coords in pos.values():
        x, y, z = float(coords[0]), float(coords[1]), float(coords[2])
        norm = math.sqrt(x * x + y * y + z * z)
        if norm > max_norm:
            max_norm = norm
    scale = max_norm if max_norm > 1e-9 else 1.0
    return {
        node: (
            round(float(coords[0]) / scale, 5),
            round(float(coords[1]) / scale, 5),
            round(float(coords[2]) / scale, 5),
        )
        for node, coords in pos.items()
    }


def export_graph_data(graph: nx.Graph, jurisdiction: str) -> dict[str, Any]:
    """Convert a NetworkX graph to the JSON payload expected by the frontend."""
    acts = sorted({str(data.get("act") or data.get("act_name") or "UNKNOWN") for _, data in graph.nodes(data=True)})
    act_index = {act: idx for idx, act in enumerate(acts)}

    init_pos: dict[Any, tuple[float, float, float]] = {}
    for idx, (node_id, data) in enumerate(graph.nodes(data=True)):
        act = str(data.get("act") or data.get("act_name") or "UNKNOWN")
        cx, cy, cz = _act_seed_center(act, act_index.get(act, 0), len(acts))
        jitter = ((idx % 7) - 3) * 0.02
        init_pos[node_id] = (cx + jitter, cy - jitter, cz + jitter * 0.5)

    if graph.number_of_nodes() > 0:
        raw_pos = nx.spring_layout(graph, dim=3, seed=7, pos=init_pos, iterations=35)
        norm_pos = _normalize_positions(raw_pos)
    else:
        norm_pos = {}

    nodes = []
    isolated_count = 0
    for node_id, data in graph.nodes(data=True):
        degree = int(graph.degree(node_id))
        if degree == 0:
            isolated_count += 1
        x, y, z = norm_pos.get(node_id, (0.0, 0.0, 0.0))
        nodes.append(
            {
                "id": str(node_id),
                "type": str(data.get("type") or data.get("kind") or "statute"),
                "label": str(data.get("label") or data.get("title") or node_id),
                "act": str(data.get("act") or ""),
                "act_name": str(data.get("act_name") or data.get("act") or "Unknown Act"),
                "kind": str(data.get("kind") or data.get("type") or "statute"),
                "section": str(data.get("section") or ""),
                "text": str(data.get("text") or data.get("excerpt") or ""),
                "degree": degree,
                "x": x,
                "y": y,
                "z": z,
            }
        )

    edges = []
    edges_by_type: Counter[str] = Counter()
    for source, target, data in graph.edges(data=True):
        edge_type = str(data.get("type") or data.get("relation") or "REFERENCES")
        edges_by_type[edge_type] += 1
        edges.append(
            {
                "s": str(source),
                "t": str(target),
                "type": edge_type,
                "verified": bool(data.get("verified", False)),
            }
        )

    return {
        "jurisdiction": jurisdiction,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "stats": {
            "nodes": len(nodes),
            "edges": len(edges),
            "edges_by_type": dict(edges_by_type),
            "isolated": isolated_count,
        },
        "nodes": nodes,
        "edges": edges,
    }


def export_jurisdiction(jurisdiction: str) -> Path:
    if jurisdiction not in ALLOWED_JURISDICTIONS:
        raise ValueError(f"Unsupported jurisdiction: {jurisdiction}")
    gpickle_path = GRAPHS_DIR / f"{jurisdiction}.gpickle"
    if not gpickle_path.exists():
        raise FileNotFoundError(f"Graph file not found: {gpickle_path}")
    with gpickle_path.open("rb") as handle:
        graph = pickle.load(handle)
    payload = export_graph_data(graph, jurisdiction)
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUTPUT_DIR / f"{jurisdiction}.json"
    out_path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
    return out_path


def main() -> None:
    for jurisdiction in ALLOWED_JURISDICTIONS:
        gpickle_path = GRAPHS_DIR / f"{jurisdiction}.gpickle"
        if gpickle_path.exists():
            out_path = export_jurisdiction(jurisdiction)
            print(f"Exported {jurisdiction} -> {out_path}")


if __name__ == "__main__":
    main()
