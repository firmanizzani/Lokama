BEGIN;

ALTER TABLE lokama.businesses
    ADD COLUMN street_address text NOT NULL DEFAULT ''
    CHECK (street_address = '' OR char_length(street_address) BETWEEN 3 AND 180);

GRANT INSERT (street_address), UPDATE (street_address) ON lokama.businesses TO lokama_app;

COMMIT;
