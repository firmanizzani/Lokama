BEGIN;

CREATE TABLE lokama.supply_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    partnership_id uuid NOT NULL REFERENCES lokama.partnerships(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    original_quantity integer NOT NULL CHECK (original_quantity BETWEEN 1 AND 1000000),
    original_needed_on date NOT NULL,
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
    needed_on date NOT NULL,
    note text NOT NULL DEFAULT '' CHECK (char_length(note)<=500),
    response_note text NOT NULL DEFAULT '' CHECK (char_length(response_note)<=500),
    status text NOT NULL DEFAULT 'requested'
        CHECK (status IN ('requested','alternative','accepted','rejected','withdrawn')),
    version bigint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lokama.supply_fulfillments (
    request_id uuid NOT NULL REFERENCES lokama.supply_requests(id),
    shipment_id uuid NOT NULL UNIQUE REFERENCES lokama.shipments(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (request_id,shipment_id)
);

CREATE TABLE lokama.ai_drafts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    business_id uuid NOT NULL REFERENCES lokama.businesses(id),
    product_id uuid NOT NULL,
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
    lot_code text NOT NULL CHECK (char_length(lot_code) BETWEEN 1 AND 40),
    expires_on date,
    model text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL DEFAULT now()+interval '30 minutes',
    confirmed_batch_id uuid UNIQUE REFERENCES lokama.stock_batches(id),
    FOREIGN KEY (business_id,product_id) REFERENCES lokama.products(business_id,id)
);

CREATE TABLE lokama.ai_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    kind text NOT NULL CHECK (kind IN ('record','analysis')),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ai_actor_quota ON lokama.ai_requests(actor_user_id,created_at);
CREATE INDEX supply_by_partnership ON lokama.supply_requests(partnership_id,created_at DESC);

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['supply_requests','supply_fulfillments','ai_drafts','ai_requests']
    LOOP
        EXECUTE format('ALTER TABLE lokama.%I ENABLE ROW LEVEL SECURITY',t);
        EXECUTE format('CREATE POLICY api_access ON lokama.%I FOR ALL TO lokama_app USING (true) WITH CHECK (true)',t);
        EXECUTE format('GRANT SELECT, INSERT ON lokama.%I TO lokama_app',t);
    END LOOP;
END $$;
GRANT UPDATE (quantity,needed_on,response_note,status,version) ON lokama.supply_requests TO lokama_app;
GRANT UPDATE (confirmed_batch_id) ON lokama.ai_drafts TO lokama_app;

COMMIT;
