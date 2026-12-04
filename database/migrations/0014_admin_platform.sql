BEGIN;

ALTER TABLE lokama.profiles
    ADD COLUMN email text NOT NULL DEFAULT '',
    ADD COLUMN display_name text NOT NULL DEFAULT '',
    ADD COLUMN verification_status text NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('verified','pending')),
    ADD COLUMN investor_type text NOT NULL DEFAULT 'Individu' CHECK (investor_type IN ('Individu','Institusi')),
    ADD COLUMN region text NOT NULL DEFAULT '',
    ADD COLUMN admin_note text NOT NULL DEFAULT '';

DO $$
BEGIN
    IF to_regclass('auth.users') IS NOT NULL THEN
        UPDATE lokama.profiles p
        SET email = COALESCE(u.email, '')
        FROM auth.users u
        WHERE u.id = p.user_id AND p.email = '';
    END IF;
END $$;

GRANT UPDATE (email, display_name, verification_status, investor_type, region, admin_note) ON lokama.profiles TO lokama_app;

ALTER TABLE lokama.products
    ADD COLUMN moderation_status text NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('published','review','rejected')),
    ADD COLUMN moderation_reason text NOT NULL DEFAULT '',
    ADD COLUMN moderated_at timestamptz,
    ADD COLUMN admin_note text NOT NULL DEFAULT '';

GRANT UPDATE (moderation_status, moderation_reason, moderated_at, admin_note) ON lokama.products TO lokama_app;

ALTER TABLE lokama.partnerships
    ADD COLUMN admin_flag text NOT NULL DEFAULT 'none' CHECK (admin_flag IN ('none','review','complaint')),
    ADD COLUMN admin_flag_note text NOT NULL DEFAULT '',
    ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

GRANT UPDATE (status, admin_flag, admin_flag_note, updated_at) ON lokama.partnerships TO lokama_app;

ALTER TABLE lokama.expansion_plans
    ADD COLUMN review_status text NOT NULL DEFAULT 'approved' CHECK (review_status IN ('approved','in_review','needs_revision','rejected')),
    ADD COLUMN review_note text NOT NULL DEFAULT '',
    ADD COLUMN reviewed_at timestamptz;

GRANT UPDATE (review_status, review_note, reviewed_at) ON lokama.expansion_plans TO lokama_app;

ALTER TABLE lokama.moderation_reports
    ADD COLUMN category text NOT NULL DEFAULT 'Konten Menyesatkan',
    ADD COLUMN has_evidence boolean NOT NULL DEFAULT true,
    ADD COLUMN target_type text NOT NULL DEFAULT 'UMKM' CHECK (target_type IN ('UMKM','Akun')),
    ADD COLUMN rejection_reason text NOT NULL DEFAULT '';

ALTER TABLE lokama.moderation_reports DROP CONSTRAINT IF EXISTS moderation_reports_status_check;
ALTER TABLE lokama.moderation_reports ADD CONSTRAINT moderation_reports_status_check
    CHECK (status IN ('open','in_progress','resolved','dismissed'));

GRANT UPDATE (category, has_evidence, target_type, rejection_reason) ON lokama.moderation_reports TO lokama_app;

CREATE TABLE lokama.support_tickets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number bigint GENERATED ALWAYS AS IDENTITY,
    user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    user_name text NOT NULL DEFAULT '',
    subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 3 AND 160),
    category text NOT NULL CHECK (category IN ('Akun & Profil','Verifikasi','Fitur & Layanan','Peluang Ekspansi')),
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','waiting_response','resolved')),
    message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 3 AND 2000),
    created_at timestamptz NOT NULL DEFAULT now(),
    last_replied_at timestamptz
);
CREATE INDEX support_tickets_recent ON lokama.support_tickets (created_at DESC, id DESC);

CREATE TABLE lokama.support_ticket_replies (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_id uuid NOT NULL REFERENCES lokama.support_tickets(id) ON DELETE CASCADE,
    author_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    sender_name text NOT NULL CHECK (char_length(btrim(sender_name)) BETWEEN 1 AND 100),
    body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX support_ticket_replies_thread ON lokama.support_ticket_replies (ticket_id, created_at ASC);

CREATE TABLE lokama.admin_activity_logs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    admin_name text NOT NULL DEFAULT 'Admin Internal',
    activity text NOT NULL CHECK (char_length(btrim(activity)) BETWEEN 2 AND 160),
    activity_type text NOT NULL CHECK (activity_type IN ('Moderasi Akun','Moderasi Produk','Laporan Pengguna','Bantuan Pengguna')),
    target_id text NOT NULL CHECK (char_length(btrim(target_id)) BETWEEN 1 AND 120),
    detail text NOT NULL CHECK (char_length(btrim(detail)) BETWEEN 1 AND 700),
    short_sentence text NOT NULL DEFAULT '',
    short_target text NOT NULL DEFAULT '',
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX admin_activity_logs_recent ON lokama.admin_activity_logs (created_at DESC, id DESC);

CREATE TABLE lokama.admin_settings (
    user_id uuid PRIMARY KEY REFERENCES lokama.profiles(user_id),
    full_name text NOT NULL DEFAULT 'Admin Internal',
    role_title text NOT NULL DEFAULT 'Administrator Lokama',
    email text NOT NULL DEFAULT '',
    phone text NOT NULL DEFAULT '',
    bio text NOT NULL DEFAULT '',
    photo_data text NOT NULL DEFAULT '',
    notifications jsonb NOT NULL DEFAULT '{"newReports":true,"urgentTickets":true,"expansionSubmissions":true,"dailyDigest":false}'::jsonb,
    system_prefs jsonb NOT NULL DEFAULT '{"autoFlagThreshold":"3","productModerationMode":"manual","logRetentionDays":"365","maintenanceBanner":false}'::jsonb,
    updated_at timestamptz NOT NULL DEFAULT now(),
    last_login_at timestamptz NOT NULL DEFAULT now()
);

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['support_tickets','support_ticket_replies','admin_activity_logs','admin_settings']
    LOOP
        EXECUTE format('ALTER TABLE lokama.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY api_access ON lokama.%I FOR ALL TO lokama_app USING (true) WITH CHECK (true)', t);
    END LOOP;
END $$;

GRANT SELECT, INSERT, UPDATE ON lokama.support_tickets, lokama.admin_settings TO lokama_app;
GRANT SELECT, INSERT ON lokama.support_ticket_replies, lokama.admin_activity_logs TO lokama_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA lokama TO lokama_app;

COMMIT;
