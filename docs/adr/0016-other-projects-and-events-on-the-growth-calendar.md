# 0016. Other projects on the growth board, and confirmed events on its calendar

Status: Accepted

## Context
After the first week on the board, the growth team asked for two changes. Some of its work never becomes a
post: an internal workshop or event, or an automation. The board's types (ADR 0012) were all posts, with a
post date and channels, apart from "project", which the team uses for announcing a project. And its
calendar (ADR 0014) showed only posts, so the events it posts about, such as an agreed event on the
business board, were only visible with Both teams, among every deal's next steps and invoices.

## Decision
- **A new task type, "Other project"** (`other_project`), for growth work that isn't a post. Its date is an
  **estimated deadline**, not a post date: the same field, labelled so in the app and in the weekly emails.
  It has no channels.
- **"Project" is shown as "Project announcement"**: the stored type stays `project`.
- **The Growth calendar shows confirmed events**: deals with dates at Agreement, Signed or Finished, the
  statuses at which a deal makes a growth card (ADR 0013). Not their next steps or invoices: Both teams
  still shows everything.
- **Other projects' deadlines show on the calendar** too, apart from posts: they don't count towards the
  warning for two posts on one day.

## Consequences
- Growth can track all its work on one board, not only posts, and see the events it plans around without
  the business board's noise.
- An other project goes through the same statuses as a post (Draft, Quality check, Scheduled, Posted),
  which fit it loosely. If the team wants its own statuses for them, that's a new decision.
- Overdue and "no movement" work the same for deadlines as for post dates.
