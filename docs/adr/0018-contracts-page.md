# 0018. Contracts: signed deals, by when they end

Status: Accepted

## Context
The team wants one place that shows every MoU and contract it has with partners and when each one ends. That
makes a handover to the next team easier and shows everything the team has promised at a glance. Lucid already
holds what that needs: a signed deal (MoUs included, ADR 0011) has a contract, a contract link and dates. But
the pipeline shows one semester at a time, and a contract can run past its semester.

## Decision
- **A contract is a signed deal**, of any type and from any semester. There is no separate contract record.
- **A Contracts page in the Business workspace** lists them with the soonest to end first. A contract ends on
  its deal's end date. A deal with only a start date has no end date: it comes last, with deals that have no
  dates, as "No end date", never red or amber. A one-day deal needs its end date set to show when it ends.
- **It flags what needs a look**: a contract that has ended while its deal is still Signed (red), one that ends
  within 30 days (amber), and one with no contract link.

## Consequences
- The page is only as good as the deals behind it. Dates and the contract link have to be filled in, and a
  deal moves to Finished when its contract is done.
- Deals keep their one start and end date. For a partnership or an MoU, those dates are its term.
- A deal at Agreement doesn't show here until it's signed. A contract signed before Lucid shows only once
  someone adds it as a deal.
- What we promised each partner goes in the deal's notes for now. If the team wants reminders before a
  contract ends, those can come later through email (ADR 0009).
