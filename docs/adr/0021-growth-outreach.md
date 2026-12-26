# 0021. Growth's outreach: the organisations it reaches out to

Status: Accepted

## Context
The growth team keeps the media, student associations and high schools it reaches out to in a
spreadsheet, one tab each for media and student associations, and wants professors in it too. Each row is
an organisation with one or two people, what it writes about or does, its audience and followers, and an
outreach status (not contacted, contacted, replied, published or partnered, no thanks). A column for who
in growth is responsible stays empty: nobody owns a relation. What the team asked for is to see who
reached out last, and when, without everyone writing it down.

The business team's companies and contacts look similar, but don't fit. Their status lives on
deals, which growth's organisations don't have; a company's name is unique, where growth has three
sektioner's NLGs; and the fields growth tracks (followers, audience, why work with them) mean nothing to a
company.

## Decision
- **Outreach is its own tables**, `growth_organisations` and `growth_contacts`, shaped like companies and
  contacts: an organisation has any number of contacts, and a contact needs a name or an email, so a
  shared address (info@…) is a contact too. Names needn't be unique.
- **An organisation is one of four kinds**: media, student association, high school or professor. A
  professor is a row of their own, with their school or department as what they're part of and themselves
  as the contact, since each professor is reached out to on their own.
- **One outreach status for every kind**: Not contacted → Contacted → Replied → Said yes or Said no, or
  Not relevant (decided not to reach out).
- **No owner.** Instead, an organisation shows its **last touch**: the latest email or meeting with one of
  its contacts that Gmail sync or Fathom found (ADR 0006, 0008), with the member it was with and whether
  we sent it, they wrote, or we met. Only that is kept, not the email's subject or text, which stays in the
  member's mailbox.
- **Email moves the status forward, never back**: an email we send moves Not contacted to Contacted, and
  one they send moves Not contacted or Contacted to Replied. Said yes, Said no and Not relevant are only
  set by hand.
- **Every member sees and edits it**, like the growth board (ADR 0012). It's a page of the Growth
  workspace, Outreach.
- **The spreadsheet holds real people's details**, students' own addresses among them. It's imported into
  the live environment only, once; seed data and staging have made-up organisations (ADR 0007).

## Consequences
- Growth's list stays out of the business team's Companies and Contacts, and theirs out of growth's.
- Someone who is both a company's contact and an organisation's (an alumnus at a company who also runs
  an association) is two rows, and the same email updates both.
- The status can be ahead of what really happened (an email about something else moves Not contacted to
  Contacted), and only a member's own correction fixes it; it never moves back on its own.
- Last touch comes only from members who connected Gmail or Fathom. Mail from anyone else isn't seen.
