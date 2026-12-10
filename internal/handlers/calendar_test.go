package handlers

import (
	"net/http"
	"strings"
	"testing"
	"time"
	"unicode/utf8"

	"github.com/stretchr/testify/assert"
	"github.com/stretchr/testify/require"

	"github.com/kthaisociety/lucid/internal/deals"
)

func TestCalendarFeed(t *testing.T) {
	r := newTeamRouter(t, devUser.Email)
	assert.Nil(t, decode[map[string]any](t, get(r, "/api/me/calendar"))["token"], "no feed until asked for")

	w := send(r, http.MethodPost, "/api/me/calendar", ``)
	require.Equal(t, http.StatusOK, w.Code, w.Body.String())
	token := decode[map[string]string](t, w)["token"]
	require.Len(t, token, 43)
	assert.Equal(t, token, decode[map[string]any](t, get(r, "/api/me/calendar"))["token"])

	deal := decode[deals.View](t, send(r, http.MethodPost, "/api/deals", `{"company":"Nordljus AB","dealType":"Event","semester":"HT 2026","nextStep":"Send the brief, then call"}`))
	w = send(r, http.MethodPatch, "/api/deals/"+deal.ID, `{"eventType":"Hackathon","startDate":"2026-12-10","endDate":"2026-12-11","nextStepDue":"2026-12-05"}`)
	require.Equal(t, http.StatusOK, w.Code, w.Body.String())

	// Business: the deal log's events and next steps, whatever their status.
	w = get(r, "/api/calendar/"+token+".ics")
	require.Equal(t, http.StatusOK, w.Code, w.Body.String())
	assert.Equal(t, "text/calendar; charset=utf-8", w.Header().Get("Content-Type"))
	feed := w.Body.String()
	assert.Contains(t, feed, "X-WR-CALNAME:Lucid · Business\r\n")
	assert.Contains(t, feed, "DTSTART;VALUE=DATE:20261210\r\nDTEND;VALUE=DATE:20261212\r\nSUMMARY:Nordljus AB · Hackathon\r\n")
	assert.Contains(t, feed, "DTSTART;VALUE=DATE:20261205\r\nDTEND;VALUE=DATE:20261206\r\nSUMMARY:Next step: Nordljus AB: Send the brief\\, then call\r\n")

	// Growth: confirmed events only, and the board's posts.
	me := decode[map[string]any](t, get(r, "/api/me"))
	require.Equal(t, http.StatusOK, send(r, http.MethodPatch, "/api/members/"+me["memberId"].(string), `{"team":"growth"}`).Code)
	w = send(r, http.MethodPost, "/api/growth/tasks", `{"semester":"HT 2026","title":"Hackathon teaser","taskType":"event_post","postDate":"2026-12-03","channels":["LinkedIn","Instagram"]}`)
	require.Equal(t, http.StatusCreated, w.Code, w.Body.String())
	feed = get(r, "/api/calendar/"+token+".ics").Body.String()
	assert.Contains(t, feed, "X-WR-CALNAME:Lucid · Growth\r\n")
	assert.Contains(t, feed, "SUMMARY:Post: Hackathon teaser (LinkedIn\\, Instagram)\r\n")
	assert.NotContains(t, feed, "Nordljus", "a lead isn't a confirmed event, and next steps are business's")

	// Recurring tasks repeat in the phone's calendar, less the dates skipped (docs/adr/0018).
	for _, body := range []string{
		`{"semester":"HT 2026","title":"AI Top reads","taskType":"content","postDate":"2026-12-06","repeats":"weekly","skippedDates":["2026-12-27","2027-01-03"]}`,
		`{"semester":"VT 2027","title":"Monthly recap","taskType":"content","postDate":"2027-01-01","repeats":"monthly"}`,
		`{"semester":"VT 2027","title":"Month in AI","taskType":"content","postDate":"2027-01-29","repeats":"monthly"}`,
	} {
		w = send(r, http.MethodPost, "/api/growth/tasks", body)
		require.Equal(t, http.StatusCreated, w.Code, w.Body.String())
	}
	feed = get(r, "/api/calendar/"+token+".ics").Body.String()
	assert.Contains(t, feed, "DTSTART;VALUE=DATE:20261206\r\nDTEND;VALUE=DATE:20261207\r\nRRULE:FREQ=WEEKLY\r\nEXDATE;VALUE=DATE:20261227,20270103\r\nSUMMARY:Post: AI Top reads\r\n")
	assert.Contains(t, feed, "RRULE:FREQ=MONTHLY;BYDAY=1FR\r\nSUMMARY:Post: Monthly recap\r\n", "the first Friday")
	assert.Contains(t, feed, "RRULE:FREQ=MONTHLY;BYDAY=-1FR\r\nSUMMARY:Post: Month in AI\r\n", "a fifth Friday is the last")
	require.Equal(t, http.StatusOK, send(r, http.MethodPatch, "/api/deals/"+deal.ID, `{"status":"agreement"}`).Code)
	feed = get(r, "/api/calendar/"+token+".ics").Body.String()
	assert.Contains(t, feed, "SUMMARY:Nordljus AB · Hackathon\r\n")
	assert.NotContains(t, feed, "Next step")

	// A new link: the old one stops working.
	newToken := decode[map[string]string](t, send(r, http.MethodPost, "/api/me/calendar", ``))["token"]
	assert.NotEqual(t, token, newToken)
	assert.Equal(t, http.StatusNotFound, get(r, "/api/calendar/"+token+".ics").Code)
	assert.Equal(t, http.StatusOK, get(r, "/api/calendar/"+newToken+".ics").Code)
	assert.Equal(t, http.StatusNotFound, get(r, "/api/calendar/"+newToken).Code)
	assert.Equal(t, http.StatusNotFound, get(r, "/api/calendar/.ics").Code)
}

func TestICSFoldsLongLinesBetweenCharacters(t *testing.T) {
	title := strings.Repeat("Ö", 60) // two octets each
	out := string(ics("Lucid", []deals.CalendarEntry{{UID: "x", Start: "2026-12-01", End: "2026-12-01", Summary: title}}, time.Now()))
	for _, l := range strings.Split(strings.TrimSuffix(out, "\r\n"), "\r\n") {
		assert.LessOrEqual(t, len(l), 75)
		assert.True(t, utf8.ValidString(l), l)
	}
	assert.Contains(t, strings.ReplaceAll(out, "\r\n ", ""), "SUMMARY:"+title+"\r\n")
}
