-- Each member's calendar feed (docs/adr/0017): a secret token in a URL that calendar apps subscribe to,
-- since they can't sign in. NULL until the member asks for one.

-- +goose Up
ALTER TABLE members ADD COLUMN calendar_token text UNIQUE;

-- +goose Down
ALTER TABLE members DROP COLUMN calendar_token;
