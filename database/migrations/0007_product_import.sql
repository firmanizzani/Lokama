BEGIN;

CREATE TABLE lokama.product_imports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES lokama.businesses(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    rows jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT now()+interval '30 minutes',
    confirmed_at timestamptz,
    CHECK (jsonb_typeof(rows)='array' AND jsonb_array_length(rows) BETWEEN 1 AND 500)
);
ALTER TABLE lokama.product_imports ENABLE ROW LEVEL SECURITY;
CREATE POLICY api_imports ON lokama.product_imports FOR ALL TO lokama_app USING (true) WITH CHECK (true);
GRANT SELECT,INSERT,UPDATE (confirmed_at) ON lokama.product_imports TO lokama_app;

COMMIT;
