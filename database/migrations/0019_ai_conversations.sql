BEGIN;

ALTER TABLE lokama.ai_drafts
    ADD COLUMN IF NOT EXISTS cancelled_at timestamptz,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

GRANT UPDATE (product_id, quantity, lot_code, expires_on, expires_at, cancelled_at, updated_at)
    ON lokama.ai_drafts TO lokama_app;

CREATE TABLE lokama.ai_conversations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    business_id uuid NOT NULL REFERENCES lokama.businesses(id),
    context jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    cleared_at timestamptz
);

CREATE TABLE lokama.ai_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid NOT NULL REFERENCES lokama.ai_conversations(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('user', 'assistant')),
    content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 8000),
    payload jsonb,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX ai_conversations_owner
    ON lokama.ai_conversations (actor_user_id, business_id, updated_at DESC)
    WHERE cleared_at IS NULL;

CREATE INDEX ai_messages_conv
    ON lokama.ai_messages (conversation_id, created_at ASC, id ASC);

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['ai_conversations', 'ai_messages']
    LOOP
        EXECUTE format('ALTER TABLE lokama.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY api_access ON lokama.%I FOR ALL TO lokama_app USING (true) WITH CHECK (true)', t);
        EXECUTE format('GRANT SELECT, INSERT ON lokama.%I TO lokama_app', t);
    END LOOP;
END $$;

GRANT UPDATE (context, updated_at, cleared_at) ON lokama.ai_conversations TO lokama_app;

COMMIT;
