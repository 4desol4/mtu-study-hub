import uuid
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .. import catalog
from ..db import get_db
from ..models import PastQuestion
from ..schemas import CatalogOut, PastQuestionBase, PastQuestionList, PastQuestionOut
from ..security import write_rate_limit

router = APIRouter(prefix="/api", tags=["past-questions"])

DB = Annotated[Session, Depends(get_db)]
CHUNK = 64 * 1024


def pq_out(request: Request, p: PastQuestion, include_status: bool = False) -> PastQuestionOut:
    if p.file_name:
        url = str(request.url_for("download_past_question", pq_id=p.id))
    else:
        url = p.external_url
    return PastQuestionOut(
        id=p.id, level=p.level, college=p.college, department=p.department, program=p.program,
        code=p.code, title=p.title, session=p.session, semester=p.semester, url=url,
        sample=p.is_sample, status=p.status if include_status else None)


def _public_conditions(request: Request) -> list:
    conds = [PastQuestion.status == "approved"]
    if not request.app.state.settings.show_samples:
        conds.append(PastQuestion.is_sample.is_(False))
    return conds


@router.get("/catalog", response_model=CatalogOut)
def get_catalog():
    """Levels, semesters and the college > department > program tree used by the filter dropdowns."""
    return CatalogOut(levels=catalog.levels(), semesters=catalog.SEMESTERS, colleges=catalog.colleges())


@router.get("/past-questions", response_model=PastQuestionList)
def list_past_questions(
    request: Request, db: DB,
    level: Annotated[str | None, Query(max_length=3)] = None,
    college: Annotated[str | None, Query(max_length=8)] = None,
    department: Annotated[str | None, Query(max_length=80)] = None,
    program: Annotated[str | None, Query(max_length=120)] = None,
    q: Annotated[str | None, Query(max_length=100, description="matches course code or title")] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    conds = _public_conditions(request)
    for col, val in ((PastQuestion.level, level), (PastQuestion.college, college),
                     (PastQuestion.department, department), (PastQuestion.program, program)):
        if val:
            conds.append(col == val)
    if q and q.strip():
        term = q.strip().lower()
        conds.append((func.lower(PastQuestion.code) + " " + func.lower(PastQuestion.title))
                     .contains(term, autoescape=True))

    total = db.scalar(select(func.count()).select_from(PastQuestion).where(*conds)) or 0
    rows = db.scalars(select(PastQuestion).where(*conds)
                      .order_by(PastQuestion.level, PastQuestion.code, PastQuestion.id)
                      .limit(limit).offset(offset)).all()
    return PastQuestionList(items=[pq_out(request, p) for p in rows], total=total, limit=limit, offset=offset)


@router.get("/past-questions/{pq_id}/file", name="download_past_question")
def download_past_question(pq_id: int, request: Request, db: DB):
    p = db.get(PastQuestion, pq_id)
    if p is None or p.status != "approved" or not p.file_name:
        raise HTTPException(404, "File not found.")
    path = request.app.state.settings.upload_dir / Path(p.file_name).name  # .name blocks path tricks
    if not path.is_file():
        raise HTTPException(404, "File not found.")
    return FileResponse(
        path, media_type="application/pdf", filename=f"{p.code.replace(' ', '')}-{p.session.replace('/', '-')}.pdf",
        content_disposition_type="inline",
        headers={"X-Content-Type-Options": "nosniff",
                 "Content-Security-Policy": "default-src 'none'; sandbox"})


def _save_pdf(upload: UploadFile, dest_dir: Path, max_bytes: int) -> str:
    """Stream the upload to disk with a size cap; verify it really is a PDF. Returns stored file name."""
    head = upload.file.read(5)
    if head != b"%PDF-":  # check the file's real content, not the name or the browser's claimed type
        raise HTTPException(415, "Only PDF files are accepted.")
    dest_dir.mkdir(parents=True, exist_ok=True)
    name = f"{uuid.uuid4().hex}.pdf"  # random name: nothing from the user ever reaches the file system
    path = dest_dir / name
    size = len(head)
    try:
        with open(path, "wb") as out:
            out.write(head)
            while chunk := upload.file.read(CHUNK):
                size += len(chunk)
                if size > max_bytes:
                    raise HTTPException(413, f"File is too large (limit {max_bytes // (1024 * 1024)} MB).")
                out.write(chunk)
    except BaseException:
        path.unlink(missing_ok=True)
        raise
    return name


@router.post("/past-questions", response_model=PastQuestionOut, status_code=201,
             dependencies=[Depends(write_rate_limit)])
def upload_past_question(
    request: Request, db: DB,
    file: Annotated[UploadFile, File(description="PDF, up to MAX_UPLOAD_MB")],
    level: Annotated[str, Form()], college: Annotated[str, Form()], department: Annotated[str, Form()],
    program: Annotated[str, Form()], code: Annotated[str, Form()], title: Annotated[str, Form()],
    session: Annotated[str, Form()], semester: Annotated[str, Form()],
):
    """Students upload a paper. It stays hidden ('pending') until an admin approves it."""
    try:  # reuse the schema's rules (levels, code format, session years, ...)
        meta = PastQuestionBase(level=level, college=college, department=department, program=program,
                                code=code, title=title, session=session, semester=semester)
    except ValidationError as e:
        raise RequestValidationError(e.errors(include_url=False, include_context=False, include_input=False))
    err = catalog.validate_academic_path(meta.college, meta.department, meta.program)
    if err:
        raise HTTPException(422, err)

    settings = request.app.state.settings
    stored = _save_pdf(file, settings.upload_dir, settings.max_upload_bytes)
    pq = PastQuestion(**meta.model_dump(), file_name=stored, status="pending")
    try:
        db.add(pq)
        db.commit()
    except BaseException:
        (settings.upload_dir / stored).unlink(missing_ok=True)
        raise
    db.refresh(pq)
    return pq_out(request, pq, include_status=True)
