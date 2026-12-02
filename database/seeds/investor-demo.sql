BEGIN;
SET LOCAL TIME ZONE 'Asia/Jakarta';
CREATE TEMP TABLE investor_fixtures ON COMMIT DROP AS
SELECT b.id AS business_id,b.owner_id,i.user_id AS investor_id,v.*,
 md5('lokama-investor-demo-plan:'||v.slug)::uuid AS plan_id,
 md5('lokama-investor-demo-snapshot:'||v.slug)::uuid AS snapshot_id
FROM (VALUES
 ('demo-brownies-bu-rina','Tambah oven dan kapasitas produksi',42000000,'approved','open','further_review','Tinjau jadwal produksi dan kapasitas untuk tiga toko mitra.',3),
 ('demo-kopi-lereng','Perluasan distribusi kopi botolan',36000000,'requested','open',NULL,'Perlu data volume dan masa simpan produk.',5),
 ('demo-dapur-mbak-sari','Penambahan alat pengemas camilan',27500000,'approved','open','needs_revision','Lengkapi perincian biaya alat dan perkiraan penghematan.',7),
 ('demo-kriya-nusantara','Buka jalur penjualan ritel kerajinan',31000000,'rejected','closed','closed','Penjajakan selesai karena jadwal produksi belum sesuai.',9),
 ('demo-kedai-sore','Tambah area minum dan ruang konsinyasi',62000000,'revoked','closed','closed','Lanjutkan operasional saat ini dan tinjau lagi semester depan.',12)
) AS v(slug,title,amount,access_state,room_state,outcome,note,age)
JOIN lokama.businesses b USING(slug)
JOIN lokama.profiles owner ON owner.user_id=b.owner_id AND owner.sandbox_participant AND owner.status='active'
CROSS JOIN (
 SELECT p.user_id FROM lokama.profiles p JOIN auth.users a ON a.id=p.user_id
 WHERE lower(a.email)='investor@lokama.com' AND p.role='capital_partner' AND p.sandbox_participant AND p.status='active'
) i
WHERE b.visibility='public';
DO $$ BEGIN
 IF (SELECT count(*) FROM investor_fixtures) <> 5 THEN RAISE EXCEPTION 'Akun investor atau lima toko demo belum siap'; END IF;
END $$;

INSERT INTO lokama.expansion_plans(id,business_id,status,title,objective,public_summary,funding_need,budget,
 current_capacity,target_capacity,capacity_unit,assumptions,risks,created_at,published_at)
SELECT plan_id,business_id,'published',title,title||' untuk melayani permintaan mitra lokal.',
 'Simulasi Lokama. '||title||' secara bertahap berdasarkan permintaan toko mitra.',
 amount,jsonb_build_array(jsonb_build_object('label','Peralatan dan persiapan distribusi','amount',amount)),
 120,220,'unit per minggu','Permintaan mitra stabil selama periode uji.','Biaya operasional dapat berubah mengikuti volume.',
 now()-make_interval(days=>age+2),now()-make_interval(days=>age+1)
FROM investor_fixtures ON CONFLICT (id) DO NOTHING;
INSERT INTO lokama.expansion_snapshots(id,plan_id,title,facts)
SELECT snapshot_id,plan_id,'Ringkasan penjualan simulasi',jsonb_build_object(
 'period_start',current_date-90,'period_end',current_date-1,'own_sales',amount/3,
 'consignment_gross',amount/5,'producer_rights',amount/7,'sales_count',120+age*9)
FROM investor_fixtures ON CONFLICT DO NOTHING;
INSERT INTO lokama.expansion_discussions(id,plan_id,partner_user_id,status,created_at)
SELECT md5('lokama-investor-demo-room:'||slug)::uuid,plan_id,investor_id,room_state,now()-make_interval(days=>age)
FROM investor_fixtures ON CONFLICT DO NOTHING;
CREATE TEMP VIEW demo_investor_rooms AS
SELECT f.*, d.id AS room_id FROM investor_fixtures f JOIN lokama.expansion_discussions d
 ON d.plan_id=f.plan_id AND d.partner_user_id=f.investor_id AND d.id=md5('lokama-investor-demo-room:'||f.slug)::uuid;
INSERT INTO lokama.discussion_messages(id,discussion_id,author_user_id,kind,body,meeting_at,created_at)
SELECT md5('lokama-investor-demo-message:'||r.slug||':'||v.n)::uuid,r.room_id,
 CASE WHEN v.n=1 THEN r.investor_id ELSE r.owner_id END,
 CASE WHEN v.n=3 THEN 'meeting' ELSE 'message' END,v.body,
 CASE WHEN v.n=3 THEN (current_date+(CASE WHEN r.room_state='open' THEN r.age ELSE -r.age END))::timestamp+interval '10 hour' END,
 now()-make_interval(days=>r.age,hours=>4-v.n)
FROM demo_investor_rooms r CROSS JOIN LATERAL (VALUES
 (1,'Halo, saya ingin memahami proyeksi kebutuhan usaha untuk rencana ini.'),
 (2,'Terima kasih. Kami sudah menyiapkan ringkasan penjualan simulasi. '||r.note),
 (3,'Bahas rencana usaha dan pertanyaan laporan bersama tim UMKM.')
) v(n,body) ON CONFLICT (id) DO NOTHING;
INSERT INTO lokama.expansion_access(id,discussion_id,snapshot_id,purpose,status,expires_at,created_at,decided_at)
SELECT md5('lokama-investor-demo-access:'||slug)::uuid,room_id,snapshot_id,'Meninjau ringkasan penjualan tiga bulan',access_state,
 CASE WHEN access_state='approved' THEN now()+interval '13 days' END,
 now()-make_interval(days=>age),CASE WHEN access_state<>'requested' THEN now()-make_interval(days=>age-1) END
FROM demo_investor_rooms ON CONFLICT DO NOTHING;
INSERT INTO lokama.discussion_outcomes(id,discussion_id,actor_user_id,outcome,note,created_at)
SELECT md5('lokama-investor-demo-outcome:'||slug)::uuid,room_id,owner_id,outcome,note,now()-make_interval(days=>age-1)
FROM demo_investor_rooms WHERE outcome IS NOT NULL ON CONFLICT (id) DO NOTHING;
SELECT 'Diskusi demo: '||count(*) FROM demo_investor_rooms;
DROP VIEW demo_investor_rooms;
COMMIT;
