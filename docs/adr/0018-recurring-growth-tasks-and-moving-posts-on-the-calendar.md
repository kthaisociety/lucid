# 0018. Recurring growth tasks, LinkedIn spacing, and moving posts on the calendar

Status: Accepted

## Context
The growth team asked for three changes to its board and calendar (ADR 0012, 0014):
- The AI Top reads newsletter goes out every Sunday, and should be on the calendar. Moving one card through
  the board each week would be admin for its writer. Some posts repeat on another cadence, such as the
  first Friday of each month, and a date sometimes has to be skipped, such as during an exam period.
- LinkedIn posts should ideally have at least a day between them. Instagram, TikTok and X don't need this.
- Moving a post to another date should be possible from the calendar, not only from its card.

## Decision
- **A growth task can repeat** from its post date (`growth_tasks.repeats`): **weekly**, or **monthly** on the
  same weekday of the month as the post date (the first Friday). A date from the 29th to the 31st is that
  weekday's fifth, which most months lack, so it means the last one. Other cadences wait until someone needs them.
- **A recurring task is one card**, which stays where the team puts it (Scheduled) while its dates come
  round. It is never overdue and never without movement: not on the board or its report, and not in the weekly
  emails. Canceling it takes every date off the calendar.
- **Skipped dates** (`growth_tasks.skipped_dates`) are a recurring task's exceptions. The card lists its
  next 12 dates, and a click skips a date or brings it back. Skipped dates stay off the calendar and the feed.
- **The calendar shows a recurring task on each of its dates**, and they count as posts for the warning about
  two posts on one day. **The calendar feed** (ADR 0017) sends it as one repeating event, with an iCalendar
  `RRULE` and an `EXDATE` for each skipped date, so phones show every date.
- **LinkedIn posts on two days running are flagged**, as two posts on one day are (ADR 0014): on the later
  day on the calendar, and in a task's form when its post date is within a day of another LinkedIn post. It is
  only a warning. Other channels have no such rule.
- **A post or deadline is dragged to another day on the calendar** to change its date, with the board's
  rule for a failed save: the change shows at once and is undone, with the reason, if the save fails. A recurring
  task's dates come from its rule, so its dates aren't dragged; it changes on its card. Dragging needs a
  mouse: on a phone, or with a keyboard, the date is changed on the card.

## Consequences
- The newsletter is on the calendar and on members' phones without anyone touching its card each week.
- A recurring task belongs to one semester, like every task: the board shows it only in that semester, so it
  is moved to the next semester when that starts. The calendar shows it in every month.
- A recurring task has no end date. It stops when it is canceled or deleted, which also takes its past dates
  off the calendar.
- Moving a post on the calendar doesn't change its semester, as changing the date on its card doesn't.
