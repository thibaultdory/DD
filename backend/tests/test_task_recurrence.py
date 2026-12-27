import unittest
from datetime import date

from app.core.recurrence import (
    matches_recurrence_date,
    should_generate_recurrence_instance,
)


class TaskRecurrenceTests(unittest.TestCase):
    def test_weekly_recurrence_matches_every_selected_week(self):
        anchor = date(2026, 1, 4)
        self.assertTrue(matches_recurrence_date(anchor, date(2026, 1, 11), [7], 1))

    def test_biweekly_recurrence_uses_start_week_as_anchor(self):
        anchor = date(2026, 1, 4)
        self.assertFalse(matches_recurrence_date(anchor, date(2026, 1, 11), [7], 2))
        self.assertTrue(matches_recurrence_date(anchor, date(2026, 1, 18), [7], 2))

    def test_unselected_weekday_never_matches(self):
        anchor = date(2026, 1, 4)
        self.assertFalse(matches_recurrence_date(anchor, date(2026, 1, 18), [1], 2))

    def test_scheduler_does_not_duplicate_anchor_date(self):
        anchor = date(2026, 10, 2)
        self.assertFalse(
            should_generate_recurrence_instance(anchor, anchor, [5], 1)
        )

    def test_scheduler_stops_after_end_date(self):
        anchor = date(2026, 10, 2)
        self.assertFalse(
            should_generate_recurrence_instance(
                anchor,
                date(2027, 10, 8),
                [5],
                1,
                end_date=date(2027, 10, 1),
            )
        )

    def test_scheduler_generates_valid_child_date(self):
        anchor = date(2026, 10, 2)
        self.assertTrue(
            should_generate_recurrence_instance(
                anchor,
                date(2026, 10, 9),
                [5],
                1,
                end_date=date(2027, 10, 1),
            )
        )


if __name__ == "__main__":
    unittest.main()
