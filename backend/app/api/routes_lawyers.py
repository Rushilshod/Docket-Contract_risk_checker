from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel
from app.report_store import _connect, init_db
import os

router = APIRouter()


class BookingRequest(BaseModel):
    lawyer_id: int
    slot_id: int | None = None
    client_name: str
    client_email: str
    report_id: str | None = None
    share_scope: str = "none"
    message: str = ""


@router.get("/api/lawyers")
def list_lawyers(jurisdiction: str | None = None, practice_area: str | None = None):
    init_db()
    with _connect() as conn:
        rows = conn.execute("SELECT * FROM lawyers WHERE active=1").fetchall()
    lawyers = [dict(r) for r in rows]
    result = []
    for lawyer in lawyers:
        jurisdictions = {v.strip() for v in (lawyer.get("jurisdictions") or "").split(",")}
        areas = {v.strip().lower() for v in (lawyer.get("practice_areas") or "").split(",")}
        if jurisdiction and jurisdiction.lower() not in {v.lower() for v in jurisdictions}:
            continue
        if practice_area and practice_area.lower() not in areas:
            continue
        result.append(lawyer)
    return {"lawyers": result}


@router.post("/api/bookings")
def create_booking(req: BookingRequest):
    if req.share_scope not in {"none", "summary", "full"}:
        raise HTTPException(status_code=400, detail="INVALID_SHARE_SCOPE")
    init_db()
    with _connect() as conn:
        exists = conn.execute("SELECT id FROM lawyers WHERE id=? AND active=1", (req.lawyer_id,)).fetchone()
        if not exists:
            raise HTTPException(status_code=404, detail="LAWYER_NOT_FOUND")
        conn.execute(
            "INSERT INTO bookings(lawyer_id,slot_id,client_name,client_email,report_id,share_scope,message,status,created_at) VALUES(?,?,?,?,?,?,?,?,datetime('now'))",
            (req.lawyer_id, req.slot_id, req.client_name, req.client_email, req.report_id, req.share_scope, req.message, "requested"),
        )
    return {"status": "requested", "message": "Request submitted. The lawyer must confirm before it becomes an appointment."}


@router.post("/api/admin/lawyers")
def add_lawyer(payload: dict, x_admin_token: str = Header(default="")):
    if not x_admin_token or x_admin_token != os.getenv("ADMIN_TOKEN", ""):
        raise HTTPException(status_code=401, detail="UNAUTHORIZED")
    init_db()
    fields = (payload.get("name"), payload.get("firm"), payload.get("jurisdictions"), payload.get("practice_areas"), payload.get("languages"), payload.get("enrolment_number"), payload.get("city"), payload.get("email"), payload.get("phone"), payload.get("fee_note"), payload.get("modes"), payload.get("bio"), payload.get("verified_status", "unverified"), payload.get("verified_at"), 1)
    with _connect() as conn:
        cur = conn.execute("INSERT INTO lawyers(name,firm,jurisdictions,practice_areas,languages,enrolment_number,city,email,phone,fee_note,modes,bio,verified_status,verified_at,active) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)", fields)
    return {"id": cur.lastrowid}
