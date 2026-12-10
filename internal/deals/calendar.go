package deals

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"

	"github.com/kthaisociety/lucid/internal/auth"
)

// ErrNoSuchFeed is a calendar feed token that no member has: never made, replaced, or its member removed.
var ErrNoSuchFeed = errors.New("no such calendar feed")

// CalendarEntry is one day or span on a member's calendar feed (docs/adr/0017): all-day, from Start to End
// (inclusive). A recurring task's (docs/adr/0018) repeats by RRule, an iCalendar rule, less the dates in Except.
type CalendarEntry struct {
	UID        string
	Start, End Date
	Summary    string
	RRule      string
	Except     []Date
}

// CalendarToken is the signed-in member's calendar feed token, or "" if they have none yet.
func (s *Store) CalendarToken(ctx context.Context, u auth.User) (string, error) {
	var token *string
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m, err := s.memberFor(tx, u)
		if err != nil {
			return err
		}
		return tx.Raw("SELECT calendar_token FROM members WHERE id = ?", m.ID).Scan(&token).Error
	})
	if err != nil || token == nil {
		return "", err
	}
	return *token, nil
}

// NewCalendarToken gives the signed-in member a new calendar feed token: the old one, if any, stops working.
func (s *Store) NewCalendarToken(ctx context.Context, u auth.User) (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	token := base64.RawURLEncoding.EncodeToString(b)
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		m, err := s.memberFor(tx, u)
		if err != nil {
			return err
		}
		return tx.Exec("UPDATE members SET calendar_token = ? WHERE id = ?", token, m.ID).Error
	})
	return token, err
}

// CalendarFeed is what the calendar shows the token's member by default, as the Calendar page does for their
// team: for business, events, next steps due on open deals, and invoices to be paid; for growth, confirmed
// events and the board's posts and deadlines. The name says whose it is.
func (s *Store) CalendarFeed(ctx context.Context, token string) (name string, entries []CalendarEntry, err error) {
	if token == "" {
		return "", nil, ErrNoSuchFeed
	}
	db := s.db.WithContext(ctx)
	var m Member
	err = db.Where("calendar_token = ?", token).Take(&m).Error
	if errors.Is(err, gorm.ErrRecordNotFound) {
		return "", nil, ErrNoSuchFeed
	}
	if err != nil {
		return "", nil, err
	}
	growth := m.Team == "growth"

	var deals []Deal
	q := db.Preload("Company").Where("status <> 'canceled'")
	if growth {
		q = q.Where("status IN ('agreement', 'signed', 'finished') AND start_date IS NOT NULL")
	}
	if err := q.Order("created_at, id").Find(&deals).Error; err != nil {
		return "", nil, err
	}
	for _, d := range deals {
		company := d.ID
		if d.Company != nil {
			company = d.Company.Name
		}
		if d.StartDate != nil {
			what := d.DealType
			if d.EventType != "" && d.EventType != "TBA" {
				what = d.EventType
			}
			end := *d.StartDate
			if d.EndDate != nil && *d.EndDate > end {
				end = *d.EndDate
			}
			entries = append(entries, CalendarEntry{UID: "event-" + d.ID, Start: *d.StartDate, End: end, Summary: company + " · " + what})
		}
		if growth {
			continue
		}
		if d.NextStepDue != nil && d.Status != "finished" {
			summary := "Next step: " + company
			if d.NextStep != "" {
				summary += ": " + d.NextStep
			}
			entries = append(entries, CalendarEntry{UID: "next-step-" + d.ID, Start: *d.NextStepDue, End: *d.NextStepDue, Summary: summary})
		}
		if d.InvoiceDue != nil && (d.InvoiceStatus == nil || (*d.InvoiceStatus != "paid" && *d.InvoiceStatus != "cancelled")) {
			entries = append(entries, CalendarEntry{UID: "invoice-" + d.ID, Start: *d.InvoiceDue, End: *d.InvoiceDue, Summary: "Invoice due: " + company})
		}
	}
	if !growth {
		return "Lucid · Business", entries, nil
	}

	var tasks []GrowthTask
	if err := db.Where("status <> 'canceled' AND post_date IS NOT NULL").Order("post_date, created_at").Find(&tasks).Error; err != nil {
		return "", nil, err
	}
	for _, t := range tasks {
		summary := "Post: " + t.Title
		if t.TaskType == "other_project" { // not a post: its date is an estimated deadline (docs/adr/0016)
			summary = "Deadline: " + t.Title
		} else if len(t.Channels) > 0 {
			summary += " (" + strings.Join(t.Channels, ", ") + ")"
		}
		e := CalendarEntry{UID: "growth-task-" + t.ID, Start: *t.PostDate, End: *t.PostDate, Summary: summary}
		if t.Repeats != nil {
			e.RRule, e.Except = rrule(*t.Repeats, *t.PostDate), t.SkippedDates
		}
		entries = append(entries, e)
	}
	return "Lucid · Growth", entries, nil
}

// rrule is a recurring task's iCalendar rule (docs/adr/0018): every week, or on the same weekday of every month
// as its post date, where a fifth one (the 29th to the 31st) means the last.
func rrule(repeats string, start Date) string {
	if repeats == "weekly" {
		return "FREQ=WEEKLY"
	}
	d, _ := time.Parse(time.DateOnly, string(start))
	nth := (d.Day()-1)/7 + 1
	if nth == 5 {
		nth = -1
	}
	return fmt.Sprintf("FREQ=MONTHLY;BYDAY=%d%s", nth, strings.ToUpper(d.Weekday().String()[:2]))
}
