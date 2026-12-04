BEGIN;
SELECT pg_advisory_xact_lock(314150234);
SET LOCAL TIME ZONE 'Asia/Jakarta';
CREATE OR REPLACE FUNCTION pg_temp.demo_id(value text) RETURNS uuid
LANGUAGE sql IMMUTABLE AS $$ SELECT md5('lokama-demo-v2:' || value)::uuid $$;

DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email IN ('umkm@lokama.com','toko@example.invalid')) THEN
        RAISE EXCEPTION 'Siapkan akun demo umkm@lokama.com atau toko@example.invalid terlebih dahulu';
    END IF;
END $$;

-- Fictional owner records have no password or login identity.
-- Reuse Bu Rina's existing user even if an older demo still uses the legacy email.
INSERT INTO auth.users(id,email)
SELECT pg_temp.demo_id('owner-brownies'),'burina@lokama.com'
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE email IN ('burina@lokama.com','produsen@example.invalid'))
ON CONFLICT DO NOTHING;
INSERT INTO auth.users(id,email) VALUES
    (pg_temp.demo_id('owner-kopi'),'kopi@example.invalid'),
    (pg_temp.demo_id('owner-keripik'),'keripik@example.invalid'),
    (pg_temp.demo_id('owner-kriya'),'kriya@example.invalid'),
    (pg_temp.demo_id('owner-kedai'),'kedai@example.invalid') ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_businesses(key text PRIMARY KEY,owner_id uuid,id uuid) ON COMMIT DROP;
INSERT INTO demo_businesses VALUES ('retailer',
    (SELECT id FROM auth.users WHERE email IN ('umkm@lokama.com','toko@example.invalid') ORDER BY (email='umkm@lokama.com') DESC LIMIT 1),
    pg_temp.demo_id('business-retailer'));
INSERT INTO demo_businesses SELECT v.key,u.id,pg_temp.demo_id('business-'||v.key)
FROM (VALUES ('brownies','burina@lokama.com'),('kopi','kopi@example.invalid'),
    ('keripik','keripik@example.invalid'),('kriya','kriya@example.invalid'),('kedai','kedai@example.invalid')) v(key,email)
JOIN auth.users u ON u.email=v.email OR (v.key='brownies' AND u.email='produsen@example.invalid');
INSERT INTO lokama.profiles(user_id,role,sandbox_participant)
SELECT owner_id,'business_manager',true FROM demo_businesses ON CONFLICT (user_id) DO NOTHING;
UPDATE lokama.profiles SET sandbox_participant=true
WHERE user_id IN (SELECT owner_id FROM demo_businesses) AND role='business_manager';

INSERT INTO lokama.businesses(id,owner_id,slug,name,city,description,category,supplies_products,accepts_consignment,
    visibility,public_latitude,public_longitude,creation_key,creation_hash)
SELECT d.id,d.owner_id,'demo-'||v.slug,v.name,v.city,v.description||' Data contoh Lokama.',v.category,true,v.retailer,
    'public',v.lat,v.lng,pg_temp.demo_id('creation-'||d.key),decode('00','hex')
FROM demo_businesses d JOIN (VALUES
    ('retailer','toko-roti','Toko Roti','Semarang','Roti rumahan dan pilihan camilan titipan UMKM lokal.','makanan',true,-6.982,110.413),
    ('brownies','brownies-bu-rina','Brownies Bu Rina','Semarang','Brownies cokelat dan kue panggang segar untuk kedai dan toko oleh-oleh.','makanan',false,-6.985,110.420),
    ('kopi','kopi-lereng','Kopi Lereng','Ungaran','Kopi susu botolan dan biji kopi lokal dari lereng Gunung Ungaran.','minuman',false,-7.139,110.405),
    ('keripik','dapur-mbak-sari','Dapur Mbak Sari','Semarang','Keripik pisang, singkong, dan camilan renyah dalam kemasan siap jual.','makanan',false,-6.993,110.437),
    ('kriya','kriya-nusantara','Kriya Nusantara','Yogyakarta','Tas anyaman dan kerajinan buatan tangan untuk hadiah dan kebutuhan rumah.','kerajinan',false,-7.795,110.369),
    ('kedai','kedai-sore','Kedai Sore','Semarang','Kedai kopi yang menerima titipan roti, kue, dan camilan lokal.','minuman',true,-6.970,110.415)
) v(key,slug,name,city,description,category,retailer,lat,lng) ON v.key=d.key ON CONFLICT (owner_id) DO NOTHING;
UPDATE demo_businesses d SET id=b.id FROM lokama.businesses b WHERE b.owner_id=d.owner_id;
UPDATE lokama.businesses b SET visibility='public',supplies_products=true,accepts_consignment=true,
    public_latitude=COALESCE(public_latitude,-6.982),public_longitude=COALESCE(public_longitude,110.413)
FROM demo_businesses d WHERE d.key='retailer' AND b.id=d.id;

CREATE TEMP TABLE demo_products(key text PRIMARY KEY,id uuid,business_id uuid,price bigint,unit text) ON COMMIT DROP;
INSERT INTO lokama.products(id,business_id,name,sku,category,unit,price_amount,visibility)
SELECT pg_temp.demo_id('product-'||v.key),d.id,v.name,'DEMO-'||upper(v.key),v.category,v.unit,v.price,'public'
FROM demo_businesses d JOIN (VALUES
    ('roti','retailer','Roti Susu Lembut','makanan','buah',8000),
    ('croissant','retailer','Croissant Mentega','makanan','buah',15000),
    ('donat','retailer','Donat Gula Aren','makanan','buah',7000),
    ('brownies','brownies','Brownies Cokelat','makanan','kotak',24000),
    ('kukis','brownies','Kukis Choco Chip','makanan','stoples',35000),
    ('bolu','brownies','Bolu Pisang','makanan','kotak',28000),
    ('kopi','kopi','Kopi Susu Gula Aren','minuman','botol',18000),
    ('arabika','kopi','Kopi Arabika Ungaran 200g','minuman','bungkus',65000),
    ('coldbrew','kopi','Cold Brew Original','minuman','botol',22000),
    ('keripik','keripik','Keripik Pisang Cokelat','makanan','bungkus',12000),
    ('singkong','keripik','Keripik Singkong Balado','makanan','bungkus',10000),
    ('kacang','keripik','Kacang Bawang Renyah','makanan','bungkus',15000),
    ('tas','kriya','Tas Anyaman Pandan','kerajinan','buah',85000),
    ('tatakan','kriya','Tatakan Gelas Rotan','kerajinan','set',45000),
    ('keranjang','kriya','Keranjang Serbaguna','kerajinan','buah',60000),
    ('latte','kedai','Es Kopi Latte','minuman','gelas',20000),
    ('teh','kedai','Teh Lemon','minuman','gelas',12000),
    ('cokelat','kedai','Cokelat Susu','minuman','gelas',18000)
) v(key,business,name,category,unit,price) ON v.business=d.key ON CONFLICT DO NOTHING;
INSERT INTO demo_products SELECT lower(substring(p.sku FROM 6)),p.id,p.business_id,p.price_amount,p.unit
FROM lokama.products p JOIN demo_businesses d ON d.id=p.business_id
WHERE p.sku LIKE 'DEMO-%' AND p.id=pg_temp.demo_id('product-'||lower(substring(p.sku FROM 6)));
INSERT INTO lokama.stock_batches(id,owner_id,product_id,lot_code,expires_on,opening_quantity,available_quantity,created_at)
SELECT pg_temp.demo_id('batch-'||p.key),p.business_id,p.id,'DEMO-AWAL-'||upper(p.key),
    CASE WHEN p.key IN ('tas','tatakan','keranjang') THEN NULL ELSE current_date+45 END,1000,1000,now()-interval '32 days'
FROM demo_products p ON CONFLICT DO NOTHING;
INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at)
SELECT b.id,b.owner_id,b.owner_id,d.owner_id,b.id,'opening','own',1000,b.created_at
FROM demo_products p JOIN lokama.stock_batches b ON b.id=pg_temp.demo_id('batch-'||p.key)
JOIN demo_businesses d ON d.id=p.business_id ON CONFLICT DO NOTHING;

DO $$
DECLARE
    r demo_businesses%ROWTYPE; p record; a uuid; g uuid; s uuid; batch uuid; sale uuid; alloc uuid;
    qty integer; own_qty integer; day integer; n integer; stamp timestamptz; total bigint; invoice uuid;
BEGIN
    SELECT * INTO STRICT r FROM demo_businesses WHERE key='retailer';
    FOR p IN SELECT dp.*,d.owner_id FROM demo_products dp JOIN demo_businesses d ON d.id=dp.business_id
        WHERE dp.key IN ('brownies','kopi','keripik') LOOP
        a:=pg_temp.demo_id('partnership-'||p.key); g:=pg_temp.demo_id('agreement-'||p.key);
        s:=pg_temp.demo_id('shipment-'||p.key); batch:=pg_temp.demo_id('batch-'||p.key);
        INSERT INTO lokama.applications(id,producer_id,retailer_id,product_id,initiated_by,quantity,schedule,note,status,created_at)
        VALUES(pg_temp.demo_id('application-'||p.key),p.business_id,r.id,p.id,p.business_id,200,'Setiap Senin dan Kamis',
            'Contoh kerja sama titip jual untuk akun demo.','accepted',now()-interval '32 days') ON CONFLICT DO NOTHING;
        INSERT INTO lokama.partnerships(id,application_id,producer_id,retailer_id,product_id,status,created_at)
        VALUES(a,pg_temp.demo_id('application-'||p.key),p.business_id,r.id,p.id,'active',now()-interval '32 days') ON CONFLICT DO NOTHING;
        INSERT INTO lokama.agreement_versions(id,partnership_id,revision,author_id,unit_sale_price,unit_settlement_price,min_quantity,
            settlement_due_days,delivery_terms,return_terms,loss_terms,ending_terms,state,created_at)
        VALUES(g,a,1,p.business_id,p.price,p.price*3/4,20,7,'Pengiriman Senin dan Kamis sebelum pukul 10.00.',
            'Produk layak jual dapat diretur sebelum kedaluwarsa.','Selisih dicocokkan bersama saat stok opname.',
            'Pemberitahuan tujuh hari sebelum kerja sama berakhir.','active',now()-interval '32 days') ON CONFLICT DO NOTHING;
        INSERT INTO lokama.agreement_acceptances(agreement_id,business_id,actor_user_id)
        VALUES(g,p.business_id,p.owner_id),(g,r.id,r.owner_id) ON CONFLICT DO NOTHING;
        INSERT INTO lokama.shipments(id,partnership_id,agreement_id,producer_id,retailer_id,product_id,batch_id,quantity,
            received_quantity,available_quantity,status,dispatched_at)
        VALUES(s,a,g,p.business_id,r.id,p.id,batch,200,200,200,'received',now()-interval '31 days') ON CONFLICT DO NOTHING;
        IF FOUND THEN
            UPDATE lokama.stock_batches SET available_quantity=available_quantity-200,version=version+1 WHERE id=batch;
            INSERT INTO lokama.shipment_receipts(id,shipment_id,actor_user_id,quantity,created_at)
            VALUES(pg_temp.demo_id('receipt-'||p.key),s,r.owner_id,200,now()-interval '31 days');
            INSERT INTO lokama.stock_movements(batch_id,shipment_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at)
            VALUES(batch,s,p.business_id,p.business_id,p.owner_id,s,'dispatch','own',-200,now()-interval '31 days'),
                (batch,s,p.business_id,r.id,p.owner_id,s,'dispatch','transit',200,now()-interval '31 days'),
                (batch,s,p.business_id,r.id,r.owner_id,pg_temp.demo_id('receipt-'||p.key),'receipt','transit',-200,now()-interval '31 days'),
                (batch,s,p.business_id,r.id,r.owner_id,pg_temp.demo_id('receipt-'||p.key),'receipt','consignment',200,now()-interval '31 days');
        END IF;
    END LOOP;
    FOR day IN 0..29 LOOP
        FOR n IN 1..2 LOOP
            sale:=pg_temp.demo_id('sale-retailer-'||day||'-'||n);
            stamp:=LEAST(((current_date-day)::text||' 09:00:00+07')::timestamptz+(n-1)*interval '3 hours',now());
            qty:=1+(day+n)%3; own_qty:=1+(day+n)%4;
            SELECT * INTO STRICT p FROM demo_products WHERE key=(ARRAY['brownies','kopi','keripik'])[1+(day+n)%3];
            total:=qty*p.price+own_qty*8000;
            INSERT INTO lokama.sales(id,retailer_id,actor_user_id,method,total_amount,cash_received,change_amount,created_at)
            VALUES(sale,r.id,r.owner_id,(ARRAY['cash','qris','transfer'])[1+(day+n)%3],total,
                CASE WHEN (day+n)%3=0 THEN total+5000 END,CASE WHEN (day+n)%3=0 THEN 5000 END,stamp) ON CONFLICT DO NOTHING;
            IF NOT FOUND THEN CONTINUE; END IF;
            s:=pg_temp.demo_id('shipment-'||p.key); a:=pg_temp.demo_id('partnership-'||p.key);
            g:=pg_temp.demo_id('agreement-'||p.key); batch:=pg_temp.demo_id('batch-'||p.key);
            alloc:=pg_temp.demo_id('allocation-consignment-'||sale);
            INSERT INTO lokama.sale_allocations(id,sale_id,product_id,batch_id,shipment_id,product_owner_id,partnership_id,agreement_id,
                product_name,unit,quantity,unit_sale_price,unit_settlement_price)
            SELECT alloc,sale,p.id,batch,s,p.business_id,a,g,pr.name,p.unit,qty,p.price,p.price*3/4 FROM lokama.products pr WHERE pr.id=p.id;
            INSERT INTO lokama.payable_events(id,partnership_id,allocation_id,amount,created_at)
            VALUES(pg_temp.demo_id('payable-'||sale),a,alloc,qty*(p.price*3/4),stamp);
            UPDATE lokama.shipments SET available_quantity=available_quantity-qty,version=version+1 WHERE id=s;
            INSERT INTO lokama.stock_movements(batch_id,shipment_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at)
            VALUES(batch,s,p.business_id,r.id,r.owner_id,sale,'sale','consignment',-qty,stamp);
            SELECT * INTO STRICT p FROM demo_products WHERE key='roti'; batch:=pg_temp.demo_id('batch-roti');
            INSERT INTO lokama.sale_allocations(id,sale_id,product_id,batch_id,product_owner_id,product_name,unit,quantity,unit_sale_price,unit_settlement_price)
            VALUES(pg_temp.demo_id('allocation-own-'||sale),sale,p.id,batch,r.id,'Roti Susu Lembut',p.unit,own_qty,8000,0);
            UPDATE lokama.stock_batches SET available_quantity=available_quantity-own_qty,version=version+1 WHERE id=batch;
            INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at)
            VALUES(batch,r.id,r.id,r.owner_id,sale,'sale','own',-own_qty,stamp);
        END LOOP;
    END LOOP;
    FOR p IN SELECT dp.*,d.owner_id FROM demo_products dp JOIN demo_businesses d ON d.id=dp.business_id
        WHERE dp.key IN ('brownies','kopi','keripik') LOOP
        a:=pg_temp.demo_id('partnership-'||p.key); invoice:=pg_temp.demo_id('invoice-'||p.key);
        INSERT INTO lokama.invoices(id,partnership_id,period_start,period_end,due_date,total_amount,created_at)
        SELECT invoice,a,current_date-29,current_date-16,current_date-9,sum(e.amount),now()-interval '15 days'
        FROM lokama.payable_events e JOIN lokama.sale_allocations sa ON sa.id=e.allocation_id JOIN lokama.sales sl ON sl.id=sa.sale_id
        WHERE e.partnership_id=a AND (sl.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN current_date-29 AND current_date-16 ON CONFLICT DO NOTHING;
        IF FOUND THEN
            INSERT INTO lokama.invoice_items(invoice_id,payable_event_id,amount)
            SELECT invoice,e.id,e.amount FROM lokama.payable_events e JOIN lokama.sale_allocations sa ON sa.id=e.allocation_id
            JOIN lokama.sales sl ON sl.id=sa.sale_id WHERE e.partnership_id=a
                AND (sl.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN current_date-29 AND current_date-16;
            SELECT total_amount INTO total FROM lokama.invoices WHERE id=invoice;
            INSERT INTO lokama.payments(id,invoice_id,reported_by,amount,method,reference,status,created_at,decided_at,decided_by)
            VALUES(pg_temp.demo_id('payment-'||p.key),invoice,r.owner_id,CASE WHEN p.key='brownies' THEN total ELSE total/2 END,
                'transfer','DEMO-SETORAN-'||upper(p.key),'confirmed',now()-interval '12 days',now()-interval '12 days',p.owner_id);
            IF p.key='kopi' THEN
                INSERT INTO lokama.payments(id,invoice_id,reported_by,amount,method,reference,status)
                VALUES(pg_temp.demo_id('payment-pending-kopi'),invoice,r.owner_id,total-total/2,'transfer','DEMO-MENUNGGU-KONFIRMASI','reported');
            END IF;
        END IF;
        INSERT INTO lokama.supply_requests(id,partnership_id,actor_user_id,original_quantity,original_needed_on,quantity,needed_on,note)
        VALUES(pg_temp.demo_id('supply-'||p.key),a,r.owner_id,50,current_date+3,50,current_date+3,
            'Data contoh: tambahan pasokan untuk penjualan akhir pekan.') ON CONFLICT DO NOTHING;
    END LOOP;
END $$;

INSERT INTO lokama.partnership_opportunities(id,business_id,seeking,title,category,region,quantity,unit,schedule,requirements,status)
SELECT pg_temp.demo_id('opportunity-'||d.key),d.id,CASE WHEN d.key IN ('retailer','kedai') THEN 'producer' ELSE 'retailer' END,
    CASE d.key WHEN 'retailer' THEN 'Cari camilan lokal untuk Toko Roti' WHEN 'kedai' THEN 'Terima titipan kue dan roti untuk Kedai Sore'
        ELSE 'Mencari toko mitra untuk '||b.name END,b.category,b.city,50,'kemasan','Pengiriman dua kali seminggu',
    'Contoh peluang: kemasan rapi, label komposisi dan tanggal kedaluwarsa.','published'
FROM demo_businesses d JOIN lokama.businesses b ON b.id=d.id WHERE d.key<>'kriya' ON CONFLICT DO NOTHING;
INSERT INTO lokama.stock_batches(id,owner_id,product_id,lot_code,expires_on,opening_quantity,available_quantity)
SELECT pg_temp.demo_id('batch-expiry'),business_id,id,'DEMO-SEGERA-KEDALUWARSA',current_date+2,4,4
FROM demo_products WHERE key='croissant' ON CONFLICT DO NOTHING;
INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta)
SELECT b.id,b.owner_id,b.owner_id,d.owner_id,b.id,'opening','own',4 FROM lokama.stock_batches b
JOIN demo_businesses d ON d.id=b.owner_id WHERE b.id=pg_temp.demo_id('batch-expiry') ON CONFLICT DO NOTHING;
INSERT INTO lokama.expansion_plans(id,business_id,status,title,objective,public_summary,funding_need,budget,current_capacity,
    target_capacity,capacity_unit,assumptions,risks,published_at)
SELECT pg_temp.demo_id('expansion'),id,'published','Tambah kapasitas dapur dan titik titip jual',
    'Simulasi penambahan oven dan rak display untuk melayani lima toko mitra.',
    'Data contoh: mengembangkan produksi roti dan jaringan titip jual di Semarang.',25000000,
    '[{"label":"Oven dan mixer","amount":15000000},{"label":"Rak display mitra","amount":5000000},{"label":"Modal bahan baku","amount":5000000}]'::jsonb,
    100,250,'buah per hari','Permintaan toko mitra stabil dan pasokan bahan baku tersedia.',
    'Permintaan musiman dan kenaikan harga bahan baku perlu dipantau.',now()
FROM demo_businesses WHERE key='retailer' ON CONFLICT DO NOTHING;
COMMIT;
