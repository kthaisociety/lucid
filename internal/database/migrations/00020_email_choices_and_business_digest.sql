-- Which of Lucid's emails each member gets (docs/adr/0020): NULL is their team's default, their own team's
-- emails on and the other team's off. And the business digests sent (docs/adr/0009), so replicas send
-- each member's once a day.

-- +goose Up
ALTER TABLE members ADD COLUMN growth_emails boolean, ADD COLUMN business_digest boolean;

CREATE TABLE business_digests (
    day       date NOT NULL,
    member_id uuid NOT NULL REFERENCES members (id) ON DELETE CASCADE,
    sent_at   timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (day, member_id)
);

-- +goose Down
DROP TABLE business_digests;
ALTER TABLE members DROP COLUMN business_digest, DROP COLUMN growth_emails;
