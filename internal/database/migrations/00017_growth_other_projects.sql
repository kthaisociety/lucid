-- Growth work that isn't a post (docs/adr/0016): an internal workshop or event, or an automation. Its date
-- is an estimated deadline, not a post date.

-- +goose Up
ALTER TABLE growth_tasks DROP CONSTRAINT growth_tasks_task_type_check;
ALTER TABLE growth_tasks ADD CONSTRAINT growth_tasks_task_type_check
    CHECK (task_type IN ('event_post', 'partnership_post', 'job_post', 'content', 'project', 'other_project'));

-- +goose Down
UPDATE growth_tasks SET task_type = 'project' WHERE task_type = 'other_project';
ALTER TABLE growth_tasks DROP CONSTRAINT growth_tasks_task_type_check;
ALTER TABLE growth_tasks ADD CONSTRAINT growth_tasks_task_type_check
    CHECK (task_type IN ('event_post', 'partnership_post', 'job_post', 'content', 'project'));
