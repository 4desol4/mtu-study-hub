"""Moderation endpoints. Every route needs the X-Admin-Key header (see ADMIN_KEY in .env)."""
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from .. import catalog
from ..db import get_db
from ..models import PastQuestion, Post, Reply
from ..schemas import PastQuestionAdminCreate, PastQuestionList, PastQuestionOut
from ..security import require_admin
from .past_questions import pq_out

router = APIRouter(prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)])

DB = Annotated[Session, Depends(get_db)]


@router.get("/past-questions", response_model=PastQuestionList)
def list_all(request: Request, db: DB,
             status: Literal["pending", "approved", "all"] = "pending",
             limit: Annotated[int, Query(ge=1, le=500)] = 100,
             offset: Annotated[int, Query(ge=0)] = 0):
    conds = [] if status == "all" else [PastQuestion.status == status]
    total = db.scalar(select(func.count()).select_from(PastQuestion).where(*conds)) or 0
    rows = db.scalars(select(PastQuestion).where(*conds).order_by(PastQuestion.created_at.desc())
                      .limit(limit).offset(offset)).all()
    return PastQuestionList(items=[pq_out(request, p, include_status=True) for p in rows],
                            total=total, limit=limit, offset=offset)


@router.post("/past-questions", response_model=PastQuestionOut, status_code=201)
def create(request: Request, data: PastQuestionAdminCreate, db: DB):
    """Add a paper directly (published immediately). `url` may be empty: shows 'File not added yet'."""
    err = catalog.validate_academic_path(data.college, data.department, data.program)
    if err:
        raise HTTPException(422, err)
    fields = data.model_dump(exclude={"url"})
    pq = PastQuestion(**fields, external_url=data.url, status="approved")
    db.add(pq)
    db.commit()
    db.refresh(pq)
    return pq_out(request, pq, include_status=True)


@router.post("/past-questions/{pq_id}/approve", response_model=PastQuestionOut)
def approve(pq_id: int, request: Request, db: DB):
    pq = db.get(PastQuestion, pq_id)
    if pq is None:
        raise HTTPException(404, "Past question not found.")
    pq.status = "approved"
    db.commit()
    return pq_out(request, pq, include_status=True)


@router.delete("/past-questions/{pq_id}", status_code=204)
def delete_past_question(pq_id: int, request: Request, db: DB):
    pq = db.get(PastQuestion, pq_id)
    if pq is None:
        raise HTTPException(404, "Past question not found.")
    if pq.file_name:
        from pathlib import Path
        (request.app.state.settings.upload_dir / Path(pq.file_name).name).unlink(missing_ok=True)
    db.delete(pq)
    db.commit()
    return Response(status_code=204)


@router.delete("/posts/{post_id}", status_code=204)
def delete_post(post_id: int, db: DB):
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(404, "Post not found.")
    db.delete(post)  # replies and votes go with it
    db.commit()
    return Response(status_code=204)


@router.delete("/replies/{reply_id}", status_code=204)
def delete_reply(reply_id: int, db: DB):
    reply = db.get(Reply, reply_id)
    if reply is None:
        raise HTTPException(404, "Reply not found.")
    db.execute(update(Post).where(Post.id == reply.post_id, Post.reply_count > 0)
               .values(reply_count=Post.reply_count - 1))
    db.delete(reply)
    db.commit()
    return Response(status_code=204)
