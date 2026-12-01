BEGIN;

ALTER TABLE lokama.businesses
    ADD COLUMN image_id text UNIQUE CHECK (image_id ~ '^[0-9a-f]{32}$');
ALTER TABLE lokama.products
    ADD COLUMN image_id text UNIQUE CHECK (image_id ~ '^[0-9a-f]{32}$');
GRANT UPDATE (image_id) ON lokama.businesses, lokama.products TO lokama_app;

DO $$
BEGIN
    IF to_regclass('storage.buckets') IS NOT NULL THEN
        INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
        VALUES ('lokama-images', 'lokama-images', false, 2097152, ARRAY['image/jpeg','image/png','image/webp'])
        ON CONFLICT (id) DO UPDATE SET
            public = false,
            file_size_limit = EXCLUDED.file_size_limit,
            allowed_mime_types = EXCLUDED.allowed_mime_types;
    END IF;
END $$;

COMMIT;
