BEGIN;

CREATE TABLE lokama.categories (
    code text PRIMARY KEY,
    label text NOT NULL UNIQUE
);
INSERT INTO lokama.categories (code, label) VALUES
    ('makanan', 'Makanan'), ('minuman', 'Minuman'), ('kerajinan', 'Kerajinan'),
    ('fesyen', 'Fesyen'), ('rumah-tangga', 'Rumah Tangga'), ('lainnya', 'Lainnya');

ALTER TABLE lokama.businesses
    ADD COLUMN category text NOT NULL DEFAULT 'lainnya' REFERENCES lokama.categories (code),
    ADD COLUMN public_latitude double precision,
    ADD COLUMN public_longitude double precision,
    ADD CONSTRAINT public_coordinates CHECK (
        (public_latitude IS NULL AND public_longitude IS NULL)
        OR (public_latitude IS NOT NULL AND public_longitude IS NOT NULL
            AND public_latitude BETWEEN -11.5 AND 6.1 AND public_longitude BETWEEN 94.8 AND 141.2));
GRANT UPDATE (name, city, description, supplies_products, accepts_consignment, category,
    public_latitude, public_longitude) ON lokama.businesses TO lokama_app;

CREATE TABLE lokama.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES lokama.businesses (id),
    name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 90),
    sku text NOT NULL CHECK (char_length(sku) BETWEEN 1 AND 40),
    category text NOT NULL REFERENCES lokama.categories (code),
    unit text NOT NULL CHECK (char_length(unit) BETWEEN 1 AND 20),
    price_amount bigint NOT NULL CHECK (price_amount BETWEEN 0 AND 1000000000),
    visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
    archived boolean NOT NULL DEFAULT false,
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (business_id, sku)
);
CREATE INDEX public_products_by_owner ON lokama.products (business_id, id)
    WHERE visibility = 'public' AND archived = false;

GRANT SELECT ON lokama.categories TO lokama_app;
ALTER TABLE lokama.products ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE (name, sku, category, unit, price_amount, visibility, archived, version)
    ON lokama.products TO lokama_app;
CREATE POLICY api_products ON lokama.products FOR ALL TO lokama_app USING (true) WITH CHECK (true);

COMMIT;
