BEGIN;

CREATE TABLE lokama.sales (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    retailer_id uuid NOT NULL REFERENCES lokama.businesses(id),
    actor_user_id uuid NOT NULL REFERENCES lokama.profiles(user_id),
    method text NOT NULL CHECK (method IN ('cash','transfer','qris')),
    total_amount bigint NOT NULL CHECK (total_amount>0),
    cash_received bigint,
    change_amount bigint,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((method='cash' AND cash_received IS NOT NULL AND change_amount IS NOT NULL
        AND cash_received>=total_amount AND change_amount=cash_received-total_amount)
        OR (method<>'cash' AND cash_received IS NULL AND change_amount IS NULL))
);
CREATE INDEX sales_retailer_date ON lokama.sales(retailer_id,created_at DESC,id);

CREATE TABLE lokama.sale_allocations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sale_id uuid NOT NULL REFERENCES lokama.sales(id),
    product_id uuid NOT NULL REFERENCES lokama.products(id),
    batch_id uuid NOT NULL REFERENCES lokama.stock_batches(id),
    shipment_id uuid REFERENCES lokama.shipments(id),
    product_owner_id uuid NOT NULL REFERENCES lokama.businesses(id),
    partnership_id uuid REFERENCES lokama.partnerships(id),
    agreement_id uuid REFERENCES lokama.agreement_versions(id),
    product_name text NOT NULL,
    unit text NOT NULL,
    quantity integer NOT NULL CHECK (quantity>0),
    unit_sale_price bigint NOT NULL CHECK (unit_sale_price>0),
    unit_settlement_price bigint NOT NULL CHECK (unit_settlement_price BETWEEN 0 AND unit_sale_price),
    FOREIGN KEY (product_owner_id,product_id) REFERENCES lokama.products(business_id,id),
    FOREIGN KEY (partnership_id,agreement_id) REFERENCES lokama.agreement_versions(partnership_id,id),
    CHECK ((shipment_id IS NULL AND partnership_id IS NULL AND agreement_id IS NULL AND unit_settlement_price=0)
          OR (shipment_id IS NOT NULL AND partnership_id IS NOT NULL AND agreement_id IS NOT NULL AND unit_settlement_price>0))
);
CREATE INDEX sale_allocations_sale ON lokama.sale_allocations(sale_id);
CREATE INDEX sale_allocations_owner ON lokama.sale_allocations(product_owner_id,sale_id) WHERE partnership_id IS NOT NULL;

CREATE TABLE lokama.payable_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    partnership_id uuid NOT NULL REFERENCES lokama.partnerships(id),
    allocation_id uuid NOT NULL REFERENCES lokama.sale_allocations(id),
    kind text NOT NULL DEFAULT 'sale' CHECK (kind IN ('sale','correction')),
    amount bigint NOT NULL CHECK (amount<>0),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((kind='sale' AND amount>0) OR (kind='correction' AND amount<0))
);
CREATE UNIQUE INDEX payable_one_sale ON lokama.payable_events(allocation_id) WHERE kind='sale';
CREATE INDEX payable_period ON lokama.payable_events(partnership_id,created_at,id);

CREATE TABLE lokama.invoices (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    partnership_id uuid NOT NULL REFERENCES lokama.partnerships(id),
    period_start date NOT NULL,
    period_end date NOT NULL,
    due_date date NOT NULL,
    total_amount bigint NOT NULL CHECK (total_amount>=0),
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (period_start<=period_end AND period_end<=due_date),
    UNIQUE (partnership_id,period_start,period_end)
);
CREATE TABLE lokama.invoice_items (
    invoice_id uuid NOT NULL REFERENCES lokama.invoices(id),
    payable_event_id uuid NOT NULL UNIQUE REFERENCES lokama.payable_events(id),
    amount bigint NOT NULL CHECK (amount<>0),
    PRIMARY KEY (invoice_id,payable_event_id)
);

CREATE TABLE lokama.payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_id uuid NOT NULL REFERENCES lokama.invoices(id),
    reported_by uuid NOT NULL REFERENCES lokama.profiles(user_id),
    amount bigint NOT NULL CHECK (amount>0),
    method text NOT NULL CHECK (method IN ('cash','transfer','qris')),
    reference text NOT NULL DEFAULT '' CHECK (char_length(reference)<=120),
    status text NOT NULL DEFAULT 'reported' CHECK (status IN ('reported','confirmed','rejected')),
    created_at timestamptz NOT NULL DEFAULT now(),
    decided_at timestamptz,
    decided_by uuid REFERENCES lokama.profiles(user_id),
    reason text CHECK (char_length(reason)<=300),
    CHECK ((status='reported' AND decided_at IS NULL AND decided_by IS NULL)
       OR (status<>'reported' AND decided_at IS NOT NULL AND decided_by IS NOT NULL))
);
CREATE INDEX invoice_payments ON lokama.payments(invoice_id);

DO $$
DECLARE t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['sales','sale_allocations','payable_events','invoices','invoice_items','payments']
    LOOP
        EXECUTE format('ALTER TABLE lokama.%I ENABLE ROW LEVEL SECURITY',t);
        EXECUTE format('CREATE POLICY api_access ON lokama.%I FOR ALL TO lokama_app USING (true) WITH CHECK (true)',t);
        EXECUTE format('GRANT SELECT, INSERT ON lokama.%I TO lokama_app',t);
    END LOOP;
END $$;

GRANT UPDATE (status,decided_at,decided_by,reason) ON lokama.payments TO lokama_app;
GRANT UPDATE (due_date) ON lokama.invoices TO lokama_app;

COMMIT;
