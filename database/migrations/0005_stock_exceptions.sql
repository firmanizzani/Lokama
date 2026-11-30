BEGIN;

CREATE TABLE lokama.sale_corrections (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    allocation_id uuid NOT NULL REFERENCES lokama.sale_allocations(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    quantity integer NOT NULL CHECK (quantity>0),
    condition text NOT NULL CHECK (condition IN ('sellable','damaged')),
    reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 500),
    status text NOT NULL CHECK (status IN ('pending','approved','rejected','posted')),
    version bigint NOT NULL DEFAULT 1,
    decided_by uuid REFERENCES lokama.profiles(user_id),
    decided_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    posted_at timestamptz
);
CREATE INDEX corrections_by_allocation ON lokama.sale_corrections(allocation_id,status);

ALTER TABLE lokama.payable_events ADD COLUMN correction_id uuid UNIQUE REFERENCES lokama.sale_corrections(id);
ALTER TABLE lokama.payable_events ADD CONSTRAINT correction_event_source
    CHECK ((kind='sale' AND correction_id IS NULL) OR (kind='correction' AND correction_id IS NOT NULL));

CREATE TABLE lokama.return_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id uuid NOT NULL REFERENCES lokama.shipments(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    quantity integer NOT NULL CHECK (quantity>0),
    kind text NOT NULL CHECK (kind IN ('unsold','damaged','expired')),
    reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 500),
    status text NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested','approved','rejected','dispatched','received')),
    version bigint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    decision_at timestamptz,
    dispatched_at timestamptz,
    received_at timestamptz
);
CREATE INDEX return_requests_by_shipment ON lokama.return_requests(shipment_id,created_at DESC);

CREATE TABLE lokama.reconciliation_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id uuid NOT NULL REFERENCES lokama.shipments(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    expected_quantity integer NOT NULL CHECK (expected_quantity>=0),
    actual_quantity integer NOT NULL CHECK (actual_quantity>=0 AND actual_quantity<>expected_quantity),
    stock_version bigint NOT NULL,
    reason text NOT NULL CHECK (char_length(reason) BETWEEN 3 AND 500),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','rejected','approved','posted')),
    version bigint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz,
    posted_at timestamptz
);
CREATE UNIQUE INDEX open_reconciliation_for_shipment ON lokama.reconciliation_sessions(shipment_id)
 WHERE status IN ('pending','approved');

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['sale_corrections','return_requests','reconciliation_sessions']
    LOOP
        EXECUTE format('ALTER TABLE lokama.%I ENABLE ROW LEVEL SECURITY',t);
        EXECUTE format('CREATE POLICY api_access ON lokama.%I FOR ALL TO lokama_app USING (true) WITH CHECK (true)',t);
        EXECUTE format('GRANT SELECT, INSERT ON lokama.%I TO lokama_app',t);
    END LOOP;
END $$;
GRANT UPDATE (status,version,decided_by,decided_at,posted_at) ON lokama.sale_corrections TO lokama_app;
GRANT UPDATE (status,version,decision_at,dispatched_at,received_at) ON lokama.return_requests TO lokama_app;
GRANT UPDATE (status,version,decided_at,posted_at) ON lokama.reconciliation_sessions TO lokama_app;

COMMIT;
