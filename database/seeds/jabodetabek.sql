-- The runner loads pg_temp.demo_region_input using the reviewed JSON fixtures.
BEGIN;
SET LOCAL TIME ZONE 'Asia/Jakarta';
SELECT pg_advisory_xact_lock(314150235);
CREATE OR REPLACE FUNCTION pg_temp.region_id(value text) RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT md5('lokama-'||COALESCE(NULLIF(current_setting('lokama.demo_batch',true),''),'jabodetabek-v1')||':'||value)::uuid $$;

INSERT INTO lokama.profiles(user_id,role,sandbox_participant)
SELECT owner_id,'business_manager',true FROM demo_region_input ON CONFLICT DO NOTHING;
INSERT INTO lokama.businesses(id,owner_id,slug,name,city,description,category,supplies_products,accepts_consignment,
    visibility,public_latitude,public_longitude,creation_key,creation_hash)
SELECT pg_temp.region_id(slug),owner_id,slug,name,city,
    'UMKM demo Lokama di '||area||', '||city||'. Menyediakan produk lokal dan terbuka untuk kemitraan titip jual. Profil dan lokasi ini adalah data simulasi.',
    category,true,true,'public',latitude,longitude,pg_temp.region_id(slug||'-creation'),decode('00','hex')
FROM demo_region_input ON CONFLICT DO NOTHING;

CREATE TEMP TABLE demo_region_products ON COMMIT DROP AS
SELECT pg_temp.region_id(i.slug||'-product-'||p.ordinality) AS id,pg_temp.region_id(i.slug) AS business_id,
    i.owner_id,i.slug,i.category,i.unit,(p.value->>0) AS name,(p.value->>1)::bigint AS price,p.ordinality AS n
FROM demo_region_input i CROSS JOIN LATERAL jsonb_array_elements(i.products) WITH ORDINALITY p(value,ordinality);
INSERT INTO lokama.products(id,business_id,name,sku,category,unit,price_amount,visibility)
SELECT id,business_id,name,
    CASE WHEN current_setting('lokama.demo_batch',true)='nusantara-v1' THEN 'NUS-' ELSE 'JBD-' END||upper(substring(md5(slug) FROM 1 FOR 8))||'-'||n,
    category,unit,price,'public'
FROM demo_region_products ON CONFLICT DO NOTHING;
INSERT INTO lokama.stock_batches(id,owner_id,product_id,lot_code,expires_on,opening_quantity,available_quantity,created_at)
SELECT pg_temp.region_id(id||'-batch'),business_id,id,
    CASE WHEN current_setting('lokama.demo_batch',true)='nusantara-v1' THEN 'DEMO-NUS-' ELSE 'DEMO-JBD-' END||n,
    CASE WHEN category IN ('makanan','minuman') THEN current_date+60 ELSE NULL END,120,120,now()-interval '31 days'
FROM demo_region_products ON CONFLICT DO NOTHING;
INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at)
SELECT pg_temp.region_id(id||'-batch'),business_id,business_id,owner_id,pg_temp.region_id(id||'-batch'),
    'opening','own',120,now()-interval '31 days' FROM demo_region_products ON CONFLICT DO NOTHING;

DO $$
DECLARE shop record; item record; day integer; sale uuid; stamp timestamptz; total bigint; qty integer;
BEGIN
    FOR shop IN SELECT * FROM demo_region_input LOOP
        FOR day IN 0..11 LOOP
            sale:=pg_temp.region_id(shop.slug||'-sale-'||day);
            stamp:=LEAST(((current_date-day*2)::text||' 10:00:00+07')::timestamptz,now());
            qty:=1+day%3;
            SELECT sum(price*qty) INTO total FROM demo_region_products WHERE slug=shop.slug AND n IN (1+day%5,1+(day+1)%5);
            INSERT INTO lokama.sales(id,retailer_id,actor_user_id,method,total_amount,cash_received,change_amount,created_at)
            VALUES(sale,pg_temp.region_id(shop.slug),shop.owner_id,(ARRAY['cash','qris','transfer'])[1+day%3],total,
                CASE WHEN day%3=0 THEN total+5000 END,CASE WHEN day%3=0 THEN 5000 END,stamp) ON CONFLICT DO NOTHING;
            IF NOT FOUND THEN CONTINUE; END IF;
            FOR item IN SELECT * FROM demo_region_products WHERE slug=shop.slug AND n IN (1+day%5,1+(day+1)%5) LOOP
                INSERT INTO lokama.sale_allocations(id,sale_id,product_id,batch_id,product_owner_id,product_name,unit,quantity,unit_sale_price,unit_settlement_price)
                VALUES(pg_temp.region_id(sale||'-'||item.id),sale,item.id,pg_temp.region_id(item.id||'-batch'),item.business_id,item.name,item.unit,qty,item.price,0);
                UPDATE lokama.stock_batches SET available_quantity=available_quantity-qty,version=version+1 WHERE id=pg_temp.region_id(item.id||'-batch');
                INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at)
                VALUES(pg_temp.region_id(item.id||'-batch'),item.business_id,item.business_id,shop.owner_id,sale,'sale','own',-qty,stamp);
            END LOOP;
        END LOOP;
    END LOOP;
END $$;
INSERT INTO lokama.partnership_opportunities(id,business_id,seeking,title,category,region,quantity,unit,schedule,requirements,status)
SELECT pg_temp.region_id(slug||'-opportunity'),pg_temp.region_id(slug),'retailer',
    'Mencari mitra titip jual di '||area,category,city,30,unit,'Dua kali seminggu, sesuai kesepakatan',
    'Peluang simulasi. Diutamakan toko sekitar '||area||' dengan tempat penyimpanan sesuai jenis produk.','published'
FROM demo_region_input ON CONFLICT DO NOTHING;
COMMIT;
