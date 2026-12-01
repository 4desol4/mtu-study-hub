from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Post(Base):
    __tablename__ = "posts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    cat: Mapped[str] = mapped_column(String(32), index=True)
    title: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(String(1000))
    author: Mapped[str] = mapped_column(String(30), default="Anonymous")
    event_date: Mapped[str] = mapped_column(String(10), default="")  # 'YYYY-MM-DD' or ''
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    # Denormalised counters so sorting by "helpful" / "replies" is a plain ORDER BY.
    helpful: Mapped[int] = mapped_column(Integer, default=0)
    reply_count: Mapped[int] = mapped_column(Integer, default=0)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)

    replies: Mapped[list["Reply"]] = relationship(
        back_populates="post", cascade="all, delete-orphan", order_by="Reply.created_at, Reply.id")
    votes: Mapped[list["HelpfulVote"]] = relationship(cascade="all, delete-orphan")


class Reply(Base):
    __tablename__ = "replies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), index=True)
    author: Mapped[str] = mapped_column(String(30), default="Anonymous")
    body: Mapped[str] = mapped_column(String(600))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    post: Mapped[Post] = relationship(back_populates="replies")


class HelpfulVote(Base):
    """One 'Helpful' per anonymous client per post (client_id comes from the X-Client-Id header)."""
    __tablename__ = "helpful_votes"
    __table_args__ = (UniqueConstraint("post_id", "client_id", name="uq_vote_post_client"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    post_id: Mapped[int] = mapped_column(ForeignKey("posts.id", ondelete="CASCADE"), index=True)
    client_id: Mapped[str] = mapped_column(String(64))


class PastQuestion(Base):
    __tablename__ = "past_questions"
    __table_args__ = (Index("ix_pq_filter", "status", "level", "college", "department"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    level: Mapped[str] = mapped_column(String(3))
    college: Mapped[str] = mapped_column(String(8))
    department: Mapped[str] = mapped_column(String(80))
    program: Mapped[str] = mapped_column(String(120))
    code: Mapped[str] = mapped_column(String(16))
    title: Mapped[str] = mapped_column(String(120))
    session: Mapped[str] = mapped_column(String(9))   # '2023/2024'
    semester: Mapped[str] = mapped_column(String(6))  # 'First' | 'Second'
    external_url: Mapped[str] = mapped_column(String(500), default="")
    file_name: Mapped[str] = mapped_column(String(64), default="")  # stored name inside UPLOAD_DIR
    # 'pending' = uploaded by a student, waiting for an admin; 'approved' = public.
    status: Mapped[str] = mapped_column(String(10), default="pending", index=True)
    is_sample: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
