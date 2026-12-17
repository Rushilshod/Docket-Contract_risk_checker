from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes_check import router as check_router
from app.api.routes_draft import router as draft_router
from app.api.routes_chat import router as chat_router
from app.api.routes_export import router as export_router
from app.api.routes_graph import router as graph_router
from app.api.routes_lawyers import router as lawyers_router
from app.report_store import init_db

app = FastAPI(title="Docket — Contract Risk Checker API")

# TODO(engineer): lock this down before anything beyond local dev.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(check_router)
app.include_router(draft_router)
app.include_router(chat_router)
app.include_router(export_router)
app.include_router(graph_router)
app.include_router(lawyers_router)
init_db()


@app.get("/api/health")
def health():
    return {"status": "ok"}
