import json
from pathlib import Path

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api", tags=["graph"])

ALLOWED_JURISDICTIONS = {"india", "uk"}
GRAPHS_JSON_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "graphs_json"


@router.get("/graph/{jurisdiction}")
def get_graph(jurisdiction: str):
    key = jurisdiction.strip().lower()
    if key not in ALLOWED_JURISDICTIONS:
        raise HTTPException(status_code=400, detail="Unsupported jurisdiction")
    json_path = GRAPHS_JSON_DIR / f"{key}.json"
    if not json_path.exists():
        raise HTTPException(status_code=404, detail="Graph JSON not exported yet")
    return json.loads(json_path.read_text(encoding="utf-8"))
