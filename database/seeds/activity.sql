BEGIN;
SET LOCAL TIME ZONE 'Asia/Jakarta';
SELECT pg_advisory_xact_lock(314150299);
CREATE OR REPLACE FUNCTION pg_temp.activity_id(key text) RETURNS uuid LANGUAGE sql IMMUTABLE AS $$ SELECT md5('lokama-activity-v1:'||key)::uuid $$;
CREATE TEMP TABLE activity_investors ON COMMIT DROP AS SELECT * FROM jsonb_to_recordset(current_setting('lokama.activity_investors')::jsonb) AS x(email text,name text,region text,user_id uuid);
CREATE TEMP TABLE protected_main ON COMMIT DROP AS SELECT b.id FROM lokama.businesses b JOIN auth.users u ON u.id=b.owner_id WHERE lower(u.email)='umkm@lokama.com';
CREATE TEMP TABLE protected_partnerships ON COMMIT DROP AS SELECT k.* FROM lokama.partnerships k WHERE k.producer_id IN(SELECT id FROM protected_main) OR k.retailer_id IN(SELECT id FROM protected_main);
DO $$ BEGIN
 IF (SELECT count(*) FROM protected_main)<>1 THEN RAISE EXCEPTION 'Main business not uniquely identified'; END IF;
 IF (SELECT count(*) FROM activity_investors)<>4 THEN RAISE EXCEPTION 'Four investor accounts required'; END IF;
END $$;
INSERT INTO lokama.profiles(user_id,role,status,sandbox_participant,email,display_name,region,verification_status)
SELECT user_id,'capital_partner','active',true,email,name,region,'verified' FROM activity_investors ON CONFLICT(user_id) DO UPDATE SET display_name=EXCLUDED.display_name,email=EXCLUDED.email,region=EXCLUDED.region,sandbox_participant=true;
-- Fill only empty catalogs. Keep all existing photos and products.
INSERT INTO lokama.products(id,business_id,name,sku,category,unit,price_amount,visibility,created_at)
SELECT pg_temp.activity_id('catalog-'||b.id||'-'||x.n),b.id,x.name,'ATK-'||x.n,'lainnya',x.unit,x.price,'public',now()-interval '35 days'
FROM lokama.businesses b CROSS JOIN(VALUES(1,'Buku Catatan A5','buku',18000),(2,'Pulpen Gel Hitam','buah',7000),(3,'Map Dokumen A4','buah',5000))x(n,name,unit,price)
WHERE NOT EXISTS(SELECT 1 FROM lokama.products p WHERE p.business_id=b.id AND NOT p.archived) ON CONFLICT DO NOTHING;
CREATE TEMP TABLE activity_shops ON COMMIT DROP AS SELECT b.*,p.sandbox_participant FROM lokama.businesses b JOIN lokama.profiles p ON p.user_id=b.owner_id WHERE p.status='active';
CREATE TEMP TABLE activity_pairs(producer uuid,retailer uuid,state text,seq integer,PRIMARY KEY(state,seq)) ON COMMIT DROP;
CREATE TEMP TABLE activity_used(id uuid PRIMARY KEY) ON COMMIT DROP;
DO $$ DECLARE n integer; needed integer; pair record; lone record; BEGIN
 SELECT 27-count(*) INTO needed FROM lokama.partnerships k WHERE k.status='active' AND k.id NOT IN(SELECT pg_temp.activity_id('partnership-active-'||i) FROM generate_series(1,24)i);
 IF needed<0 OR needed>24 THEN RAISE EXCEPTION 'Unexpected baseline active partnership count'; END IF;
 FOR n IN 1..needed LOOP
  SELECT a.id AS producer,b.id AS retailer INTO pair FROM activity_shops a CROSS JOIN activity_shops b
  WHERE a.id<>b.id AND a.supplies_products AND b.accepts_consignment AND a.visibility='public' AND b.visibility='public'
   AND a.id NOT IN(SELECT id FROM protected_main) AND b.id NOT IN(SELECT id FROM protected_main)
   AND a.id NOT IN(SELECT id FROM activity_used) AND b.id NOT IN(SELECT id FROM activity_used)
  ORDER BY CASE WHEN a.city=b.city THEN 0 ELSE 1 END,COALESCE(power(a.public_latitude-b.public_latitude,2)+power(a.public_longitude-b.public_longitude,2),9999),a.name,b.name LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not enough eligible businesses'; END IF;
  INSERT INTO activity_pairs VALUES(pair.producer,pair.retailer,'active',n);INSERT INTO activity_used VALUES(pair.producer),(pair.retailer);
 END LOOP;
 INSERT INTO activity_used SELECT producer_id FROM protected_partnerships UNION SELECT retailer_id FROM protected_partnerships ON CONFLICT DO NOTHING;
 n:=0;
 LOOP
  SELECT * INTO lone FROM activity_shops WHERE id NOT IN(SELECT id FROM activity_used) AND supplies_products ORDER BY city,name LIMIT 1;EXIT WHEN NOT FOUND;
  SELECT b.id AS retailer INTO pair FROM activity_shops b WHERE b.id<>lone.id AND b.accepts_consignment AND b.id NOT IN(SELECT id FROM protected_main)
   ORDER BY CASE WHEN b.id NOT IN(SELECT id FROM activity_used) THEN 0 ELSE 1 END,CASE WHEN b.city=lone.city THEN 0 ELSE 1 END,COALESCE(power(b.public_latitude-lone.public_latitude,2)+power(b.public_longitude-lone.public_longitude,2),9999),b.name LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'No historical consignment partner'; END IF;
  n:=n+1;INSERT INTO activity_pairs VALUES(lone.id,pair.retailer,'ended',n);INSERT INTO activity_used VALUES(lone.id),(pair.retailer) ON CONFLICT DO NOTHING;
 END LOOP;
END $$;
DO $$ DECLARE k record; p record; app uuid; part uuid; agr uuid; BEGIN
 FOR k IN SELECT * FROM activity_pairs ORDER BY state,seq LOOP
  SELECT * INTO p FROM lokama.products WHERE business_id=k.producer AND NOT archived AND price_amount>0 ORDER BY image_id IS NULL,name LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Producer catalog unavailable'; END IF;
  app:=pg_temp.activity_id('application-'||k.state||'-'||k.seq);part:=pg_temp.activity_id('partnership-'||k.state||'-'||k.seq);agr:=pg_temp.activity_id('agreement-'||part);
  INSERT INTO lokama.applications(id,producer_id,retailer_id,product_id,initiated_by,quantity,schedule,note,status,created_at)
  VALUES(app,k.producer,k.retailer,p.id,k.producer,60,'Selasa dan Jumat pukul 09.00','Pengiriman bertahap mengikuti penjualan dan ruang pajang toko.','accepted',now()-interval '46 days') ON CONFLICT DO NOTHING;
  INSERT INTO lokama.partnerships(id,application_id,producer_id,retailer_id,product_id,status,created_at,updated_at) VALUES(part,app,k.producer,k.retailer,p.id,k.state,now()-interval '45 days',CASE WHEN k.state='ended' THEN now()-interval '18 days' ELSE now()-interval '3 days' END) ON CONFLICT DO NOTHING;
  INSERT INTO lokama.agreement_versions(id,partnership_id,revision,author_id,unit_sale_price,unit_settlement_price,min_quantity,settlement_due_days,delivery_terms,return_terms,loss_terms,ending_terms,state,created_at)
  VALUES(agr,part,1,k.producer,p.price_amount,GREATEST(1,p.price_amount*3/4),12,7,'Barang dikemas rapi dan dikirim pada jadwal yang disepakati.','Retur barang layak jual disepakati sebelum penjemputan.','Selisih stok diperiksa bersama berdasarkan catatan penerimaan.','Penutupan dilakukan setelah stok dan tagihan diselesaikan.','active',now()-interval '44 days') ON CONFLICT DO NOTHING;
  INSERT INTO lokama.agreement_acceptances(agreement_id,business_id,actor_user_id,accepted_at) SELECT agr,id,owner_id,now()-interval '44 days' FROM activity_shops WHERE id IN(k.producer,k.retailer) ON CONFLICT DO NOTHING;
  INSERT INTO lokama.application_comments(id,application_id,author_id,body,created_at) VALUES(pg_temp.activity_id('application-comment-'||part),app,k.retailer,'Jadwal pengiriman dan harga sudah sesuai. Kami siapkan ruang pajang untuk produk ini.',now()-interval '44 days') ON CONFLICT DO NOTHING;
 END LOOP;
END $$;

-- Dedicated batches isolate this activity from existing stock.
DO $$ DECLARE b record; p record; sale uuid; batch uuid; qty integer; total bigint; stamp timestamptz; d date; start_date date; idx integer; method text; initial integer; BEGIN
 FOR b IN SELECT * FROM activity_shops ORDER BY id LOOP
  FOR p IN SELECT * FROM lokama.products WHERE business_id=b.id AND NOT archived AND price_amount>0 LOOP
   batch:=pg_temp.activity_id('own-batch-'||p.id||'-'||to_char(current_date,'YYYYMM'));initial:=CASE WHEN p.category IN('makanan','minuman') THEN 500 ELSE 150 END;
   INSERT INTO lokama.stock_batches(id,owner_id,product_id,lot_code,expires_on,opening_quantity,available_quantity,created_at) VALUES(batch,b.id,p.id,'ST-'||to_char(current_date,'YYMM')||'-'||left(replace(p.id::text,'-',''),8),CASE WHEN p.category IN('makanan','minuman') THEN current_date+45 END,initial,initial,now()-interval '36 days') ON CONFLICT DO NOTHING;
   IF FOUND THEN INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at) VALUES(batch,b.id,b.id,b.owner_id,batch,'opening','own',initial,now()-interval '36 days'); END IF;
  END LOOP;
  SELECT GREATEST(current_date-29,COALESCE(max((created_at AT TIME ZONE 'Asia/Jakarta')::date)+1,current_date-29)) INTO start_date FROM lokama.sales WHERE retailer_id=b.id;
  d:=start_date;
  WHILE d<=current_date LOOP
   FOR idx IN 1..2 LOOP
    SELECT * INTO p FROM lokama.products WHERE business_id=b.id AND NOT archived AND price_amount>0 ORDER BY name OFFSET ((extract(day FROM d)::int+idx)%GREATEST(1,(SELECT count(*)::int FROM lokama.products WHERE business_id=b.id AND NOT archived AND price_amount>0))) LIMIT 1;
    batch:=pg_temp.activity_id('own-batch-'||p.id||'-'||to_char(current_date,'YYYYMM'));qty:=1+(extract(day FROM d)::int+idx)%4;total:=qty*p.price_amount;
    stamp:=LEAST((d::timestamp+make_interval(hours=>9+idx*3)) AT TIME ZONE 'Asia/Jakarta',now()-interval '3 minutes'+idx*interval '30 seconds');sale:=pg_temp.activity_id('own-sale-'||b.id||'-'||d||'-'||idx);method:=(ARRAY['cash','qris','transfer'])[1+(extract(day FROM d)::int+idx)%3];
    INSERT INTO lokama.sales(id,retailer_id,actor_user_id,method,total_amount,cash_received,change_amount,created_at) VALUES(sale,b.id,b.owner_id,method,total,CASE WHEN method='cash' THEN total+5000 END,CASE WHEN method='cash' THEN 5000 END,stamp) ON CONFLICT DO NOTHING;
    IF FOUND THEN
     INSERT INTO lokama.sale_allocations(id,sale_id,product_id,batch_id,product_owner_id,product_name,unit,quantity,unit_sale_price,unit_settlement_price) VALUES(pg_temp.activity_id('own-allocation-'||sale),sale,p.id,batch,b.id,p.name,p.unit,qty,p.price_amount,0);
     UPDATE lokama.stock_batches SET available_quantity=available_quantity-qty,version=version+1 WHERE id=batch;
     INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at) VALUES(batch,b.id,b.id,b.owner_id,sale,'sale','own',-qty,stamp);
    END IF;
   END LOOP;d:=d+1;
  END LOOP;
 END LOOP;
END $$;
DO $$ DECLARE k record; p record; producer record; retailer record; batch uuid; ship uuid; receipt uuid; sale uuid; alloc uuid; amount integer; qty integer; idx integer; day_offset integer; stamp timestamptz; method text; initial integer; BEGIN
 FOR k IN SELECT a.*,g.id agreement,g.unit_sale_price,g.unit_settlement_price,row_number() OVER(ORDER BY a.id)::int seq FROM lokama.partnerships a JOIN lokama.agreement_versions g ON g.partnership_id=a.id AND g.state='active'
  WHERE a.status='active' OR a.id IN(SELECT pg_temp.activity_id('partnership-ended-'||seq) FROM activity_pairs WHERE activity_pairs.state='ended') LOOP
  SELECT * INTO p FROM lokama.products WHERE id=k.product_id;SELECT * INTO producer FROM activity_shops WHERE id=k.producer_id;SELECT * INTO retailer FROM activity_shops WHERE id=k.retailer_id;
  amount:=CASE WHEN k.status='ended' THEN 24 ELSE 180 END;initial:=amount+60;batch:=pg_temp.activity_id('consignment-batch-'||k.id);ship:=pg_temp.activity_id('shipment-'||k.id);receipt:=pg_temp.activity_id('receipt-'||k.id);
  INSERT INTO lokama.stock_batches(id,owner_id,product_id,lot_code,expires_on,opening_quantity,available_quantity,created_at) VALUES(batch,k.producer_id,p.id,'KR-'||left(replace(k.id::text,'-',''),12),CASE WHEN p.category IN('makanan','minuman') THEN current_date+30 END,initial,initial,now()-interval '36 days') ON CONFLICT DO NOTHING;
  IF FOUND THEN INSERT INTO lokama.stock_movements(batch_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at) VALUES(batch,k.producer_id,k.producer_id,producer.owner_id,batch,'opening','own',initial,now()-interval '36 days'); END IF;
  stamp:=now()-CASE WHEN k.status='ended' THEN interval '28 days' ELSE interval '20 days' END;
  INSERT INTO lokama.shipments(id,partnership_id,agreement_id,producer_id,retailer_id,product_id,batch_id,quantity,received_quantity,available_quantity,status,dispatched_at) VALUES(ship,k.id,k.agreement,k.producer_id,k.retailer_id,p.id,batch,amount,amount,amount,'received',stamp) ON CONFLICT DO NOTHING;
  IF FOUND THEN
   UPDATE lokama.stock_batches SET available_quantity=available_quantity-amount,version=version+1 WHERE id=batch;
   INSERT INTO lokama.shipment_receipts(id,shipment_id,actor_user_id,quantity,created_at) VALUES(receipt,ship,retailer.owner_id,amount,stamp+interval '3 hours');
   INSERT INTO lokama.stock_movements(batch_id,shipment_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at) VALUES
   (batch,ship,k.producer_id,k.producer_id,producer.owner_id,ship,'dispatch','own',-amount,stamp),(batch,ship,k.producer_id,k.retailer_id,producer.owner_id,ship,'dispatch','transit',amount,stamp),
   (batch,ship,k.producer_id,k.retailer_id,retailer.owner_id,receipt,'receipt','transit',-amount,stamp+interval '3 hours'),(batch,ship,k.producer_id,k.retailer_id,retailer.owner_id,receipt,'receipt','consignment',amount,stamp+interval '3 hours');
  END IF;
  FOR idx IN 0..CASE WHEN k.status='ended' THEN 5 ELSE 13 END LOOP
   day_offset:=CASE WHEN k.status='ended' THEN 26-idx ELSE 13-idx END;qty:=CASE WHEN k.status='ended' THEN 4 ELSE 2+(idx+k.seq)%4 END;
   stamp:=LEAST(((current_date-day_offset)::timestamp AT TIME ZONE 'Asia/Jakarta')+interval '14 hours',now()-interval '90 seconds');sale:=pg_temp.activity_id('consignment-sale-'||k.id||'-'||CASE WHEN k.status='ended' THEN idx::text ELSE (current_date-day_offset)::text END);method:=(ARRAY['qris','cash','transfer'])[1+idx%3];
   INSERT INTO lokama.sales(id,retailer_id,actor_user_id,method,total_amount,cash_received,change_amount,created_at) VALUES(sale,k.retailer_id,retailer.owner_id,method,qty*k.unit_sale_price,CASE WHEN method='cash' THEN qty*k.unit_sale_price+5000 END,CASE WHEN method='cash' THEN 5000 END,stamp) ON CONFLICT DO NOTHING;
   IF FOUND THEN
    alloc:=pg_temp.activity_id('consignment-allocation-'||sale);
    INSERT INTO lokama.sale_allocations(id,sale_id,product_id,batch_id,shipment_id,product_owner_id,partnership_id,agreement_id,product_name,unit,quantity,unit_sale_price,unit_settlement_price) VALUES(alloc,sale,p.id,batch,ship,k.producer_id,k.id,k.agreement,p.name,p.unit,qty,k.unit_sale_price,k.unit_settlement_price);
    INSERT INTO lokama.payable_events(id,partnership_id,allocation_id,amount,created_at) VALUES(pg_temp.activity_id('payable-'||sale),k.id,alloc,qty*k.unit_settlement_price,stamp);
    UPDATE lokama.shipments SET available_quantity=available_quantity-qty,version=version+1 WHERE id=ship;
    INSERT INTO lokama.stock_movements(batch_id,shipment_id,owner_id,holder_id,actor_user_id,source_id,source_kind,bucket,quantity_delta,occurred_at) VALUES(batch,ship,k.producer_id,k.retailer_id,retailer.owner_id,sale,'sale','consignment',-qty,stamp);
   END IF;
  END LOOP;
  INSERT INTO lokama.partner_chat_messages(id,sender_id,recipient_id,body,created_at,read_at)
  SELECT pg_temp.activity_id('partner-chat-'||k.id||'-'||v.n),CASE WHEN v.n%2=1 THEN k.producer_id ELSE k.retailer_id END,CASE WHEN v.n%2=1 THEN k.retailer_id ELSE k.producer_id END,v.body,now()-make_interval(days=>5-v.n),CASE WHEN v.n<4 THEN now()-make_interval(days=>4-v.n) END
  FROM(VALUES(1,'Halo, stok '||p.name||' sudah kami siapkan. Pengiriman mengikuti jadwal yang disepakati.'),(2,'Baik, barang sudah diterima dan jumlahnya sesuai. Kami mulai pajang hari ini.'),(3,'Terima kasih. Mohon kabari jika stok sudah mendekati batas pemesanan ulang.'),(4,'Siap. Catatan penjualan dan setoran akan kami perbarui setiap akhir pekan.'))v(n,body) ON CONFLICT DO NOTHING;
  IF k.status='active' THEN
   INSERT INTO lokama.supply_requests(id,partnership_id,actor_user_id,original_quantity,original_needed_on,quantity,needed_on,note,status,created_at) VALUES(pg_temp.activity_id('supply-'||k.id),k.id,retailer.owner_id,24,current_date+3,24,current_date+3,'Mohon kemasan tetap rapi dan jumlah barang diperiksa sebelum dikirim.',CASE WHEN k.seq%2=0 THEN 'accepted' ELSE 'requested' END,now()-interval '1 day') ON CONFLICT DO NOTHING;
  END IF;
 END LOOP;
END $$;

DO $$ DECLARE k record; n integer; start_day date; end_day date; inv uuid; amt bigint; paid bigint; state text; issued timestamptz; BEGIN
 FOR k IN SELECT partner.*,b.owner_id producer_owner,r.owner_id retailer_owner,row_number() OVER(ORDER BY partner.id)::int seq FROM lokama.partnerships partner JOIN lokama.businesses b ON b.id=partner.producer_id JOIN lokama.businesses r ON r.id=partner.retailer_id
  WHERE partner.status='active' OR partner.id IN(SELECT pg_temp.activity_id('partnership-ended-'||seq) FROM activity_pairs WHERE activity_pairs.state='ended') LOOP
  FOR n IN 1..CASE WHEN k.status='ended' THEN 1 ELSE 2 END LOOP
   start_day:=CASE WHEN k.status='ended' THEN current_date-27 WHEN n=1 THEN current_date-14 ELSE current_date-6 END;end_day:=CASE WHEN k.status='ended' THEN current_date-20 WHEN n=1 THEN current_date-7 ELSE current_date-1 END;
   SELECT COALESCE(sum(e.amount),0) INTO amt FROM lokama.payable_events e WHERE e.partnership_id=k.id AND (e.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN start_day AND end_day AND NOT EXISTS(SELECT 1 FROM lokama.invoice_items x WHERE x.payable_event_id=e.id);
   IF amt=0 THEN CONTINUE; END IF;
   inv:=pg_temp.activity_id('invoice-'||k.id||'-'||end_day);issued:=(end_day+1)::timestamp AT TIME ZONE 'Asia/Jakarta';
   INSERT INTO lokama.invoices(id,partnership_id,period_start,period_end,due_date,total_amount,created_at) VALUES(inv,k.id,start_day,end_day,end_day+5,amt,issued) ON CONFLICT DO NOTHING;
   IF FOUND THEN
    INSERT INTO lokama.invoice_items(invoice_id,payable_event_id,amount) SELECT inv,e.id,e.amount FROM lokama.payable_events e WHERE e.partnership_id=k.id AND (e.created_at AT TIME ZONE 'Asia/Jakarta')::date BETWEEN start_day AND end_day AND NOT EXISTS(SELECT 1 FROM lokama.invoice_items x WHERE x.payable_event_id=e.id);
    paid:=CASE WHEN k.status='ended' OR k.seq%4=0 THEN amt WHEN k.seq%4 IN(1,2) THEN amt/2 ELSE 0 END;
    IF paid>0 THEN
     state:=CASE WHEN k.seq%4=2 AND k.status<>'ended' THEN 'reported' ELSE 'confirmed' END;
     INSERT INTO lokama.payments(id,invoice_id,reported_by,amount,method,reference,status,created_at,decided_at,decided_by,reason) VALUES(pg_temp.activity_id('payment-'||inv),inv,k.retailer_owner,paid,'transfer','SET-'||upper(left(replace(inv::text,'-',''),10)),state,LEAST(issued+interval '12 hours',now()-interval '50 minutes'),CASE WHEN state='confirmed' THEN LEAST(issued+interval '14 hours',now()-interval '20 minutes') END,CASE WHEN state='confirmed' THEN k.producer_owner END,CASE WHEN state='confirmed' THEN 'Pembayaran sudah diterima sesuai mutasi rekening.' END);
    END IF;
   END IF;
  END LOOP;
 END LOOP;
END $$;
-- Mature invoices are settled through real payment records, not display labels.
DO $$ DECLARE invoice record; payment record; remaining bigint; stamp timestamptz; BEGIN
 FOR invoice IN SELECT i.*,b.owner_id producer_owner,r.owner_id retailer_owner FROM lokama.invoices i JOIN lokama.partnerships k ON k.id=i.partnership_id JOIN lokama.businesses b ON b.id=k.producer_id JOIN lokama.businesses r ON r.id=k.retailer_id WHERE i.due_date<=current_date ORDER BY i.created_at LOOP
  SELECT invoice.total_amount-COALESCE(sum(p.amount),0) INTO remaining FROM lokama.payments p WHERE p.invoice_id=invoice.id AND p.status='confirmed';
  FOR payment IN SELECT p.* FROM lokama.payments p WHERE p.invoice_id=invoice.id AND p.status='reported' ORDER BY p.created_at LOOP
   IF payment.amount<=remaining THEN
    UPDATE lokama.payments SET status='confirmed',decided_by=invoice.producer_owner,decided_at=GREATEST(created_at,now()-interval '20 minutes'),reason='Setoran diterima dan dicocokkan dengan tagihan.' WHERE id=payment.id;
    remaining:=remaining-payment.amount;
   END IF;
  END LOOP;
  IF remaining>0 THEN
   stamp:=now()-interval '15 minutes';
   INSERT INTO lokama.payments(id,invoice_id,reported_by,amount,method,reference,status,created_at,decided_at,decided_by,reason)
   VALUES(pg_temp.activity_id('settlement-closing-'||invoice.id),invoice.id,invoice.retailer_owner,remaining,'transfer','LNS-'||upper(left(replace(invoice.id::text,'-',''),10)),'confirmed',stamp,stamp+interval '3 minutes',invoice.producer_owner,'Pelunasan diterima sesuai sisa tagihan.') ON CONFLICT DO NOTHING;
  END IF;
 END LOOP;
 -- Keep recent main-account obligations varied while the older invoices are paid.
 FOR invoice IN SELECT i.*,b.owner_id producer_owner,r.owner_id retailer_owner FROM lokama.invoices i JOIN lokama.partnerships k ON k.id=i.partnership_id JOIN lokama.businesses b ON b.id=k.producer_id JOIN lokama.businesses r ON r.id=k.retailer_id WHERE k.retailer_id IN(SELECT id FROM protected_main) AND i.due_date>current_date AND NOT EXISTS(SELECT 1 FROM lokama.payments p WHERE p.invoice_id=i.id) LOOP
  INSERT INTO lokama.payments(id,invoice_id,reported_by,amount,method,reference,status,created_at,decided_at,decided_by,reason)
  VALUES(pg_temp.activity_id('settlement-partial-'||invoice.id),invoice.id,invoice.retailer_owner,GREATEST(1,invoice.total_amount/2),'transfer','ANG-'||upper(left(replace(invoice.id::text,'-',''),10)),'confirmed',now()-interval '2 hours',now()-interval '90 minutes',invoice.producer_owner,'Pembayaran tahap pertama sudah diterima.') ON CONFLICT DO NOTHING;
 END LOOP;
END $$;

-- Redistribute the existing six-store history without deleting messages.
CREATE TEMP TABLE activity_reassign ON COMMIT DROP AS
WITH ranked AS(SELECT d.id,d.partner_user_id,row_number() OVER(ORDER BY CASE WHEN b.id IN(SELECT id FROM protected_main) THEN 0 WHEN b.name='Brownies Bu Rina' THEN 1 WHEN b.name='Kopi Lereng' THEN 2 ELSE 3 END,b.name,d.created_at) n
 FROM lokama.expansion_discussions d JOIN lokama.expansion_plans p ON p.id=d.plan_id JOIN lokama.businesses b ON b.id=p.business_id WHERE d.partner_user_id=(SELECT user_id FROM activity_investors WHERE email='investor@lokama.com'))
SELECT id,partner_user_id old_user,(SELECT user_id FROM activity_investors WHERE email='investor.bima@lokama.com') new_user FROM ranked WHERE n>3;
UPDATE lokama.discussion_messages m SET author_user_id=r.new_user FROM activity_reassign r WHERE m.discussion_id=r.id AND m.author_user_id=r.old_user;
UPDATE lokama.discussion_outcomes o SET actor_user_id=r.new_user FROM activity_reassign r WHERE o.discussion_id=r.id AND o.actor_user_id=r.old_user;
UPDATE lokama.expansion_discussions d SET partner_user_id=r.new_user FROM activity_reassign r WHERE d.id=r.id;
CREATE TEMP TABLE activity_investor_targets(user_id uuid,business_id uuid,seq integer) ON COMMIT DROP;
INSERT INTO activity_investor_targets SELECT i.user_id,b.id,x.seq FROM(VALUES
 ('investor.nadia@lokama.com','demo-roti-tiara-beji',1),('investor.nadia@lokama.com','demo-dapur-putri-kebon-jeruk',2),('investor.nadia@lokama.com','demo-kopi-yusuf-beji',3),
 ('investor.dimas@lokama.com','demo-kriya-ilham-pamulang',1),('investor.dimas@lokama.com','demo-rajut-keisya-bandung',2),('investor.dimas@lokama.com','demo-rotan-galih-cirebon',3)
)x(email,slug,seq) JOIN activity_investors i USING(email) JOIN activity_shops b USING(slug);
DO $$ DECLARE x record; b record; plan uuid; funding bigint; BEGIN
 FOR x IN SELECT * FROM activity_investor_targets LOOP
  SELECT * INTO b FROM activity_shops WHERE id=x.business_id;plan:=pg_temp.activity_id('expansion-'||b.id);funding:=20000000+x.seq*7000000;
  INSERT INTO lokama.expansion_plans(id,business_id,status,title,objective,public_summary,funding_need,budget,current_capacity,target_capacity,capacity_unit,assumptions,risks,review_status,created_at,published_at)
  VALUES(plan,b.id,'published','Pengembangan kapasitas '||b.name,'Menambah kapasitas produksi dan memperluas saluran distribusi melalui toko mitra.','Pengembangan bertahap berdasarkan catatan penjualan dan kebutuhan mitra '||b.name||'.',funding,jsonb_build_array(jsonb_build_object('label','Peralatan produksi','amount',funding*6/10),jsonb_build_object('label','Persediaan dan kemasan','amount',funding*3/10),jsonb_build_object('label','Distribusi','amount',funding/10)),120,220,'unit per minggu','Pertumbuhan mengikuti permintaan mitra dan kapasitas tim.','Kenaikan harga bahan dan perubahan permintaan perlu dipantau.','approved',now()-interval '18 days',now()-interval '16 days') ON CONFLICT DO NOTHING;
  INSERT INTO lokama.expansion_discussions(id,plan_id,partner_user_id,status,created_at) VALUES(pg_temp.activity_id('discussion-'||x.user_id||'-'||b.id),plan,x.user_id,'open',now()-interval '10 days') ON CONFLICT DO NOTHING;
 END LOOP;
END $$;
-- Only open rooms: attaching access and outcomes to rooms that investor-demo
-- already closed would leave pending requests and stale results on finished work.
CREATE TEMP TABLE activity_rooms ON COMMIT DROP AS SELECT d.*,p.business_id,b.owner_id,b.name business_name,i.name investor_name,p.funding_need,row_number() OVER(ORDER BY d.partner_user_id,b.name)::int seq FROM lokama.expansion_discussions d JOIN lokama.expansion_plans p ON p.id=d.plan_id JOIN activity_shops b ON b.id=p.business_id JOIN activity_investors i ON i.user_id=d.partner_user_id WHERE d.status='open';
INSERT INTO lokama.expansion_snapshots(id,plan_id,title,facts,created_at)
SELECT pg_temp.activity_id('snapshot-'||r.plan_id),r.plan_id,'Ringkasan penjualan dan distribusi',jsonb_build_object('period_start',current_date-29,'period_end',current_date,
 'own_sales',COALESCE((SELECT sum(a.quantity*a.unit_sale_price) FROM lokama.sale_allocations a JOIN lokama.sales s ON s.id=a.sale_id WHERE s.retailer_id=r.business_id AND a.shipment_id IS NULL AND (s.created_at AT TIME ZONE 'Asia/Jakarta')::date>=current_date-29),0),
 'consignment_gross',COALESCE((SELECT sum(a.quantity*a.unit_sale_price) FROM lokama.sale_allocations a JOIN lokama.sales s ON s.id=a.sale_id WHERE s.retailer_id=r.business_id AND a.shipment_id IS NOT NULL AND (s.created_at AT TIME ZONE 'Asia/Jakarta')::date>=current_date-29),0),
 'producer_rights',COALESCE((SELECT sum(a.quantity*a.unit_settlement_price) FROM lokama.sale_allocations a JOIN lokama.sales s ON s.id=a.sale_id WHERE a.product_owner_id=r.business_id AND a.shipment_id IS NOT NULL AND (s.created_at AT TIME ZONE 'Asia/Jakarta')::date>=current_date-29),0),
 'sales_count',(SELECT count(*) FROM lokama.sales s WHERE s.retailer_id=r.business_id AND (s.created_at AT TIME ZONE 'Asia/Jakarta')::date>=current_date-29)),now()-interval '1 day'
FROM activity_rooms r ON CONFLICT(plan_id) DO NOTHING;
INSERT INTO lokama.discussion_messages(id,discussion_id,author_user_id,kind,body,meeting_at,created_at)
SELECT pg_temp.activity_id('investor-message-'||r.id||'-'||v.n),r.id,CASE WHEN v.n%2=1 THEN r.partner_user_id ELSE r.owner_id END,CASE WHEN v.n=9 THEN 'meeting' ELSE 'message' END,v.body,CASE WHEN v.n=9 THEN ((current_date+3)::timestamp AT TIME ZONE 'Asia/Jakarta')+interval '10 hours' END,
 CASE WHEN v.n>=8 THEN now()-make_interval(hours=>10-v.n) ELSE now()-make_interval(days=>8-v.n,hours=>2) END
FROM activity_rooms r CROSS JOIN LATERAL(VALUES
 (1,'Halo, saya '||r.investor_name||'. Saya tertarik mempelajari rencana pengembangan '||r.business_name||'. Apakah bisa dibahas minggu ini?'),
 (2,'Halo, terima kasih sudah menghubungi kami. Kami sedang menyiapkan peningkatan kapasitas berdasarkan pesanan dari toko mitra.'),
 (3,'Saya ingin melihat ringkasan penjualan dan pembagian anggaran. Bagian mana yang paling mendesak untuk didukung?'),
 (4,'Prioritas kami peralatan produksi dan ketersediaan bahan. Ringkasan laporan sudah kami siapkan di rencana usaha.'),
 (5,'Baik. Saya sudah mengajukan akses laporan agar dapat mempelajari volume penjualan dan kebutuhan distribusinya.'),
 (6,'Permintaan sudah kami terima. Kami juga sedang merapikan jadwal produksi dan rincian biaya pengiriman.'),
 (7,'Terima kasih. Untuk pembahasan berikutnya, mohon siapkan kapasitas mingguan dan rencana penggunaan modal secara bertahap.'),
 (8,'Siap, dokumennya kami lengkapi sebelum pertemuan. Kami akan menjelaskan asumsi penjualan beserta risikonya.'),
 (9,'Pertemuan pembahasan kapasitas, kebutuhan peralatan, dan jadwal distribusi '||r.business_name||'.')
)v(n,body) ON CONFLICT DO NOTHING;
INSERT INTO lokama.expansion_access(id,discussion_id,snapshot_id,purpose,status,expires_at,created_at,decided_at)
SELECT pg_temp.activity_id('access-'||r.id),r.id,s.id,'Meninjau ringkasan penjualan dan kebutuhan pengembangan usaha.',CASE WHEN r.seq%3=0 THEN 'requested' ELSE 'approved' END,CASE WHEN r.seq%3<>0 THEN now()+interval '21 days' END,now()-interval '5 days',CASE WHEN r.seq%3<>0 THEN now()-interval '4 days' END
FROM activity_rooms r JOIN lokama.expansion_snapshots s ON s.plan_id=r.plan_id WHERE NOT EXISTS(SELECT 1 FROM lokama.expansion_access a WHERE a.discussion_id=r.id AND a.status IN('requested','approved')) ON CONFLICT DO NOTHING;
INSERT INTO lokama.discussion_outcomes(id,discussion_id,actor_user_id,outcome,note,created_at) SELECT pg_temp.activity_id('outcome-'||id),id,owner_id,CASE WHEN seq%2=0 THEN 'further_review' ELSE 'needs_revision' END,CASE WHEN seq%2=0 THEN 'Pembahasan dilanjutkan setelah kapasitas dan jadwal distribusi diperiksa bersama.' ELSE 'Lengkapi rincian biaya peralatan dan perkiraan kebutuhan bahan.' END,now()-interval '1 day' FROM activity_rooms WHERE seq%3=0 ON CONFLICT DO NOTHING;

DO $$ DECLARE b record; admin uuid; reporter uuid; report uuid; ticket uuid; n integer; state text; BEGIN
 SELECT user_id INTO admin FROM lokama.profiles WHERE role='admin' AND status='active' ORDER BY created_at LIMIT 1;
 IF admin IS NULL THEN RAISE EXCEPTION 'An active admin is required'; END IF;
 SELECT owner_id INTO reporter FROM activity_shops WHERE id IN(SELECT id FROM protected_main);
 n:=0;
 FOR b IN SELECT * FROM activity_shops WHERE id NOT IN(SELECT id FROM protected_main) ORDER BY name LIMIT 12 LOOP
  n:=n+1;report:=pg_temp.activity_id('report-'||b.id);state:=(ARRAY['open','in_progress','resolved','dismissed'])[1+(n-1)%4];
  INSERT INTO lokama.moderation_reports(id,reporter_id,business_id,reason,status,category,has_evidence,target_type,created_at)
  VALUES(report,reporter,b.id,CASE WHEN n%2=0 THEN 'Mohon periksa kesesuaian kategori produk dan informasi profil usaha agar pencarian lebih akurat.' ELSE 'Informasi jam operasional dan alamat perlu diperiksa kembali karena terdapat perbedaan keterangan.' END,state,'Konten Menyesatkan',false,'UMKM',now()-make_interval(days=>n%8,hours=>2)) ON CONFLICT DO NOTHING;
  IF state='dismissed' THEN INSERT INTO lokama.moderation_actions(id,report_id,actor_user_id,action,note,created_at) VALUES(pg_temp.activity_id('report-action-'||report),report,admin,'dismiss','Informasi sudah diperiksa dan tidak ditemukan pelanggaran. Laporan ditutup.',now()-interval '2 hours') ON CONFLICT DO NOTHING; END IF;
  INSERT INTO lokama.admin_activity_logs(id,actor_user_id,admin_name,activity,activity_type,target_id,detail,short_sentence,short_target,created_at) VALUES(pg_temp.activity_id('report-log-'||report),admin,'Admin Lokama','Meninjau laporan profil usaha','Laporan Pengguna',report::text,'Memeriksa informasi profil '||b.name||' dan mencatat hasil peninjauan.','meninjau laporan',b.name,now()-make_interval(hours=>n)) ON CONFLICT DO NOTHING;
 END LOOP;
 n:=0;
 FOR b IN SELECT * FROM activity_shops ORDER BY CASE WHEN id IN(SELECT id FROM protected_main) THEN 0 ELSE 1 END,name LIMIT 16 LOOP
  n:=n+1;ticket:=pg_temp.activity_id('ticket-'||b.id);state:=(ARRAY['open','in_progress','waiting_response','resolved'])[1+(n-1)%4];
  INSERT INTO lokama.support_tickets(id,user_id,user_name,subject,category,status,message,created_at,last_replied_at)
  VALUES(ticket,b.owner_id,b.name,(ARRAY['Pembaruan informasi profil usaha','Pemeriksaan status verifikasi','Pencocokan riwayat setoran','Melengkapi dokumen rencana usaha'])[1+(n-1)%4],(ARRAY['Akun & Profil','Verifikasi','Fitur & Layanan','Peluang Ekspansi'])[1+(n-1)%4],state,(ARRAY['Saya sudah memperbarui alamat dan nomor kontak. Mohon dibantu memeriksa apakah informasi terbaru sudah tampil.','Dokumen profil sudah dilengkapi. Mohon informasi tahapan pemeriksaan berikutnya.','Mohon bantuan mencocokkan status pembayaran yang baru dicatat dengan riwayat tagihan.','Kami ingin melengkapi rincian peralatan dan biaya pada rencana pengembangan usaha.'])[1+(n-1)%4],now()-make_interval(days=>n%7+1),CASE WHEN state<>'open' THEN now()-interval '3 hours' END) ON CONFLICT DO NOTHING;
  IF state<>'open' THEN INSERT INTO lokama.support_ticket_replies(id,ticket_id,author_user_id,sender_name,body,created_at) VALUES(pg_temp.activity_id('ticket-reply-'||ticket),ticket,admin,'Tim Lokama','Terima kasih telah menghubungi kami. Informasi sudah kami periksa. Silakan buka kembali halaman terkait dan kabari kami jika masih ada kendala.',now()-interval '3 hours') ON CONFLICT DO NOTHING; END IF;
  INSERT INTO lokama.admin_activity_logs(id,actor_user_id,admin_name,activity,activity_type,target_id,detail,short_sentence,short_target,created_at) VALUES(pg_temp.activity_id('ticket-log-'||ticket),admin,'Admin Lokama','Memeriksa permintaan bantuan','Bantuan Pengguna',ticket::text,'Memeriksa kebutuhan bantuan '||b.name||' dan menindaklanjuti informasi akun.','memeriksa bantuan',b.name,now()-make_interval(hours=>n+1)) ON CONFLICT DO NOTHING;
 END LOOP;
 INSERT INTO lokama.admin_settings(user_id,full_name,email,bio) SELECT user_id,'Admin Lokama',email,'Pengelolaan akun, katalog, kemitraan, dan bantuan pengguna Lokama.' FROM lokama.profiles WHERE user_id=admin ON CONFLICT DO NOTHING;
END $$;
UPDATE lokama.businesses b SET description=b.name||' menyediakan produk '||COALESCE(c.label,'lokal')||' di '||b.city||'. Melayani kebutuhan pelanggan dan kerja sama titip jual dengan toko mitra.'
FROM lokama.categories c WHERE c.code=b.category AND b.description ~* '\m(demo|contoh)\M';
UPDATE lokama.products p SET sku=regexp_replace(p.sku,'^DEMO-','PRD-','i') WHERE p.sku ~* '^DEMO-' AND NOT EXISTS(SELECT 1 FROM lokama.products other WHERE other.business_id=p.business_id AND other.id<>p.id AND other.sku=regexp_replace(p.sku,'^DEMO-','PRD-','i'));
UPDATE lokama.stock_batches b SET lot_code=regexp_replace(b.lot_code,'^DEMO-','LOT-','i') WHERE b.lot_code ~* '^DEMO-' AND NOT EXISTS(SELECT 1 FROM lokama.stock_batches other WHERE other.owner_id=b.owner_id AND other.product_id=b.product_id AND other.id<>b.id AND other.lot_code=regexp_replace(b.lot_code,'^DEMO-','LOT-','i'));
UPDATE lokama.expansion_plans SET public_summary=regexp_replace(public_summary,'^Data contoh:\s*','','i') WHERE public_summary ~* '^Data contoh:';
UPDATE lokama.applications SET note='Titip jual sesuai jadwal pengiriman dan harga yang disepakati.' WHERE note ~* '\m(demo|contoh)\M';
UPDATE lokama.expansion_plans SET public_summary=regexp_replace(public_summary,'^(Simulasi Lokama\. |Contoh |Demo )','','i') WHERE public_summary ~* '^(Simulasi Lokama\. |Contoh |Demo )';
UPDATE lokama.expansion_snapshots SET title='Ringkasan penjualan dan distribusi' WHERE title ~* '\m(demo|contoh|simulasi)\M';
DO $$ BEGIN
 IF (SELECT count(*) FROM lokama.profiles WHERE role='capital_partner')<>4 THEN RAISE EXCEPTION 'Investor count is not four'; END IF;
 IF (SELECT count(*) FROM lokama.partnerships WHERE status='active')<>27 THEN RAISE EXCEPTION 'Active partnership count is not 27'; END IF;
 IF EXISTS(SELECT 1 FROM protected_partnerships old FULL JOIN (SELECT k.* FROM lokama.partnerships k WHERE k.producer_id IN(SELECT id FROM protected_main) OR k.retailer_id IN(SELECT id FROM protected_main)) cur ON cur.id=old.id WHERE to_jsonb(old) IS DISTINCT FROM to_jsonb(cur)) THEN RAISE EXCEPTION 'Main account partnerships changed'; END IF;
 IF EXISTS(SELECT 1 FROM lokama.profiles p LEFT JOIN lokama.expansion_discussions d ON d.partner_user_id=p.user_id LEFT JOIN lokama.expansion_plans e ON e.id=d.plan_id WHERE p.role='capital_partner' GROUP BY p.user_id HAVING count(DISTINCT e.business_id)<>3) THEN RAISE EXCEPTION 'Investor store coverage is not three'; END IF;
 IF EXISTS(SELECT 1 FROM activity_shops b WHERE NOT EXISTS(SELECT 1 FROM lokama.sales s WHERE s.retailer_id=b.id AND (s.created_at AT TIME ZONE 'Asia/Jakarta')::date=current_date)) THEN RAISE EXCEPTION 'A business has no sales today'; END IF;
 IF EXISTS(SELECT 1 FROM activity_shops b WHERE NOT EXISTS(SELECT 1 FROM lokama.shipments s WHERE b.id IN(s.producer_id,s.retailer_id))) THEN RAISE EXCEPTION 'A business has no consignment history'; END IF;
 IF EXISTS(SELECT 1 FROM lokama.sales s WHERE s.total_amount<>(SELECT COALESCE(sum(a.quantity*a.unit_sale_price),0) FROM lokama.sale_allocations a WHERE a.sale_id=s.id)) THEN RAISE EXCEPTION 'Sale totals do not match allocations'; END IF;
 IF EXISTS(SELECT 1 FROM lokama.invoices i WHERE i.total_amount<>(SELECT COALESCE(sum(x.amount),0) FROM lokama.invoice_items x WHERE x.invoice_id=i.id)) THEN RAISE EXCEPTION 'Invoice totals do not match items'; END IF;
END $$;
COMMIT;
