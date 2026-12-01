from typing import Annotated, Literal

from fastapi import APIRouter, Query

from .. import catalog

router = APIRouter(prefix="/api/resources", tags=["resources"])

TOPIC_IDS = Literal["tech", "science", "business", "health", "study", "events"]


@router.get("/courses")
def courses(college: Annotated[Literal["CBAS", "CHMS", "CAHS"] | None, Query()] = None):
    """Online courses. With ?college=CBAS you also get the ones marked 'All' (same as the courses page)."""
    items = catalog.resources()["courses"]
    if college:
        items = [c for c in items if c["college"] in (college, "All")]
    return {"items": items, "total": len(items)}


@router.get("/textbooks")
def textbooks():
    items = catalog.resources()["textbooks"]
    return {"items": items, "total": len(items)}


@router.get("/topics")
def topics():
    items = catalog.resources()["topics"]
    return {"items": items, "total": len(items)}


@router.get("/sites")
def sites(topic: Annotated[TOPIC_IDS | None, Query()] = None):
    items = catalog.resources()["sites"]
    if topic:
        items = [s for s in items if s["topic"] == topic]
    return {"items": items, "total": len(items)}
