from datetime import date, timedelta
from typing import Sequence


def matches_recurrence_date(
    anchor_date: date,
    candidate_date: date,
    weekdays: Sequence[int],
    interval_weeks: int,
) -> bool:
    """Return whether a date belongs to the recurrence cycle anchored by its start week."""
    if candidate_date < anchor_date or candidate_date.isoweekday() not in weekdays:
        return False
    anchor_week_start = anchor_date - timedelta(days=anchor_date.isoweekday() - 1)
    candidate_week_start = candidate_date - timedelta(days=candidate_date.isoweekday() - 1)
    week_offset = (candidate_week_start - anchor_week_start).days // 7
    return week_offset % interval_weeks == 0


def should_generate_recurrence_instance(
    anchor_date: date,
    candidate_date: date,
    weekdays: Sequence[int],
    interval_weeks: int,
    end_date: date | None = None,
) -> bool:
    """Return whether the scheduler should create a child occurrence."""
    if candidate_date == anchor_date:
        return False
    if end_date is not None and candidate_date > end_date:
        return False
    return matches_recurrence_date(
        anchor_date,
        candidate_date,
        weekdays,
        interval_weeks,
    )
