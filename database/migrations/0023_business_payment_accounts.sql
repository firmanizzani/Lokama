BEGIN;

ALTER TABLE lokama.businesses
    ADD COLUMN payment_bank_name text NOT NULL DEFAULT ''
        CHECK (char_length(payment_bank_name) <= 40),
    ADD COLUMN payment_account_number text NOT NULL DEFAULT ''
        CHECK (char_length(payment_account_number) <= 32),
    ADD COLUMN payment_account_holder text NOT NULL DEFAULT ''
        CHECK (char_length(payment_account_holder) <= 90),
    ADD COLUMN qris_merchant_id text NOT NULL DEFAULT ''
        CHECK (char_length(qris_merchant_id) <= 40);

GRANT INSERT (payment_bank_name, payment_account_number, payment_account_holder, qris_merchant_id),
    UPDATE (payment_bank_name, payment_account_number, payment_account_holder, qris_merchant_id)
    ON lokama.businesses TO lokama_app;

COMMIT;
