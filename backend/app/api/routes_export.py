import io
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from docx import Document

router = APIRouter()


class ExportRequest(BaseModel):
    draft_id: str
    format: str
    draft_text: str
    acknowledged: bool = False


@router.post("/api/draft/export")
def export_draft(req: ExportRequest):
    if not req.acknowledged:
        raise HTTPException(status_code=400, detail="LAWYER_REVIEW_ACKNOWLEDGEMENT_REQUIRED")
    if req.format not in {"docx", "pdf"}:
        raise HTTPException(status_code=400, detail="UNSUPPORTED_EXPORT_FORMAT")

    if req.format == "docx":
        document = Document()
        section = document.sections[0]
        section.top_margin = section.bottom_margin = section.left_margin = section.right_margin = 914400
        document.add_paragraph("DRAFT: for lawyer review", style="Heading 1")
        document.add_paragraph(f"Draft ID: {req.draft_id}")
        for block in req.draft_text.split("\n\n"):
            document.add_paragraph(block)
        document.add_paragraph("Not legal advice. Have a lawyer review this draft before signing.")
        stream = io.BytesIO()
        document.save(stream)
        stream.seek(0)
        return StreamingResponse(stream, media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document", headers={"Content-Disposition": f"attachment; filename={req.draft_id}.docx"})

    try:
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
    except Exception:
        raise HTTPException(status_code=501, detail="PDF_EXPORT_DEPENDENCY_NOT_INSTALLED")

    stream = io.BytesIO()
    doc = SimpleDocTemplate(stream, pagesize=A4, rightMargin=72, leftMargin=72, topMargin=72, bottomMargin=72)
    styles = getSampleStyleSheet()
    story = [Paragraph("DRAFT: for lawyer review", styles["Title"]), Paragraph(f"Draft ID: {req.draft_id}", styles["Normal"]), Spacer(1, 12)]
    for block in req.draft_text.split("\n\n"):
        story.append(Paragraph(block.replace("&", "&amp;").replace("<", "&lt;"), styles["BodyText"]))
        story.append(Spacer(1, 8))
    story.append(Paragraph("Not legal advice. Have a lawyer review this draft before signing.", styles["Normal"]))
    doc.build(story)
    stream.seek(0)
    return StreamingResponse(stream, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename={req.draft_id}.pdf"})
