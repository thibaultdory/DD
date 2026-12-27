ALTER TABLE tasks ADD COLUMN recurrence_interval_weeks INTEGER NOT NULL DEFAULT 1;
ALTER TABLE tasks ADD CONSTRAINT tasks_recurrence_interval_weeks_positive CHECK (recurrence_interval_weeks >= 1 AND recurrence_interval_weeks <= 52);
