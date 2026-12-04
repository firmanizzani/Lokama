BEGIN;

CREATE TABLE lokama.partner_chat_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id uuid NOT NULL REFERENCES lokama.businesses(id),
    recipient_id uuid NOT NULL REFERENCES lokama.businesses(id),
    body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 1200),
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    read_at timestamptz,
    CHECK (sender_id <> recipient_id)
);

CREATE INDEX partner_chat_sender_thread
    ON lokama.partner_chat_messages (sender_id, recipient_id, created_at DESC, id DESC);
CREATE INDEX partner_chat_recipient_thread
    ON lokama.partner_chat_messages (recipient_id, sender_id, created_at DESC, id DESC);
CREATE INDEX partner_chat_unread
    ON lokama.partner_chat_messages (recipient_id) WHERE read_at IS NULL;

ALTER TABLE lokama.partner_chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_partner_chat_messages ON lokama.partner_chat_messages TO lokama_app
    USING (true) WITH CHECK (true);
GRANT SELECT, INSERT, UPDATE (read_at) ON lokama.partner_chat_messages TO lokama_app;

COMMIT;
