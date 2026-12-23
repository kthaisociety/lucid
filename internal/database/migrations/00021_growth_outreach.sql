-- Growth's outreach (docs/adr/0021): the organisations the growth team reaches out to, their contacts, and
-- the last email or meeting with one of them that Gmail sync or Fathom found.

-- +goose Up
CREATE TABLE growth_organisations (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name                text NOT NULL CHECK (btrim(name) <> ''),
    kind                text NOT NULL CHECK (kind IN ('media', 'student_association', 'high_school', 'professor')),
    part_of             text NOT NULL DEFAULT '', -- THS, a sektion, a professor's school or department
    website             text NOT NULL DEFAULT '',
    about               text NOT NULL DEFAULT '', -- what they write about, or do
    audience            text NOT NULL DEFAULT '',
    instagram_followers integer CHECK (instagram_followers >= 0),
    linkedin_followers  integer CHECK (linkedin_followers >= 0),
    status              text NOT NULL DEFAULT 'not_contacted' CHECK (status IN (
                            'not_contacted', 'contacted', 'replied', 'yes', 'no', 'not_relevant')),
    why                 text NOT NULL DEFAULT '', -- why work with them
    notes               text NOT NULL DEFAULT '',
    last_touch_at       timestamptz,
    last_touch_by       uuid REFERENCES members (id) ON DELETE SET NULL,
    last_touch_kind     text CHECK (last_touch_kind IN ('sent', 'received', 'meeting')),
    created_at          timestamptz NOT NULL DEFAULT now(),
    updated_at          timestamptz NOT NULL DEFAULT now(),
    CHECK ((last_touch_at IS NULL) = (last_touch_kind IS NULL))
);

CREATE TABLE growth_contacts (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organisation_id uuid NOT NULL REFERENCES growth_organisations (id) ON DELETE CASCADE,
    name            text NOT NULL DEFAULT '',
    role            text NOT NULL DEFAULT '',
    email           text NOT NULL DEFAULT '',
    phone           text NOT NULL DEFAULT '',
    position        integer NOT NULL DEFAULT 0, -- their order on the organisation
    CHECK (btrim(name) <> '' OR btrim(email) <> '')
);

CREATE UNIQUE INDEX growth_contacts_email_key ON growth_contacts (organisation_id, lower(email)) WHERE email <> '';
-- Gmail sync looks every email's addresses up here.
CREATE INDEX growth_contacts_email_idx ON growth_contacts (lower(email)) WHERE email <> '';

-- +goose Down
DROP TABLE growth_contacts;
DROP TABLE growth_organisations;
