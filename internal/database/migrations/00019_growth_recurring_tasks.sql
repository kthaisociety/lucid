-- Recurring growth tasks (docs/adr/0018): a card that repeats from its post date, every week or on the same
-- weekday of every month, less the dates the team skips.

-- +goose Up
ALTER TABLE growth_tasks
    ADD COLUMN repeats text CHECK (repeats IN ('weekly', 'monthly')),
    ADD COLUMN skipped_dates jsonb NOT NULL DEFAULT '[]',
    ADD CONSTRAINT growth_tasks_repeats_from_post_date CHECK (repeats IS NULL OR post_date IS NOT NULL);

-- +goose Down
ALTER TABLE growth_tasks DROP CONSTRAINT growth_tasks_repeats_from_post_date, DROP COLUMN skipped_dates, DROP COLUMN repeats;
