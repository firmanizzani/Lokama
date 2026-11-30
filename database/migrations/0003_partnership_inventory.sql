BEGIN;

ALTER TABLE lokama.products ADD CONSTRAINT product_owner_key UNIQUE (business_id,id);

CREATE TABLE lokama.partnership_opportunities (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id uuid NOT NULL REFERENCES lokama.businesses(id),
    seeking text NOT NULL CHECK (seeking IN ('producer','retailer')),
    title text NOT NULL CHECK (char_length(title) BETWEEN 3 AND 100),
    category text NOT NULL REFERENCES lokama.categories(code),
    region text NOT NULL CHECK (char_length(region) BETWEEN 2 AND 80),
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
    unit text NOT NULL CHECK (char_length(unit) BETWEEN 1 AND 20),
    schedule text NOT NULL CHECK (char_length(schedule) BETWEEN 2 AND 120),
    requirements text NOT NULL DEFAULT '' CHECK (char_length(requirements)<=800),
    status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','closed','archived')),
    version bigint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX open_opportunities ON lokama.partnership_opportunities (created_at DESC,id) WHERE status='published';

CREATE TABLE lokama.applications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    producer_id uuid NOT NULL REFERENCES lokama.businesses(id),
    retailer_id uuid NOT NULL REFERENCES lokama.businesses(id),
    product_id uuid NOT NULL,
    initiated_by uuid NOT NULL REFERENCES lokama.businesses(id),
    opportunity_id uuid REFERENCES lokama.partnership_opportunities(id),
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
    schedule text NOT NULL CHECK (char_length(schedule) BETWEEN 2 AND 120),
    note text NOT NULL DEFAULT '' CHECK (char_length(note)<=800),
    status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','rejected','withdrawn')),
    version bigint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (producer_id,product_id) REFERENCES lokama.products (business_id,id),
    CHECK (producer_id<>retailer_id AND initiated_by IN (producer_id,retailer_id))
);
CREATE UNIQUE INDEX pending_application_unique ON lokama.applications (producer_id,retailer_id,product_id) WHERE status='pending';

CREATE TABLE lokama.application_comments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id uuid NOT NULL REFERENCES lokama.applications(id),
    author_id uuid NOT NULL REFERENCES lokama.businesses(id),
    body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 800),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX application_comment_history ON lokama.application_comments (application_id,created_at,id);

CREATE TABLE lokama.partnerships (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id uuid NOT NULL UNIQUE REFERENCES lokama.applications(id),
    producer_id uuid NOT NULL REFERENCES lokama.businesses(id),
    retailer_id uuid NOT NULL REFERENCES lokama.businesses(id),
    product_id uuid NOT NULL,
    status text NOT NULL DEFAULT 'negotiating' CHECK (status IN ('negotiating','active','ended')),
    version bigint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (producer_id,product_id) REFERENCES lokama.products (business_id,id),
    CHECK (producer_id<>retailer_id)
);
CREATE UNIQUE INDEX current_partnership_unique ON lokama.partnerships(producer_id,retailer_id,product_id) WHERE status<>'ended';

CREATE TABLE lokama.agreement_versions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    partnership_id uuid NOT NULL REFERENCES lokama.partnerships(id),
    revision bigint NOT NULL CHECK (revision>0),
    author_id uuid NOT NULL REFERENCES lokama.businesses(id),
    unit_sale_price bigint NOT NULL CHECK (unit_sale_price BETWEEN 1 AND 1000000000),
    unit_settlement_price bigint NOT NULL CHECK (unit_settlement_price>0 AND unit_settlement_price<=unit_sale_price),
    min_quantity integer NOT NULL CHECK (min_quantity BETWEEN 1 AND 1000000),
    settlement_due_days integer NOT NULL CHECK (settlement_due_days BETWEEN 1 AND 90),
    delivery_terms text NOT NULL CHECK (char_length(delivery_terms) BETWEEN 2 AND 800),
    return_terms text NOT NULL CHECK (char_length(return_terms) BETWEEN 2 AND 800),
    loss_terms text NOT NULL CHECK (char_length(loss_terms) BETWEEN 2 AND 800),
    ending_terms text NOT NULL CHECK (char_length(ending_terms) BETWEEN 2 AND 800),
    state text NOT NULL DEFAULT 'proposed' CHECK (state IN ('proposed','active','superseded')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (partnership_id,revision),
    UNIQUE (partnership_id,id)
);
CREATE UNIQUE INDEX one_active_agreement ON lokama.agreement_versions (partnership_id) WHERE state='active';
CREATE UNIQUE INDEX one_proposed_agreement ON lokama.agreement_versions (partnership_id) WHERE state='proposed';

CREATE TABLE lokama.agreement_acceptances (
    agreement_id uuid NOT NULL REFERENCES lokama.agreement_versions(id),
    business_id uuid NOT NULL REFERENCES lokama.businesses(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    accepted_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (agreement_id,business_id)
);

CREATE TABLE lokama.stock_batches (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id uuid NOT NULL REFERENCES lokama.businesses(id),
    product_id uuid NOT NULL,
    lot_code text NOT NULL CHECK (char_length(lot_code) BETWEEN 1 AND 40),
    expires_on date,
    opening_quantity integer NOT NULL CHECK (opening_quantity BETWEEN 1 AND 1000000),
    available_quantity integer NOT NULL CHECK (available_quantity>=0),
    version bigint NOT NULL DEFAULT 1,
    created_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (owner_id,product_id) REFERENCES lokama.products(business_id,id),
    UNIQUE (owner_id,product_id,lot_code),
    UNIQUE (id,owner_id,product_id)
);

CREATE TABLE lokama.shipments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    partnership_id uuid NOT NULL REFERENCES lokama.partnerships(id),
    agreement_id uuid NOT NULL,
    producer_id uuid NOT NULL REFERENCES lokama.businesses(id),
    retailer_id uuid NOT NULL REFERENCES lokama.businesses(id),
    product_id uuid NOT NULL,
    batch_id uuid NOT NULL,
    quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 1000000),
    received_quantity integer NOT NULL DEFAULT 0 CHECK (received_quantity>=0 AND received_quantity<=quantity),
    available_quantity integer NOT NULL DEFAULT 0 CHECK (available_quantity>=0 AND available_quantity<=received_quantity),
    status text NOT NULL DEFAULT 'in_transit' CHECK (status IN ('in_transit','partially_received','received')),
    version bigint NOT NULL DEFAULT 1,
    dispatched_at timestamptz NOT NULL DEFAULT now(),
    FOREIGN KEY (partnership_id,agreement_id) REFERENCES lokama.agreement_versions(partnership_id,id),
    FOREIGN KEY (batch_id,producer_id,product_id) REFERENCES lokama.stock_batches(id,owner_id,product_id),
    CHECK (producer_id<>retailer_id)
);

CREATE TABLE lokama.shipment_receipts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shipment_id uuid NOT NULL REFERENCES lokama.shipments(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    quantity integer NOT NULL CHECK (quantity>0),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE lokama.stock_movements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    batch_id uuid NOT NULL REFERENCES lokama.stock_batches(id),
    shipment_id uuid REFERENCES lokama.shipments(id),
    owner_id uuid NOT NULL REFERENCES lokama.businesses(id),
    holder_id uuid NOT NULL REFERENCES lokama.businesses(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    source_id uuid NOT NULL,
    source_kind text NOT NULL CHECK (source_kind IN ('opening','dispatch','receipt','sale','return','adjustment','correction')),
    bucket text NOT NULL CHECK (bucket IN ('own','transit','consignment','hold','damaged')),
    quantity_delta integer NOT NULL CHECK (quantity_delta<>0),
    occurred_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (source_kind,source_id,batch_id,bucket,holder_id,quantity_delta)
);
CREATE INDEX stock_movements_owner ON lokama.stock_movements(owner_id,occurred_at DESC);
CREATE INDEX stock_movements_holder ON lokama.stock_movements(holder_id,occurred_at DESC);

CREATE TABLE lokama.operation_keys (
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    operation text NOT NULL,
    key uuid NOT NULL,
    request_hash bytea NOT NULL,
    response jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (actor_user_id,operation,key)
);

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['partnership_opportunities','applications','application_comments','partnerships',
        'agreement_versions','agreement_acceptances','stock_batches','shipments','shipment_receipts','stock_movements','operation_keys']
    LOOP
        EXECUTE format('ALTER TABLE lokama.%I ENABLE ROW LEVEL SECURITY',t);
        EXECUTE format('CREATE POLICY api_access ON lokama.%I FOR ALL TO lokama_app USING (true) WITH CHECK (true)',t);
        EXECUTE format('GRANT SELECT, INSERT ON lokama.%I TO lokama_app',t);
    END LOOP;
END $$;

GRANT UPDATE (status,version) ON lokama.partnership_opportunities TO lokama_app;
GRANT UPDATE (status,version) ON lokama.applications TO lokama_app;
GRANT UPDATE (status,version) ON lokama.partnerships TO lokama_app;
GRANT UPDATE (state) ON lokama.agreement_versions TO lokama_app;
GRANT UPDATE (available_quantity,version) ON lokama.stock_batches TO lokama_app;
GRANT UPDATE (received_quantity,available_quantity,status,version) ON lokama.shipments TO lokama_app;
GRANT UPDATE (response) ON lokama.operation_keys TO lokama_app;

COMMIT;
