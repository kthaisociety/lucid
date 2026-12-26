package deals

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"gorm.io/gorm"
)

// Growth's outreach (docs/adr/0021): the organisations the growth team reaches out to, and their contacts.

var (
	OrganisationKinds = []string{"media", "student_association", "high_school", "professor"}
	OutreachStatuses  = []string{"not_contacted", "contacted", "replied", "yes", "no", "not_relevant"}

	ErrOrganisationNotFound = errors.New("organisation not found")
)

// ContactsField is the key ParseOrganisation puts an organisation's contacts under. It isn't a column:
// they replace the organisation's rows in growth_contacts.
const ContactsField = "contacts"

type GrowthOrganisation struct {
	ID                 string `gorm:"type:uuid;default:gen_random_uuid()"`
	Name               string
	Kind               string
	PartOf             string
	Website            string
	About              string
	Audience           string
	InstagramFollowers *int
	LinkedinFollowers  *int
	Status             string
	Why                string
	Notes              string
	// The latest email or meeting with one of its contacts: sent, received or meeting, and who with.
	LastTouchAt     *time.Time
	LastTouchKind   *string
	LastTouchBy     *string
	LastTouchMember *Member         `gorm:"foreignKey:LastTouchBy"`
	Contacts        []GrowthContact `gorm:"foreignKey:OrganisationID"`
	CreatedAt       time.Time
	UpdatedAt       time.Time
}

type GrowthContact struct {
	ID             string `gorm:"type:uuid;default:gen_random_uuid()"`
	OrganisationID string
	Name           string
	Role           string
	Email          string
	Phone          string
	Position       int
}

type OrganisationView struct {
	ID                 string              `json:"id"`
	Name               string              `json:"name"`
	Kind               string              `json:"kind"`
	PartOf             string              `json:"partOf"`
	Website            string              `json:"website"`
	About              string              `json:"about"`
	Audience           string              `json:"audience"`
	InstagramFollowers *int                `json:"instagramFollowers"`
	LinkedinFollowers  *int                `json:"linkedinFollowers"`
	Status             string              `json:"status"`
	Why                string              `json:"why"`
	Notes              string              `json:"notes"`
	Contacts           []GrowthContactView `json:"contacts"`
	LastTouch          *LastTouchView      `json:"lastTouch"`
}

type GrowthContactView struct {
	Name  string `json:"name"`
	Role  string `json:"role"`
	Email string `json:"email"`
	Phone string `json:"phone"`
}

type LastTouchView struct {
	At   string      `json:"at"`
	Kind string      `json:"kind"` // sent, received or meeting
	By   *MemberView `json:"by"`   // the member it was with; null if they've left the team
}

func viewOfOrganisation(o GrowthOrganisation) OrganisationView {
	v := OrganisationView{
		ID: o.ID, Name: o.Name, Kind: o.Kind, PartOf: o.PartOf, Website: o.Website, About: o.About, Audience: o.Audience,
		InstagramFollowers: o.InstagramFollowers, LinkedinFollowers: o.LinkedinFollowers, Status: o.Status, Why: o.Why,
		Notes: o.Notes, Contacts: make([]GrowthContactView, 0, len(o.Contacts)),
	}
	for _, c := range o.Contacts {
		v.Contacts = append(v.Contacts, GrowthContactView{Name: c.Name, Role: c.Role, Email: c.Email, Phone: c.Phone})
	}
	if o.LastTouchAt != nil && o.LastTouchKind != nil {
		v.LastTouch = &LastTouchView{At: o.LastTouchAt.UTC().Format(time.RFC3339), Kind: *o.LastTouchKind}
		if o.LastTouchMember != nil {
			by := viewOfMember(*o.LastTouchMember)
			v.LastTouch.By = &by
		}
	}
	return v
}

func loadOrganisations(tx *gorm.DB) *gorm.DB {
	return tx.Preload("Contacts", func(db *gorm.DB) *gorm.DB { return db.Order("position, id") }).Preload("LastTouchMember")
}

// ListOrganisations returns every organisation, by name: they number in the hundreds at most.
func (s *Store) ListOrganisations(ctx context.Context) ([]OrganisationView, error) {
	var orgs []GrowthOrganisation
	if err := loadOrganisations(s.db.WithContext(ctx)).Order("lower(name), id").Find(&orgs).Error; err != nil {
		return nil, err
	}
	views := make([]OrganisationView, 0, len(orgs))
	for _, o := range orgs {
		views = append(views, viewOfOrganisation(o))
	}
	return views, nil
}

// CreateOrganisation adds one from what ParseOrganisation read; it needs a name and a kind.
func (s *Store) CreateOrganisation(ctx context.Context, cols map[string]any) (OrganisationView, error) {
	if cols["name"] == nil {
		return OrganisationView{}, invalid("an organisation needs a name")
	}
	if cols["kind"] == nil {
		return OrganisationView{}, invalid("kind must be one of %s", strings.Join(OrganisationKinds, ", "))
	}
	contacts, _ := cols[ContactsField].([]GrowthContactView)
	delete(cols, ContactsField)
	var view OrganisationView
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		// Creating from a map doesn't read back the generated id, so it's made first.
		var id string
		if err := tx.Raw("SELECT gen_random_uuid()").Scan(&id).Error; err != nil {
			return err
		}
		cols["id"] = id
		if err := tx.Model(&GrowthOrganisation{}).Create(cols).Error; err != nil {
			return err
		}
		if err := replaceContacts(tx, id, contacts); err != nil {
			return err
		}
		var err error
		view, err = getOrganisation(tx, id)
		return err
	})
	return view, err
}

// UpdateOrganisation sets what ParseOrganisation read; contacts, if given, replace its contacts.
func (s *Store) UpdateOrganisation(ctx context.Context, id string, cols map[string]any) (OrganisationView, error) {
	if !uuidPattern.MatchString(id) {
		return OrganisationView{}, ErrOrganisationNotFound
	}
	contacts, replacing := cols[ContactsField].([]GrowthContactView)
	delete(cols, ContactsField)
	var view OrganisationView
	err := s.db.WithContext(ctx).Transaction(func(tx *gorm.DB) error {
		cols["updated_at"] = time.Now()
		res := tx.Model(&GrowthOrganisation{}).Where("id = ?", id).Updates(cols)
		if res.Error != nil {
			return res.Error
		}
		if res.RowsAffected == 0 {
			return ErrOrganisationNotFound
		}
		if replacing {
			if err := replaceContacts(tx, id, contacts); err != nil {
				return err
			}
		}
		var err error
		view, err = getOrganisation(tx, id)
		return err
	})
	return view, err
}

func (s *Store) DeleteOrganisation(ctx context.Context, id string) error {
	if !uuidPattern.MatchString(id) {
		return ErrOrganisationNotFound
	}
	res := s.db.WithContext(ctx).Where("id = ?", id).Delete(&GrowthOrganisation{})
	if res.Error == nil && res.RowsAffected == 0 {
		return ErrOrganisationNotFound
	}
	return res.Error
}

func getOrganisation(tx *gorm.DB, id string) (OrganisationView, error) {
	var o GrowthOrganisation
	if err := loadOrganisations(tx).Where("id = ?", id).Take(&o).Error; errors.Is(err, gorm.ErrRecordNotFound) {
		return OrganisationView{}, ErrOrganisationNotFound
	} else if err != nil {
		return OrganisationView{}, err
	}
	return viewOfOrganisation(o), nil
}

func replaceContacts(tx *gorm.DB, orgID string, contacts []GrowthContactView) error {
	if err := tx.Where("organisation_id = ?", orgID).Delete(&GrowthContact{}).Error; err != nil {
		return err
	}
	for i, c := range contacts {
		row := GrowthContact{OrganisationID: orgID, Name: c.Name, Role: c.Role, Email: c.Email, Phone: c.Phone, Position: i}
		if err := tx.Create(&row).Error; isUniqueViolation(err) {
			return conflict("%s is on the list twice", c.Email)
		} else if err != nil {
			return err
		}
	}
	return nil
}

// touchOrganisations makes a touchpoint the last touch of these organisations, where it's newer than
// theirs, and lets an email move their status on: ours to Contacted, theirs to Replied, never back
// (docs/adr/0021). direction is the email's, sent or received; a meeting has none.
func touchOrganisations(tx *gorm.DB, ids []string, t Touchpoint, direction string, author *string) error {
	if len(ids) == 0 {
		return nil
	}
	kind := direction
	if t.Type != "email" {
		kind = "meeting"
	}
	err := tx.Exec(`UPDATE growth_organisations SET last_touch_at = ?, last_touch_kind = ?, last_touch_by = ?
		WHERE id IN ? AND (last_touch_at IS NULL OR last_touch_at < ?)`, t.OccurredAt, kind, author, ids, t.OccurredAt).Error
	if err != nil {
		return err
	}
	switch kind {
	case "sent":
		return tx.Exec(`UPDATE growth_organisations SET status = 'contacted' WHERE id IN ? AND status = 'not_contacted'`, ids).Error
	case "received":
		return tx.Exec(`UPDATE growth_organisations SET status = 'replied' WHERE id IN ? AND status IN ('not_contacted', 'contacted')`, ids).Error
	}
	return nil
}

// ParseOrganisation reads a new organisation or a PATCH to one: the fields given, as columns, and
// ContactsField for its contacts. null clears a follower count.
func ParseOrganisation(body []byte) (map[string]any, error) {
	var raw map[string]json.RawMessage
	if err := json.Unmarshal(body, &raw); err != nil {
		return nil, invalid("body must be a JSON object")
	}
	if len(raw) == 0 {
		return nil, invalid("nothing to update")
	}
	texts := map[string]string{"name": "name", "partOf": "part_of", "website": "website", "about": "about",
		"audience": "audience", "why": "why", "notes": "notes"}
	cols := map[string]any{}
	for field, value := range raw {
		switch field {
		case "kind":
			s, err := oneOf(field, value, OrganisationKinds)
			if err != nil {
				return nil, err
			}
			cols["kind"] = s
		case "status":
			s, err := oneOf(field, value, OutreachStatuses)
			if err != nil {
				return nil, err
			}
			cols["status"] = s
		case "instagramFollowers", "linkedinFollowers":
			column := map[string]string{"instagramFollowers": "instagram_followers", "linkedinFollowers": "linkedin_followers"}[field]
			if string(value) == "null" {
				cols[column] = nil
				continue
			}
			var n int
			if json.Unmarshal(value, &n) != nil || n < 0 {
				return nil, invalid("%s must be a whole number, or null", field)
			}
			cols[column] = n
		case ContactsField:
			contacts, err := parseGrowthContacts(value)
			if err != nil {
				return nil, err
			}
			cols[ContactsField] = contacts
		default:
			column, ok := texts[field]
			if !ok {
				return nil, invalid("%s can't be changed", field)
			}
			s, err := text(field, value)
			if err != nil {
				return nil, err
			}
			if field == "website" && s != "" && !isWebAddress(s) {
				return nil, invalid("website must be a web address (https://…)")
			}
			cols[column] = s
		}
	}
	if cols["name"] == "" {
		return nil, invalid("an organisation needs a name")
	}
	return cols, nil
}

func parseGrowthContacts(value json.RawMessage) ([]GrowthContactView, error) {
	var contacts []GrowthContactView
	if string(value) == "null" || json.Unmarshal(value, &contacts) != nil {
		return nil, invalid("contacts must be a list of {name, role, email, phone}")
	}
	seen := map[string]bool{}
	for i := range contacts {
		c := &contacts[i]
		c.Name, c.Role, c.Email, c.Phone = strings.TrimSpace(c.Name), strings.TrimSpace(c.Role), strings.TrimSpace(c.Email), strings.TrimSpace(c.Phone)
		switch email := strings.ToLower(c.Email); {
		case c.Name == "" && c.Email == "":
			return nil, invalid("a contact needs a name or an email")
		case c.Email != "" && !strings.Contains(c.Email, "@"):
			return nil, invalid("%q is not an email address", c.Email)
		case email != "" && seen[email]:
			return nil, invalid("%s is on the list twice", c.Email)
		default:
			seen[email] = true
		}
		if err := tooLong(c.Name, c.Role, c.Email, c.Phone); err != nil {
			return nil, err
		}
	}
	if contacts == nil {
		contacts = []GrowthContactView{}
	}
	return contacts, nil
}
