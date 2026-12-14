package digest_test

import (
	"context"
	"errors"
	"net/mail"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/kthaisociety/lucid/internal/auth"
	"github.com/kthaisociety/lucid/internal/database/databasetest"
	"github.com/kthaisociety/lucid/internal/deals"
	"github.com/kthaisociety/lucid/internal/digest"
)

type sent struct{ to, subject, body string }

func TestTheDigestListsWhatWaitsOnEachMemberOnWeekdayMornings(t *testing.T) {
	db := databasetest.Open(t)
	s := deals.NewStore(db)
	ctx := context.Background()
	stockholm, _ := time.LoadLocation("Europe/Stockholm")
	at := func(day, hour int) time.Time { return time.Date(2026, 12, day, hour, 0, 0, 0, stockholm) } // 14 Dec 2026 is a Monday

	member := func(email, name, team string) auth.User {
		_, err := s.AddMember(ctx, deals.MemberInput{Email: email, Name: name, Team: team})
		require.NoError(t, err)
		return auth.User{Email: email, Name: name}
	}
	alva := member("alva@example.com", "Alva", "business")
	noa := member("noa@example.com", "Noa", "business")
	kim := member("kim@example.com", "Kim", "growth")
	member("iris@example.com", "Iris", "business") // nothing waits on her

	// A deal and its last touchpoint (nil: none), with the note the lead was added with taken away.
	deal := func(owner auth.User, company string, last *time.Time, kind, direction string) string {
		me, err := s.SignIn(ctx, owner)
		require.NoError(t, err)
		d, err := s.Create(ctx, deals.NewLead{OwnerID: &me.ID, Company: company, DealType: "Event", Semester: "HT 2026", NextStep: "Send the brief",
			Contact: &deals.ContactInput{Name: "Lina Dahl", Email: "lina@" + company + ".example"}}, owner)
		require.NoError(t, err)
		require.NoError(t, db.Exec("DELETE FROM activities WHERE deal_id = ?", d.ID).Error)
		if last != nil {
			require.NoError(t, db.Exec("INSERT INTO activities (deal_id, type, title, direction, occurred_at) VALUES (?, ?, 'x', ?, ?)", d.ID, kind, direction, *last).Error)
		}
		return d.ID
	}
	ago := func(day int) *time.Time { t := at(day, 8); return &t }

	overdue := deal(alva, "Nordljus", ago(13), "note", "")
	require.NoError(t, db.Exec("UPDATE deals SET next_step_due = '2026-12-10' WHERE id = ?", overdue).Error)
	deal(alva, "Granit", ago(11), "email", "received") // their email, 3 days unanswered: our turn
	deal(alva, "Lumen", ago(12), "email", "sent")      // ours, 2 days: still waiting on them
	deal(alva, "Vinga", ago(13), "meeting", "")        // a day ago
	deal(alva, "Ekholm", nil, "", "")                  // nothing yet
	deal(kim, "Hav", ago(5), "note", "")               // 9 days quiet
	deal(noa, "Ostra", ago(1), "note", "")
	closed := deal(alva, "Stilla", ago(1), "note", "")
	require.NoError(t, db.Exec("UPDATE deals SET status = 'finished' WHERE id = ?", closed).Error)

	// Noa turned it off; Kim, on the growth team, turned it on (docs/adr/0020).
	for who, body := range map[auth.User]string{noa: `{"businessDigest":false}`, kim: `{"businessDigest":true}`} {
		cols, err := deals.ParseProfilePatch([]byte(body))
		require.NoError(t, err)
		_, err = s.UpdateProfile(ctx, who, cols)
		require.NoError(t, err)
	}

	var out []sent
	fail := false
	d := digest.New(db, func(to *mail.Address, subject, body string) error {
		if fail {
			return errors.New("SES is down")
		}
		out = append(out, sent{to.Address, subject, body})
		return nil
	}, "https://lucid.example.com")

	require.NoError(t, d.SendDue(ctx, at(14, 8)))
	assert.Empty(t, out, "before 9:00")

	fail = true
	require.NoError(t, d.SendDue(ctx, at(14, 9)))
	fail = false
	require.NoError(t, d.SendDue(ctx, at(14, 10)))
	require.NoError(t, d.SendDue(ctx, at(14, 16)))
	require.Len(t, out, 2, "once each that day, after a failed try")
	assert.Equal(t, sent{"alva@example.com", "Lucid: 2 deals waiting on you", "Hi Alva,\n\n2 deals waiting on you in Lucid:\n\n" +
		"- Nordljus (Event): next step overdue by 4 days: Send the brief\n" +
		"- Granit (Event): Lina replied 3 days ago, your turn\n" +
		"\nThey're on My page: https://lucid.example.com/me\n\nYou get this on weekday mornings when deals wait on you. You can turn it off on My page.\n"}, out[0])
	assert.Equal(t, "kim@example.com", out[1].to)
	assert.Contains(t, out[1].body, "- Hav (Event): follow-up due, 9 days without a touchpoint\n")

	require.NoError(t, d.SendDue(ctx, at(19, 10)))
	assert.Len(t, out, 2, "not on Saturdays")
	require.NoError(t, d.SendDue(ctx, at(15, 9)))
	assert.Len(t, out, 4, "again the next weekday")
}
