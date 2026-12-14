package deals

import (
	"context"
	"slices"
	"strings"
	"time"
)

// Waiting is an open deal that waits on its owner, and why: its follow-up nudge (docs/adr/0006), as
// nudgeFor works it out in the app (frontend/src/data/deals.ts), which this keeps in step with.
type Waiting struct {
	Company  string
	DealType string
	NextStep string
	Nudge    string // overdue, your-turn, no-reply or inactive: the order they're listed in
	Days     int
	Who      string // after an email: the contact's first name, or ""
}

// After how many days without a touchpoint each nudge applies, as in the app.
const (
	yourTurnAfterDays = 2
	noReplyAfterDays  = 5
	followUpAfterDays = 4
)

var nudgeOrder = []string{"overdue", "your-turn", "no-reply", "inactive"}

// WaitingOn lists, by owner's member id, each owner's open deals with a nudge: the most pressing kind first,
// and the longest waiting first within it, as My page's "Waiting on you" does. now is the time in
// Stockholm, whose date says what's overdue.
func (s *Store) WaitingOn(ctx context.Context, now time.Time) (map[string][]Waiting, error) {
	db := s.db.WithContext(ctx)
	var open []Deal
	err := db.Preload("Company").Preload("Contact").
		Where("owner_id IS NOT NULL AND status NOT IN ('finished', 'canceled')").Find(&open).Error
	if err != nil || len(open) == 0 {
		return nil, err
	}
	ids := make([]string, len(open))
	for i, d := range open {
		ids[i] = d.ID
	}
	var latest []Activity
	err = db.Raw("SELECT DISTINCT ON (deal_id) * FROM activities WHERE deal_id IN ? ORDER BY deal_id, occurred_at DESC", ids).
		Scan(&latest).Error
	if err != nil {
		return nil, err
	}
	latestOf := map[string]*Activity{}
	for i := range latest {
		latestOf[latest[i].DealID] = &latest[i]
	}

	waiting := map[string][]Waiting{}
	for _, d := range open {
		if w, ok := nudge(d, latestOf[d.ID], now); ok {
			waiting[*d.OwnerID] = append(waiting[*d.OwnerID], w)
		}
	}
	for _, list := range waiting {
		slices.SortStableFunc(list, func(a, b Waiting) int {
			if k := slices.Index(nudgeOrder, a.Nudge) - slices.Index(nudgeOrder, b.Nudge); k != 0 {
				return k
			}
			return b.Days - a.Days
		})
	}
	return waiting, nil
}

// nudge is why an open deal needs attention, if it does: the first that applies. An overdue next step; their
// email unanswered for 2 days (our turn); ours unanswered for 5 (until then we wait on them); or, with a note,
// a meeting or nothing last, no touchpoint for 4 days.
func nudge(d Deal, latest *Activity, now time.Time) (Waiting, bool) {
	w := Waiting{DealType: d.DealType, NextStep: d.NextStep}
	if d.Company != nil {
		w.Company = d.Company.Name
	}
	today := now.Format(time.DateOnly)
	if d.NextStepDue != nil && string(*d.NextStepDue) < today {
		due, _ := time.Parse(time.DateOnly, string(*d.NextStepDue))
		day, _ := time.Parse(time.DateOnly, today)
		w.Nudge, w.Days = "overdue", int(day.Sub(due).Hours()/24)
		return w, true
	}
	if latest == nil {
		return w, false
	}
	w.Days = max(0, int(now.Sub(latest.OccurredAt)/(24*time.Hour)))
	if latest.Type == "email" && latest.Direction != "" {
		if d.Contact != nil {
			if names := strings.Fields(d.Contact.Name); len(names) > 0 {
				w.Who = names[0]
			}
		}
		if latest.Direction == "received" {
			w.Nudge = "your-turn"
			return w, w.Days >= yourTurnAfterDays
		}
		w.Nudge = "no-reply"
		return w, w.Days >= noReplyAfterDays
	}
	w.Nudge = "inactive"
	return w, w.Days >= followUpAfterDays
}
