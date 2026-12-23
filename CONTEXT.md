# Vocabulary

Words as this project uses them.

- **Lucid**: this app. The business team's CRM, for KTHAIS's relations with companies (called business-crm until the repo was renamed).
- **Business team**: the KTHAIS team that runs company relations and partnerships.
- **Growth team**: the KTHAIS team that posts about events, partnerships and job posts, and makes other
  content. A member's **team** (business or growth) decides who gets growth reminders and which
  **workspace** they start in: Business (pipeline, companies, contacts) or Growth (the growth board, outreach),
  switched in the header. Everyone can see both ([ADR 0012](docs/adr/0012-growth-board-and-email-reminders.md)).
- **Calendar feed**: a member's private iCal link (`/api/calendar/<token>.ics`) that their phone's calendar
  subscribes to, showing their team's calendar ([ADR 0017](docs/adr/0017-calendar-feeds.md)).
- **Growth board** and **growth task**: the growth team's board, and a card on it: a post (event,
  partnership or job post), other content, or a project announcement, with an assignee, a post date and
  channels; or an **other project**, growth work that isn't a post (an internal workshop, an automation), with
  an estimated deadline instead ([ADR 0016](docs/adr/0016-other-projects-and-events-on-the-growth-calendar.md)).
  Backlog → Draft → Quality check → Scheduled → Posted, or Canceled. A task with the same status for 7 days
  has **no movement**.
- **Recurring task**: a growth task that repeats from its post date, every week or on the same weekday each
  month (the first Friday), less its **skipped dates**. It stays put on the board and shows on the calendar on
  each date. It is never overdue or without movement
  ([ADR 0019](docs/adr/0019-recurring-growth-tasks-and-moving-posts-on-the-calendar.md)).
- **Outreach** and **organisation**: the growth team's contact book, and an entry in it: a media outlet,
  student association, high school or professor, with its contacts and an outreach status (Not contacted →
  Contacted → Replied → Said yes or Said no, or Not relevant). Nobody owns one; its **last touch** is the
  latest email or meeting with one of its contacts that Gmail sync or Fathom found, and our email or their
  reply moves Not contacted on by itself. Not the business team's companies and contacts
  ([ADR 0021](docs/adr/0021-growth-outreach.md)).
- **Involves Growth**: a deal the growth team posts about. When it reaches Agreement it makes a card in the
  growth board's Backlog, linked to the deal; events and job posts involve growth unless unticked, MoUs
  never ([ADR 0013](docs/adr/0013-deals-make-growth-cards.md)).
- **Growth reminder**: the email each growth member gets on Mondays listing their open tasks, with those
  overdue or without movement.
- **Growth summary**: the email the growth team gets on Fridays: the week's status changes (milestones
  reached, moves, new cards) and what needs attention ([ADR 0015](docs/adr/0015-weekly-growth-summary.md)).
- **Business digest**: the email a member gets on weekday mornings when deals they own wait on them: what
  My page lists under "Waiting on you" ([ADR 0009](docs/adr/0009-notifications-by-email.md)).
- **Email choices**: which of Lucid's emails a member gets, the growth emails (reminder and summary) and the
  business digest, chosen on My page. Their own team's are on until they turn them off; the other team's
  are off until they turn them on ([ADR 0020](docs/adr/0020-members-choose-their-emails.md)).
- **User**: the person signed in.
- **Sign-in**: with an @kthais.com Google account through OIDC, for people an admin has added to the team;
  it lasts 7 days per browser ([ADR 0004](docs/adr/0004-sign-in-with-oidc.md)).
- **Dev user**: for local work without an OIDC client, the user every request is signed in as
  ([PCR 0007](docs/pcr/0007-real-sign-in-dev-user-for-local-work.md)).
- **Deal**: one piece of work with a company in one semester: an event, a partnership, a job post or an MoU (a
  memorandum of understanding Research/Dev reach with a company, which the business team joins). A
  company can have many deals (one per semester, or several at once). Replaces a row in the team's deal
  log spreadsheet.
- **Status**: where a deal is: Lead → Discussing → Agreement → Signed → Finished, or Canceled (it ended
  without agreement; a deal entered by mistake is deleted instead, ADR 0010). The board
  has one column per status.
- **Contract**: a signed deal, of any type including MoU, from any semester. The **Contracts** page lists
  them across semesters, soonest to end first, and flags those ending or ended
  ([ADR 0018](docs/adr/0018-contracts-page.md)).
- **Semester**: HT (autumn) or VT (spring) plus the year, e.g. "HT 2026". The app shows one semester at a
  time.
- **Company**: an organisation the team works with. It has deals and contacts, and its name is unique.
- **Contact**: a person at a company, identified by their email. A deal's contact always works at the
  deal's company, and email sync and Fathom will match senders and attendees to contacts.
- **Team member**: someone on the business team, with a role: **admin** (also manages the team),
  **board** or **member** ([ADR 0003](docs/adr/0003-team-members-and-roles.md)). A new environment's
  first admin is **appointed** once with a command; after that an admin **hands over** to the next head of
  business on the Team page ([ADR 0005](docs/adr/0005-appoint-the-first-admin-once.md)).
- **Title**: what a team member does on the business team, e.g. "Partnerships Lead". It only describes
  them; their role is what they may do. They set it on My page, or an admin sets it on the Team page.
- **My page**: the signed-in member's own page: their profile (title, Gmail, sign-out) and the semester's
  numbers for the deals they own, what's waiting on them, and what they support.
- **Owner** and **Support**: the team member who runs a deal, and the members who help. A lead can have no
  owner yet; anyone can **claim** it (assign it to themselves) or assign it to someone else.
- **Next step**: the one thing to do next on a deal, with an optional due date.
- **Touchpoint**: an entry on a deal's timeline: an email, a meeting or a note. Email sync (each
  member's connected Gmail) and Fathom meeting notes (each member's connected Fathom) add touchpoints on
  their own ([ADR 0006](docs/adr/0006-email-and-meeting-touchpoints.md),
  [ADR 0008](docs/adr/0008-members-connect-their-own-fathom.md)).
- **Follow-up nudge**: the one warning an open deal shows when it needs attention, the first that applies:
  its next step is overdue; the company's email has waited 2 days for our reply ("your turn"); our email
  has waited 5 days for theirs ("no reply"); or, with a note, meeting or nothing last, no touchpoint for
  4 days ([ADR 0006](docs/adr/0006-email-and-meeting-touchpoints.md)).
- **Fee** and **Invoice**: what the company pays (0 for a free event), and whether that has been invoiced
  and paid.
