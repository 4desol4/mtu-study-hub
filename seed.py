"""First-run sample content, copied from the frontend (seed() in discussion.js, PAST_QUESTIONS in data.js).
Only runs when the table is empty, and only when SHOW_SAMPLES is on."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import catalog
from .models import PastQuestion, Post, Reply


def seed_samples(db: Session) -> None:
    now = datetime.now(timezone.utc)
    h = lambda n: now - timedelta(hours=n)  # noqa: E731

    if not db.scalar(select(func.count()).select_from(Post)):
        S = "Sample student"
        posts = [
            Post(cat="exams", title="How do you revise for a test in one week?", author=S, created_at=h(5),
                 helpful=3, is_sample=True, reply_count=1,
                 body="I keep reading my notes but nothing sticks. Any method that worked for you?",
                 replies=[Reply(author=S, created_at=h(3),
                                body="Try writing out what you remember from a blank page, then check your notes.")]),
            Post(cat="online-courses", title="Is CS50 too hard for a beginner?", author=S, created_at=h(26),
                 helpful=4, is_sample=True,
                 body="I want to start learning to code this month. Would you start with CS50 or something lighter?"),
            Post(cat="past-questions", title="Anyone have 200 Level Data Structures past questions?", author=S,
                 created_at=h(30), helpful=2, is_sample=True,
                 body="Looking for the last two sessions, so I can see how the questions are set."),
            Post(cat="events", title="Looking for teammates for an online hackathon", author=S, created_at=h(48),
                 helpful=5, is_sample=True, event_date="2026-12-12", reply_count=1,
                 body="I can do the front end. Need one person for design and one for the back end.",
                 replies=[Reply(author=S, created_at=h(40), body="I can help with design. Send me the details.")]),
            Post(cat="general", title="Where is the best quiet place to study on campus?", author=S,
                 created_at=h(72), helpful=1, is_sample=True,
                 body="The library is full in the evenings. Any other good spots?"),
        ]
        db.add_all(posts)

    if not db.scalar(select(func.count()).select_from(PastQuestion)):
        for p in catalog.sample_past_questions():
            db.add(PastQuestion(
                level=p["level"], college=p["college"], department=p["department"], program=p["program"],
                code=p["code"], title=p["title"], session=p["session"], semester=p["semester"],
                external_url=p.get("url", ""), status="approved", is_sample=True))
    db.commit()
