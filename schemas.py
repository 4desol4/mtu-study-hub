"""Request/response models. Response field names match what the frontend JS already uses
(cat, title, body, author, time, helpful, eventDate, replies, ...), so swapping localStorage
for API calls needs no renaming."""
import re
from datetime import date, datetime, timezone
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

from . import catalog

Title120 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Body1000 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]
Body600 = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=600)]


def to_ms(dt: datetime) -> int:
    if dt.tzinfo is None:  # SQLite returns naive datetimes; we always store UTC
        dt = dt.replace(tzinfo=timezone.utc)
    return int(dt.timestamp() * 1000)


# ---------- discussion ----------
class PostCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True, extra="forbid")

    cat: str
    title: Title120
    body: Body1000
    author: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] = ""
    event_date: str | None = Field(default="", alias="eventDate")

    @field_validator("cat")
    @classmethod
    def _cat(cls, v: str) -> str:
        if v not in catalog.CATEGORY_IDS:
            raise ValueError(f"cat must be one of: {', '.join(sorted(catalog.CATEGORY_IDS))}")
        return v

    @field_validator("event_date")
    @classmethod
    def _date(cls, v: str | None) -> str:
        v = (v or "").strip()
        if v:
            try:
                date.fromisoformat(v)
            except ValueError:
                raise ValueError("eventDate must be a date like 2026-12-12")
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", v):
                raise ValueError("eventDate must be a date like 2026-12-12")
        return v


class ReplyCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: Body600
    author: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] = ""


class ReplyOut(BaseModel):
    id: int
    author: str
    time: int
    body: str


class PostOut(BaseModel):
    id: int
    cat: str
    title: str
    body: str
    author: str
    time: int
    helpful: int
    eventDate: str
    replyCount: int
    replies: list[ReplyOut]
    likedByMe: bool = False
    sample: bool = False


class PostList(BaseModel):
    items: list[PostOut]
    total: int
    limit: int
    offset: int


class CategoryOut(BaseModel):
    id: str
    name: str
    desc: str
    count: int


class CategoryList(BaseModel):
    total: int
    categories: list[CategoryOut]


class HelpfulOut(BaseModel):
    helpful: int
    likedByMe: bool


# ---------- past questions ----------
Level = Literal["100", "200", "300", "400", "500"]
Semester = Literal["First", "Second"]
Session = Annotated[str, StringConstraints(pattern=r"^\d{4}/\d{4}$")]


class PastQuestionBase(BaseModel):
    model_config = ConfigDict(extra="forbid")

    level: Level
    college: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=8)]
    department: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    program: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    code: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=16,
                                           pattern=r"^[A-Za-z]{2,5} ?\d{3}$")]
    title: Title120
    session: Session
    semester: Semester

    @field_validator("code")
    @classmethod
    def _norm_code(cls, v: str) -> str:
        v = v.upper().replace(" ", "")
        return v[:-3] + " " + v[-3:]  # 'csc201' -> 'CSC 201'

    @field_validator("session")
    @classmethod
    def _session(cls, v: str) -> str:
        a, b = (int(x) for x in v.split("/"))
        if b != a + 1:
            raise ValueError("session must be consecutive years, like 2023/2024")
        return v


class PastQuestionAdminCreate(PastQuestionBase):
    """Admin entry that points at a file hosted elsewhere (or leave url empty: 'File not added yet')."""
    url: str = ""

    @field_validator("url")
    @classmethod
    def _url(cls, v: str) -> str:
        v = v.strip()
        # The frontend does `a.href = url`, so a 'javascript:' URL here would be stored XSS.
        if v and not re.match(r"^https?://[^\s]+$", v, re.IGNORECASE):
            raise ValueError("url must start with http:// or https://")
        if len(v) > 500:
            raise ValueError("url is too long")
        return v


class PastQuestionOut(BaseModel):
    id: int
    level: str
    college: str
    department: str
    program: str
    code: str
    title: str
    session: str
    semester: str
    url: str
    sample: bool = False
    status: str | None = None  # only included for admin views


class PastQuestionList(BaseModel):
    items: list[PastQuestionOut]
    total: int
    limit: int
    offset: int


class CatalogOut(BaseModel):
    levels: list[str]
    semesters: list[str]
    colleges: list[dict]
