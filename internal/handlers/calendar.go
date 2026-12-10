package handlers

import (
	"errors"
	"net/http"
	"strings"
	"time"

	"github.com/gin-gonic/gin"

	"github.com/kthaisociety/lucid/internal/auth"
	"github.com/kthaisociety/lucid/internal/deals"
)

// registerCalendar serves each member's calendar feed, which calendar apps subscribe to (docs/adr/0017).
// The feed isn't signed in: its secret token is the key. The signed-in member gets and replaces theirs.
func registerCalendar(api, signedIn *gin.RouterGroup, store *deals.Store) {
	signedIn.GET("/me/calendar", func(c *gin.Context) {
		token, err := store.CalendarToken(c.Request.Context(), auth.Current(c))
		if err != nil {
			fail(c, err)
			return
		}
		c.JSON(http.StatusOK, gin.H{"token": nilIfEmpty(token)})
	})
	signedIn.POST("/me/calendar", func(c *gin.Context) {
		token, err := store.NewCalendarToken(c.Request.Context(), auth.Current(c))
		if err != nil {
			fail(c, err)
			return
		}
		c.JSON(http.StatusOK, gin.H{"token": token})
	})
	api.GET("/calendar/:file", func(c *gin.Context) {
		token, ok := strings.CutSuffix(c.Param("file"), ".ics")
		if !ok {
			c.JSON(http.StatusNotFound, gin.H{"error": "not found"})
			return
		}
		name, entries, err := store.CalendarFeed(c.Request.Context(), token)
		if errors.Is(err, deals.ErrNoSuchFeed) {
			c.JSON(http.StatusNotFound, gin.H{"error": err.Error()})
			return
		}
		if err != nil {
			fail(c, err)
			return
		}
		c.Header("Cache-Control", "private, no-cache")
		c.Data(http.StatusOK, "text/calendar; charset=utf-8", ics(name, entries, time.Now()))
	})
}

func nilIfEmpty(s string) *string {
	if s == "" {
		return nil
	}
	return &s
}

// ics is an iCalendar file (RFC 5545) of all-day entries.
func ics(name string, entries []deals.CalendarEntry, now time.Time) []byte {
	var b strings.Builder
	line := func(s string) {
		// Lines fold at 75 octets, continuing with a space, never inside a UTF-8 character.
		for len(s) > 75 {
			cut := 75
			for cut > 0 && s[cut]&0xC0 == 0x80 {
				cut--
			}
			b.WriteString(s[:cut] + "\r\n")
			s = " " + s[cut:]
		}
		b.WriteString(s + "\r\n")
	}
	day := func(d deals.Date) string { return strings.ReplaceAll(string(d), "-", "") }
	stamp := now.UTC().Format("20060102T150405Z")

	line("BEGIN:VCALENDAR")
	line("VERSION:2.0")
	line("PRODID:-//KTHAIS//Lucid//EN")
	line("CALSCALE:GREGORIAN")
	line("METHOD:PUBLISH")
	line("X-WR-CALNAME:" + text(name))
	line("REFRESH-INTERVAL;VALUE=DURATION:PT1H")
	line("X-PUBLISHED-TTL:PT1H")
	for _, e := range entries {
		end, err := time.Parse(time.DateOnly, string(e.End))
		if err != nil {
			continue
		}
		line("BEGIN:VEVENT")
		line("UID:" + e.UID + "@lucid.kthais.com")
		line("DTSTAMP:" + stamp)
		line("DTSTART;VALUE=DATE:" + day(e.Start))
		line("DTEND;VALUE=DATE:" + end.AddDate(0, 0, 1).Format("20060102")) // the day after: DTEND is exclusive
		if e.RRule != "" {
			line("RRULE:" + e.RRule)
		}
		if len(e.Except) > 0 {
			days := make([]string, len(e.Except))
			for i, d := range e.Except {
				days[i] = day(d)
			}
			line("EXDATE;VALUE=DATE:" + strings.Join(days, ","))
		}
		line("SUMMARY:" + text(e.Summary))
		line("TRANSP:TRANSPARENT")
		line("END:VEVENT")
	}
	line("END:VCALENDAR")
	return []byte(b.String())
}

// text escapes an iCalendar TEXT value.
func text(s string) string {
	return strings.NewReplacer(`\`, `\\`, ";", `\;`, ",", `\,`, "\r\n", `\n`, "\n", `\n`, "\r", `\n`).Replace(s)
}
