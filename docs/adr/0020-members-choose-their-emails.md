# 0020. Members choose which emails they get

Status: Accepted

## Context
Lucid sends two kinds of email: the growth team's (the Monday reminder and the Friday summary, ADR 0012, 0015)
and the business team's morning digest (ADR 0009). Each went to its own team, with no say: the growth emails to
every growth member, the digest to every member with deals waiting on them. Some members want fewer emails,
and some want the other team's, such as a business member who follows the growth board's week.

## Decision
- **Each member chooses, on My page, whether they get each kind**: "Growth emails" (the reminder and the
  summary together) and "Business digest". They save as they're ticked.
- **By default, members get their own team's emails and not the other's**: growth members the growth emails,
  business members the digest. A member who never chose follows their team when it changes; a choice, once
  made, stays (`members.growth_emails`, `members.business_digest`, NULL until chosen).
- **The emails stay what they are.** A business member who turns on the growth emails gets the Monday
  reminder of their own cards (or a prompt to add theirs) and the team's Friday summary. A growth member who
  turns on the digest gets it when deals they own wait on them.
- **A member's choices are their own**: `/api/me` shows them, `/api/members` doesn't.

## Consequences
- Nobody gets an email they turned off, and anyone can follow the other team's emails.
- Where email is off (no `SES_SENDER`), the choices are kept but nothing is sent.
