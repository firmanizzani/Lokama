BEGIN;

ALTER TABLE lokama.profiles ADD COLUMN sandbox_participant boolean NOT NULL DEFAULT false;

CREATE TABLE lokama.expansion_plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES lokama.businesses(id),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','closed')),
    revision bigint NOT NULL DEFAULT 1 CHECK (revision>0),
    title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 120),
    objective text NOT NULL CHECK (char_length(objective) BETWEEN 3 AND 800),
    public_summary text NOT NULL CHECK (char_length(public_summary) BETWEEN 3 AND 500),
    funding_need bigint NOT NULL CHECK (funding_need BETWEEN 1 AND 1000000000000),
    budget jsonb NOT NULL CHECK (jsonb_typeof(budget)='array' AND jsonb_array_length(budget) BETWEEN 1 AND 20),
    current_capacity integer NOT NULL CHECK (current_capacity >= 0),
    target_capacity integer NOT NULL CHECK (target_capacity > current_capacity),
    capacity_unit text NOT NULL CHECK (char_length(capacity_unit) BETWEEN 1 AND 40),
    assumptions text NOT NULL CHECK (char_length(assumptions) BETWEEN 3 AND 800),
    risks text NOT NULL CHECK (char_length(risks) BETWEEN 3 AND 800),
    mode text NOT NULL DEFAULT 'simulation' CHECK (mode='simulation'),
    created_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz
);
CREATE INDEX public_expansion_plans ON lokama.expansion_plans (published_at DESC,id) WHERE status='published';

CREATE TABLE lokama.expansion_snapshots (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id uuid NOT NULL UNIQUE REFERENCES lokama.expansion_plans(id),
    title text NOT NULL DEFAULT 'Ringkasan penjualan simulasi',
    facts jsonb NOT NULL CHECK (jsonb_typeof(facts)='object'),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lokama.expansion_discussions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    plan_id uuid NOT NULL REFERENCES lokama.expansion_plans(id),
    partner_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (plan_id,partner_user_id)
);

CREATE TABLE lokama.discussion_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    discussion_id uuid NOT NULL REFERENCES lokama.expansion_discussions(id),
    author_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    kind text NOT NULL CHECK (kind IN ('message','meeting')),
    body text NOT NULL CHECK (char_length(body) BETWEEN 2 AND 1200),
    meeting_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((kind='message' AND meeting_at IS NULL) OR (kind='meeting' AND meeting_at IS NOT NULL))
);

CREATE TABLE lokama.expansion_access (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    discussion_id uuid NOT NULL REFERENCES lokama.expansion_discussions(id),
    snapshot_id uuid NOT NULL REFERENCES lokama.expansion_snapshots(id),
    purpose text NOT NULL CHECK (char_length(purpose) BETWEEN 3 AND 500),
    status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','approved','rejected','revoked')),
    expires_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz,
    CHECK (status<>'approved' OR expires_at IS NOT NULL)
);
CREATE UNIQUE INDEX expansion_access_open ON lokama.expansion_access(discussion_id,snapshot_id) WHERE status IN ('requested','approved');

CREATE TABLE lokama.discussion_outcomes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    discussion_id uuid NOT NULL REFERENCES lokama.expansion_discussions(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    outcome text NOT NULL CHECK (outcome IN ('needs_revision','closed','further_review')),
    note text NOT NULL CHECK (char_length(note) BETWEEN 3 AND 1000),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lokama.notification_reads (
    user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    event_key text NOT NULL,
    read_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id,event_key)
);

CREATE TABLE lokama.moderation_reports (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    business_id uuid NOT NULL REFERENCES lokama.businesses(id),
    reason text NOT NULL CHECK (char_length(reason) BETWEEN 10 AND 700),
    status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lokama.moderation_actions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    report_id uuid NOT NULL REFERENCES lokama.moderation_reports(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    action text NOT NULL CHECK (action IN ('suspend','restore','dismiss')),
    note text NOT NULL CHECK (char_length(note) BETWEEN 3 AND 700),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX discussion_messages_thread ON lokama.discussion_messages(discussion_id,created_at,id);
DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['expansion_plans','expansion_snapshots','expansion_discussions','discussion_messages','expansion_access',
        'discussion_outcomes','notification_reads','moderation_reports','moderation_actions']
    LOOP
        EXECUTE format('ALTER TABLE lokama.%I ENABLE ROW LEVEL SECURITY',t);
        EXECUTE format('CREATE POLICY api_access ON lokama.%I FOR ALL TO lokama_app USING (true) WITH CHECK (true)',t);
        EXECUTE format('GRANT SELECT, INSERT ON lokama.%I TO lokama_app',t);
    END LOOP;
END $$;
GRANT UPDATE (status,revision,published_at) ON lokama.expansion_plans TO lokama_app;
GRANT UPDATE (status) ON lokama.expansion_discussions TO lokama_app;
GRANT UPDATE (status,expires_at,decided_at) ON lokama.expansion_access TO lokama_app;
GRANT UPDATE (status) ON lokama.moderation_reports TO lokama_app;
GRANT UPDATE (status) ON lokama.profiles TO lokama_app;

COMMIT;
