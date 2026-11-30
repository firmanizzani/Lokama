BEGIN;

CREATE SCHEMA lokama;
REVOKE ALL ON SCHEMA lokama FROM PUBLIC, anon, authenticated;

CREATE TABLE lokama.profiles (
    user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE RESTRICT,
    role text NOT NULL DEFAULT 'business_manager'
        CHECK (role IN ('business_manager', 'capital_partner', 'admin')),
    status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lokama.businesses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL UNIQUE REFERENCES lokama.profiles (user_id),
    slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
    name text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 90),
    city text NOT NULL CHECK (char_length(city) BETWEEN 2 AND 70),
    description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
    supplies_products boolean NOT NULL,
    accepts_consignment boolean NOT NULL,
    visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'public')),
    version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
    creation_key uuid NOT NULL,
    creation_hash bytea NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (supplies_products OR accepts_consignment)
);

CREATE INDEX businesses_directory ON lokama.businesses (lower(name), id) WHERE visibility = 'public';

ALTER TABLE lokama.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE lokama.businesses ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'lokama_app') THEN
        CREATE ROLE lokama_app NOLOGIN;
    END IF;
END $$;
GRANT USAGE ON SCHEMA lokama TO lokama_app;
GRANT SELECT, INSERT (user_id) ON lokama.profiles TO lokama_app;
GRANT SELECT, INSERT, UPDATE (visibility, version) ON lokama.businesses TO lokama_app;
CREATE POLICY api_profiles ON lokama.profiles FOR ALL TO lokama_app USING (true) WITH CHECK (true);
CREATE POLICY api_businesses ON lokama.businesses FOR ALL TO lokama_app USING (true) WITH CHECK (true);

COMMIT;
