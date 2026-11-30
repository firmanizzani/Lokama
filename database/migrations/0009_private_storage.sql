BEGIN;

CREATE TABLE lokama.payment_evidence (
    payment_id uuid PRIMARY KEY REFERENCES lokama.payments(id),
    object_key text NOT NULL UNIQUE,
    media_type text NOT NULL CHECK (media_type IN ('image/png','image/jpeg','application/pdf')),
    size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 1048576),
    created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE lokama.payment_evidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY api_payment_evidence ON lokama.payment_evidence FOR ALL TO lokama_app USING (true) WITH CHECK (true);
GRANT SELECT,INSERT ON lokama.payment_evidence TO lokama_app;

-- Managed Supabase projects have this schema. Embedded database tests do not use Storage.
DO $$
BEGIN
    IF to_regclass('storage.buckets') IS NOT NULL THEN
        INSERT INTO storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
        VALUES ('lokama-payment-evidence','lokama-payment-evidence',false,1048576,ARRAY['image/png','image/jpeg','application/pdf'])
        ON CONFLICT (id) DO NOTHING;
        IF EXISTS (SELECT 1 FROM storage.buckets WHERE id='lokama-payment-evidence' AND public) THEN
            RAISE EXCEPTION 'Bucket bukti setoran harus privat';
        END IF;
    END IF;
END $$;

COMMIT;
