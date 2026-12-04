# 0017. Calendar feeds: each member's private iCal link

Status: Accepted

## Context
Members want Lucid's calendar (ADR 0014, 0016) on their phones, next to their own, rather than opening
Lucid to check it. Phone calendars (iPhone, Google Calendar) subscribe to an iCal URL and fetch it every
so often. They can't sign in, so the URL itself has to be the key.

## Decision
- **Each member can make a feed link**, from the Calendar page: `/api/calendar/<token>.ics`, where the token
  is 32 random bytes. It's unique to the member, made only when they ask, and **New link** replaces it, which
  stops the old one. A removed member's link stops with them.
- **The feed shows what the Calendar page shows the member's team by default**, as all-day events:
  - Business: events, next steps due on open deals, and invoices to be paid.
  - Growth: confirmed events (Agreement, Signed, Finished), the board's posts, and other projects' deadlines.
  It follows the member's team when that changes. Canceled deals and tasks are left out.
- **The token is stored as it is**, in `members.calendar_token`, so a member can see and copy their link
  again. Hashing it would only protect the feed from someone who can already read the database, and with it
  everything the feed shows.
- **The feed is read-only**, and names companies, next steps and post titles: no contacts, fees or notes.

## Consequences
- The calendar is on members' phones and updates on its own: about hourly on iPhone, every few hours to a
  day on Google Calendar, which decides that itself.
- Anyone with a link sees that team's calendar until it's replaced. Members are told to keep it to
  themselves.
- The feed URL must be reachable from the internet without signing in, for Google's servers to fetch it.
- "On me" and Both teams aren't in the feed. If members want them, they can be options on the link later.
