BEGIN;

ALTER TABLE lokama.businesses
    ADD COLUMN public_street_address text NOT NULL DEFAULT ''
    CHECK (public_street_address = '' OR char_length(public_street_address) BETWEEN 3 AND 180);

GRANT INSERT (public_street_address), UPDATE (public_street_address)
    ON lokama.businesses TO lokama_app;

COMMIT;
