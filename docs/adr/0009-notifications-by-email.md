# 0009. Notifications by email, through Amazon SES

Status: Accepted

## Context
Follow-up nudges (ADR 0006) and My page's "Waiting on you" show what needs doing, but only to someone who
opens Lucid.

This ADR first proposed a Mattermost bot (`https://chat.aisociety.se`), since the team lives there. That
waits on Platform: a bot account and its token, and whether a plain bot may look users up by email. Email
was set aside then because it needed a sending account. KTHAIS now has Amazon SES, so email can go out
without waiting on anyone. Every member already has a kthais.com address, the one they sign in with
(ADR 0004).

Email is easier to ignore than a chat message. A short digest, sent only when something waits, keeps it
worth reading. An in-app bell would only reach people who already open Lucid.

## Decision
- **A morning digest by email**, on weekdays from 9:00 Stockholm time, to each member who gets it with open
  deals waiting on them: what My page lists under "Waiting on you", in the same order (overdue, your turn, no
  reply, inactive), with a link to My page, which lists them (a deal has no address of its own). A member
  with nothing waiting gets nothing; deals only inactive count, as they do on My page. Messages name
  companies and contacts, never quote emails.
- **It goes to the member's email in Lucid**, their kthais.com address. No matching to another account.
- **Through SES's SMTP interface**, with Go's `net/smtp`: no AWS SDK. The settings are the values Platform
  gave for SES: `AWS_ACCESS_KEY_ID`, `AWS_REGION`, `SES_SENDER` and `SES_REPLY_TO` (optional), and the
  secret `AWS_SECRET_ACCESS_KEY`, kept like the others (OpenBao, `lucid/<environment>`). The SMTP password
  is derived from the secret key as AWS documents. Without `SES_SENDER`, notifications are off. These are
  the same settings, and the same sender, as the growth team's weekly emails (ADR 0012, 0015).
- **Each member chooses whether they get it** on My page (ADR 0020): on by default for the business team,
  off for the growth team until they turn it on.
- **Replicas send once.** Each digest is claimed per member and day in Postgres before it's sent, so two
  replicas, or a restart, don't send it twice.
- **Staging** sends only to testers' addresses, or nothing (ADR 0007): its deals are made up.

## Consequences
- Members see what's waiting on them without opening Lucid; the nudges become something they act on.
- Lucid holds one more secret, an IAM user's key, which should only be allowed `ses:SendRawEmail`.
- A member who leaves the team stops getting digests at once, since only members get them.
- SES failing delays a digest; it isn't queued for the next day.
- A Mattermost bot can still come later as a second channel, in a new ADR.

## Settled since
- The sending address, SES's domain, sandbox and IAM user were settled for the growth team's emails
  (ADR 0012, 0015). The digest sends through them, with the same settings and sender.
- The time, 9:00, and counting deals only inactive, are the defaults the team can change.
