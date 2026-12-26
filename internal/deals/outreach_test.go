package deals_test

import (
	"context"
	"testing"
	"time"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/kthaisociety/lucid/internal/deals"
)

func addOrganisation(t *testing.T, s *deals.Store, body string) deals.OrganisationView {
	t.Helper()
	cols, err := deals.ParseOrganisation([]byte(body))
	require.NoError(t, err)
	o, err := s.CreateOrganisation(context.Background(), cols)
	require.NoError(t, err)
	return o
}

func patchOrganisation(t *testing.T, s *deals.Store, id, body string) deals.OrganisationView {
	t.Helper()
	cols, err := deals.ParseOrganisation([]byte(body))
	require.NoError(t, err)
	o, err := s.UpdateOrganisation(context.Background(), id, cols)
	require.NoError(t, err)
	return o
}

func TestAnOrganisationKeepsItsContactsInOrder(t *testing.T) {
	s := newStore(t)
	ctx := context.Background()

	o := addOrganisation(t, s, `{"name": "Studentradion", "kind": "media", "instagramFollowers": 1200,
		"contacts": [{"name": "Sara Lund", "role": "Editor", "email": "sara@example.com"}, {"email": "tips@example.com"}]}`)

	assert.Equal(t, "not_contacted", o.Status)
	assert.Equal(t, 1200, *o.InstagramFollowers)
	assert.Nil(t, o.LinkedinFollowers)
	assert.Nil(t, o.LastTouch)
	require.Len(t, o.Contacts, 2)
	assert.Equal(t, "Sara Lund", o.Contacts[0].Name)
	assert.Equal(t, "tips@example.com", o.Contacts[1].Email)

	// A PATCH without contacts leaves them; one with contacts replaces them.
	o = patchOrganisation(t, s, o.ID, `{"status": "replied", "instagramFollowers": null}`)
	assert.Equal(t, "replied", o.Status)
	assert.Nil(t, o.InstagramFollowers)
	assert.Len(t, o.Contacts, 2)
	o = patchOrganisation(t, s, o.ID, `{"contacts": [{"name": "Ali Berg", "phone": "070-000 00 00"}]}`)
	require.Len(t, o.Contacts, 1)
	assert.Equal(t, "070-000 00 00", o.Contacts[0].Phone)

	// Names needn't be unique: every sektion has its NLG.
	addOrganisation(t, s, `{"name": "NLG", "kind": "student_association", "partOf": "Datasektionen"}`)
	addOrganisation(t, s, `{"name": "NLG", "kind": "student_association", "partOf": "Elektrosektionen"}`)
	all, err := s.ListOrganisations(ctx)
	require.NoError(t, err)
	assert.Len(t, all, 3)

	require.NoError(t, s.DeleteOrganisation(ctx, o.ID))
	assert.ErrorIs(t, s.DeleteOrganisation(ctx, o.ID), deals.ErrOrganisationNotFound)
}

func TestParseOrganisationRefusesWhatTheTableWouldnt(t *testing.T) {
	for _, body := range []string{
		`{"name": "", "kind": "media"}`,
		`{"name": "DN", "kind": "newspaper"}`,
		`{"status": "published"}`,
		`{"website": "javascript:alert(1)"}`,
		`{"linkedinFollowers": -1}`,
		`{"linkedinFollowers": "500+"}`,
		`{"contacts": [{"role": "Editor"}]}`,
		`{"contacts": [{"email": "not-an-address"}]}`,
		`{"contacts": [{"email": "sara@example.com"}, {"email": "SARA@example.com"}]}`,
		`{"owner": "Elsa"}`,
	} {
		_, err := deals.ParseOrganisation([]byte(body))
		validationError(t, err)
	}
}

func TestAnOrganisationNeedsANameAndAKind(t *testing.T) {
	s := newStore(t)
	cols, err := deals.ParseOrganisation([]byte(`{"name": "DN"}`))
	require.NoError(t, err)
	_, err = s.CreateOrganisation(context.Background(), cols)
	validationError(t, err)
}

func TestEmailWithAnOrganisationsContactIsItsLastTouch(t *testing.T) {
	s := newStore(t)
	ctx := context.Background()
	elsa, err := s.SignIn(ctx, alva)
	require.NoError(t, err)
	media := addOrganisation(t, s, `{"name": "Studentradion", "kind": "media", "contacts": [{"name": "Sara", "email": "sara@example.com"}]}`)
	agreed := addOrganisation(t, s, `{"name": "Datasektionen", "kind": "student_association", "status": "yes", "contacts": [{"email": "SARA@example.com"}]}`)
	// A member's own address never counts, even on an organisation.
	mine := addOrganisation(t, s, `{"name": "Mine", "kind": "media", "contacts": [{"email": "alva@example.com"}]}`)
	monday := time.Date(2026, 11, 2, 9, 0, 0, 0, time.UTC)
	email := func(from string, at time.Time, id string) deals.Touchpoint {
		return deals.Touchpoint{Type: "email", Source: "email_sync", ExternalID: id, Title: "Hej", OccurredAt: at,
			Emails: []string{"alva@example.com", "sara@example.com"}, By: "alva@example.com", From: from}
	}
	lastTouch := func(id string) (deals.OrganisationView, *deals.LastTouchView) {
		all, err := s.ListOrganisations(ctx)
		require.NoError(t, err)
		for _, o := range all {
			if o.ID == id {
				return o, o.LastTouch
			}
		}
		t.Fatalf("no organisation %s", id)
		return deals.OrganisationView{}, nil
	}

	recorded, err := s.Record(ctx, email("alva@example.com", monday, "m1"))
	require.NoError(t, err)
	assert.Equal(t, 0, recorded, "no deals")
	o, touch := lastTouch(media.ID)
	assert.Equal(t, "contacted", o.Status, "our email moves Not contacted on")
	require.NotNil(t, touch)
	assert.Equal(t, "sent", touch.Kind)
	assert.Equal(t, elsa.ID, touch.By.ID)
	assert.Equal(t, "2026-11-02T09:00:00Z", touch.At)
	o, _ = lastTouch(agreed.ID)
	assert.Equal(t, "yes", o.Status, "a status set by hand stays")
	_, touch = lastTouch(mine.ID)
	assert.Nil(t, touch)

	// Their reply moves it on; an older email found later doesn't replace it as the last touch.
	_, err = s.Record(ctx, email("sara@example.com", monday.Add(48*time.Hour), "m2"))
	require.NoError(t, err)
	_, err = s.Record(ctx, email("alva@example.com", monday.Add(-time.Hour), "m0"))
	require.NoError(t, err)
	o, touch = lastTouch(media.ID)
	assert.Equal(t, "replied", o.Status)
	assert.Equal(t, "received", touch.Kind)
	assert.Equal(t, elsa.ID, touch.By.ID, "the member whose mailbox it was in")
	assert.Equal(t, "2026-11-04T09:00:00Z", touch.At)

	// A meeting is a touch too, and moves no status.
	_, err = s.Record(ctx, deals.Touchpoint{Type: "meeting", Source: "fathom", ExternalID: "r1", Title: "Intro",
		OccurredAt: monday.Add(72 * time.Hour), Emails: []string{"sara@example.com"}, By: "alva@example.com"})
	require.NoError(t, err)
	o, touch = lastTouch(media.ID)
	assert.Equal(t, "replied", o.Status)
	assert.Equal(t, "meeting", touch.Kind)
}

func TestAContactOfACompanyAndAnOrganisationGetsBoth(t *testing.T) {
	s := newStore(t)
	ctx := context.Background()
	d := addLead(t, s, "Nordljus AB")
	o := addOrganisation(t, s, `{"name": "AI Society Alumni", "kind": "student_association", "contacts": [{"email": "kim.nordljus@example.com"}]}`)

	recorded, err := s.Record(ctx, deals.Touchpoint{Type: "email", Source: "email_sync", ExternalID: "m1", Title: "Hej",
		OccurredAt: time.Now(), Emails: []string{"kim.nordljus@example.com"}, By: "alva@example.com", From: "kim.nordljus@example.com"})

	require.NoError(t, err)
	assert.Equal(t, 1, recorded)
	got, err := s.Get(ctx, d.ID)
	require.NoError(t, err)
	assert.Len(t, got.Activities, 2, "its note as a new lead, and the email")
	all, err := s.ListOrganisations(ctx)
	require.NoError(t, err)
	require.Len(t, all, 1)
	assert.Equal(t, o.ID, all[0].ID)
	assert.Equal(t, "replied", all[0].Status)
}
