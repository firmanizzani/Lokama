BEGIN;

ALTER TABLE lokama.businesses
    ADD COLUMN owner_name text NOT NULL DEFAULT '' CHECK (char_length(owner_name) <= 90),
    ADD COLUMN owner_phone text NOT NULL DEFAULT '' CHECK (char_length(owner_phone) <= 30),
    ADD COLUMN owner_phone_visibility text NOT NULL DEFAULT 'partners'
        CHECK (owner_phone_visibility IN ('public', 'partners'));

GRANT INSERT (owner_name, owner_phone, owner_phone_visibility),
    UPDATE (owner_name, owner_phone, owner_phone_visibility)
    ON lokama.businesses TO lokama_app;

COMMIT;
