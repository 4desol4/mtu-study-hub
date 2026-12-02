"""Static reference data: levels, colleges/departments/programs, discussion categories, resources.

Colleges and resources are loaded from app/seed_data/*.json (extracted from the frontend's
data.js and resources.js). Edit those JSON files to change them; no database migration needed.
"""
import json
from functools import lru_cache
from pathlib import Path

SEED_DIR = Path(__file__).resolve().parent / "seed_data"

# Same ids and text as CATS in discussion.js
CATEGORIES = [
    {"id": "online-courses", "name": "Online courses",
     "desc": "Share courses you have tried and ask which ones are worth your time."},
    {"id": "exams", "name": "Exams",
     "desc": "Revision plans, timetables, tips and how to handle exam stress."},
    {"id": "past-questions", "name": "Past questions",
     "desc": "Ask for a paper, or get help working through one."},
    {"id": "general", "name": "General questions",
     "desc": "Anything about studying and life at MTU."},
    {"id": "events", "name": "Events and hackathons",
     "desc": "Find teammates and talk about events worth going to."},
]
CATEGORY_IDS = {c["id"] for c in CATEGORIES}

SEMESTERS = ["First", "Second"]


@lru_cache
def _catalog() -> dict:
    return json.loads((SEED_DIR / "catalog.json").read_text(encoding="utf-8"))


@lru_cache
def resources() -> dict:
    raw = json.loads((SEED_DIR / "resources.json").read_text(encoding="utf-8"))
    return {k.lower(): v for k, v in raw.items()}  # courses, textbooks, topics, sites


def levels() -> list[str]:
    return _catalog()["levels"]


def colleges() -> list[dict]:
    return _catalog()["colleges"]


def sample_past_questions() -> list[dict]:
    return _catalog()["sample_past_questions"]


def validate_academic_path(college: str, department: str, program: str) -> str | None:
    """Return an error message if the college/department/program combination is not in the catalog."""
    for c in colleges():
        if c["code"] == college:
            programs = c["departments"].get(department)
            if programs is None:
                return f"Department '{department}' is not in {college}."
            if program not in programs:
                return f"Program '{program}' is not in the {department} department."
            return None
    return f"Unknown college '{college}'."
