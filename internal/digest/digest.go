// Package digest sends the business team's morning digest (docs/adr/0009): on weekday mornings, each member
// who gets it (docs/adr/0020) and has deals waiting on them is emailed what My page lists under "Waiting on
// you". It sends through the growth team's emails' SMTP (internal/growth).
package digest

import (
	"context"
	"fmt"
	"log"
	"net/mail"
	"strings"
	"time"
	_ "time/tzdata" // Stockholm's time, in an image without a zone database

	"gorm.io/gorm"

	"github.com/kthaisociety/lucid/internal/deals"
	"github.com/kthaisociety/lucid/internal/growth"
)

var stockholm, _ = time.LoadLocation("Europe/Stockholm")

// The digest goes out on weekdays from this hour, Stockholm time.
const sendFrom = 9

type Digests struct {
	db     *gorm.DB
	store  *deals.Store
	send   growth.Send
	myPage string
}

// New sends through send, with a link to My page at publicURL.
func New(db *gorm.DB, send growth.Send, publicURL string) *Digests {
	return &Digests{db: db, store: deals.NewStore(db), send: send, myPage: publicURL + "/me"}
}

// Run sends the day's digests once they're due, checking every so often until ctx ends.
func (d *Digests) Run(ctx context.Context, every time.Duration) {
	tick := time.NewTicker(every)
	defer tick.Stop()
	for {
		if err := d.SendDue(ctx, time.Now()); err != nil {
			log.Printf("business digest: %v", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}

// SendDue sends today's digest, from 9:00 on weekdays, to each member who gets it and has deals waiting on
// them. Each is claimed before it's sent, so replicas send it once; a failed send gives the claim back for
// the next try. A day the server misses entirely isn't made up.
func (d *Digests) SendDue(ctx context.Context, now time.Time) error {
	now = now.In(stockholm)
	if now.Weekday() == time.Saturday || now.Weekday() == time.Sunday || now.Hour() < sendFrom {
		return nil
	}
	waiting, err := d.store.WaitingOn(ctx, now)
	if err != nil || len(waiting) == 0 {
		return err
	}
	db := d.db.WithContext(ctx)
	owners := make([]string, 0, len(waiting))
	for id := range waiting {
		owners = append(owners, id)
	}
	var members []deals.Member
	if err := db.Where("id IN ?", owners).Order("email").Find(&members).Error; err != nil {
		return err
	}
	day := now.Format(time.DateOnly)
	for _, m := range members {
		if !m.GetsBusinessDigest() {
			continue
		}
		to, err := mail.ParseAddress(m.Email)
		if err != nil {
			log.Printf("business digest: skipping %q: %v", m.Email, err)
			continue
		}
		to.Name = m.Name
		claim := db.Exec("INSERT INTO business_digests (day, member_id) VALUES (?, ?) ON CONFLICT DO NOTHING", day, m.ID)
		if claim.Error != nil {
			return claim.Error
		}
		if claim.RowsAffected == 0 {
			continue // sent already, here or by another replica
		}
		list := waiting[m.ID]
		if err := d.send(to, "Lucid: "+count(len(list), "deal")+" waiting on you", d.body(m, list)); err != nil {
			log.Printf("business digest: %s: %v", m.Email, err)
			if err := db.Exec("DELETE FROM business_digests WHERE day = ? AND member_id = ?", day, m.ID).Error; err != nil {
				return err
			}
		}
	}
	return nil
}

// body lists the deals, most pressing first. It names companies and contacts, and never quotes an email.
func (d *Digests) body(m deals.Member, list []deals.Waiting) string {
	var b strings.Builder
	fmt.Fprintf(&b, "Hi %s,\n\n%s waiting on you in Lucid:\n\n", m.Name, count(len(list), "deal"))
	for _, w := range list {
		fmt.Fprintf(&b, "- %s (%s): %s\n", w.Company, w.DealType, why(w))
	}
	fmt.Fprintf(&b, "\nThey're on My page: %s\n\nYou get this on weekday mornings when deals wait on you. You can turn it off on My page.\n", d.myPage)
	return b.String()
}

// why says what a deal waits on, as its nudge does in the app.
func why(w deals.Waiting) string {
	switch w.Nudge {
	case "overdue":
		s := "next step overdue by " + count(w.Days, "day")
		if w.NextStep != "" {
			s += ": " + w.NextStep
		}
		return s
	case "your-turn":
		who := w.Who
		if who == "" {
			who = "they"
		}
		return fmt.Sprintf("%s replied %s ago, your turn", who, count(w.Days, "day"))
	case "no-reply":
		if w.Who != "" {
			return fmt.Sprintf("no reply from %s for %s", w.Who, count(w.Days, "day"))
		}
		return "no reply for " + count(w.Days, "day")
	default:
		return "follow-up due, " + count(w.Days, "day") + " without a touchpoint"
	}
}

func count(n int, what string) string {
	if n == 1 {
		return "1 " + what
	}
	return fmt.Sprintf("%d %ss", n, what)
}
