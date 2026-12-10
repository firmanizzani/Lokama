BEGIN;
SELECT pg_advisory_xact_lock(314150235);
CREATE TEMP TABLE chat_demo_accounts ON COMMIT DROP AS
SELECT u.id AS owner_id,b.id AS business_id,i.user_id AS investor_id,peer.id AS peer_id
FROM auth.users u
JOIN lokama.profiles p ON p.user_id=u.id AND p.role='business_manager' AND p.sandbox_participant AND p.status='active'
JOIN lokama.businesses b ON b.owner_id=u.id
CROSS JOIN (
 SELECT p.user_id FROM auth.users u JOIN lokama.profiles p ON p.user_id=u.id
 WHERE u.email='investor@lokama.com' AND p.role='capital_partner' AND p.sandbox_participant AND p.status='active'
) i
JOIN lokama.businesses peer ON peer.slug='demo-brownies-bu-rina'
WHERE u.email='umkm@lokama.com' AND EXISTS (
 SELECT 1 FROM lokama.partnerships k WHERE k.status='active'
 AND (k.producer_id,k.retailer_id) IN ((b.id,peer.id),(peer.id,b.id))
);
DO $$ BEGIN
 IF (SELECT count(*) FROM chat_demo_accounts)<>1 THEN
  RAISE EXCEPTION 'Akun demo UMKM, investor, atau kemitraan Bu Rina belum siap';
 END IF;
END $$;

INSERT INTO lokama.partner_chat_messages(id,sender_id,recipient_id,body,created_at,read_at)
SELECT md5('lokama-chat-demo:partner:'||v.n)::uuid,
 CASE WHEN v.n%2=1 THEN a.business_id ELSE a.peer_id END,
 CASE WHEN v.n%2=1 THEN a.peer_id ELSE a.business_id END,
 v.body,now()-interval '2 days'+v.n*interval '3 hours',
 CASE WHEN v.n<=6 THEN now()-interval '20 hours' END
FROM chat_demo_accounts a CROSS JOIN (VALUES
 (1,'Halo Bu Rina, brownies titipan kemarin cukup laris. Boleh tambah stok untuk akhir pekan?'),
 (2,'Halo Kak, boleh sekali. Mau tambah berapa kotak brownies cokelatnya?'),
 (3,'Kami rencana tambah 20 kotak dulu ya, Bu. Kemasan dan harga masih sama?'),
 (4,'Iya, kemasan tetap sama. Harga jual Rp24.000 per kotak dan bagian kami Rp18.000 sesuai kesepakatan.'),
 (5,'Baik Bu, cocok. Bisa dikirim besok pagi sebelum toko buka?'),
 (6,'Bisa, saya siapkan untuk pengiriman sekitar pukul 08.00. Nanti saya catat juga di menu Pengiriman.'),
 (7,'Terima kasih, Bu. Untuk stok sebelumnya kami sedang cek penjualan dan setoran.'),
 (8,'Siap Kak, kabari kalau sudah selesai. Semoga penjualan akhir pekan ini makin ramai!')
) v(n,body) ON CONFLICT (id) DO NOTHING;

-- A separate simulation plan keeps existing plans and discussions untouched.
INSERT INTO lokama.expansion_plans(id,business_id,status,title,objective,public_summary,funding_need,budget,
 current_capacity,target_capacity,capacity_unit,assumptions,risks,created_at,published_at)
SELECT md5('lokama-chat-demo:plan')::uuid,business_id,'published','Penambahan etalase dan kapasitas Toko Roti',
 'Menambah etalase dan kapasitas penjualan roti serta camilan titipan mitra.',
 'Simulasi pengembangan Toko Roti melalui penambahan etalase dan ruang untuk produk UMKM mitra.',
 25000000,'[{"label":"Etalase dan peralatan toko","amount":15000000},{"label":"Modal kerja awal","amount":10000000}]'::jsonb,
 100,160,'produk per hari','Permintaan pelanggan dan pasokan mitra tetap stabil.',
 'Penjualan dapat berubah dan biaya pengadaan perlu dikonfirmasi.',now()-interval '5 days',now()-interval '4 days'
FROM chat_demo_accounts ON CONFLICT (id) DO NOTHING;
INSERT INTO lokama.expansion_discussions(id,plan_id,partner_user_id,created_at)
SELECT md5('lokama-chat-demo:room')::uuid,md5('lokama-chat-demo:plan')::uuid,investor_id,now()-interval '3 days'
FROM chat_demo_accounts ON CONFLICT (plan_id,partner_user_id) DO NOTHING;
INSERT INTO lokama.discussion_messages(id,discussion_id,author_user_id,kind,body,created_at)
SELECT md5('lokama-chat-demo:investor:'||v.n)::uuid,d.id,
 CASE WHEN v.n%2=1 THEN a.owner_id ELSE a.investor_id END,
 'message',v.body,now()-interval '3 days'+v.n*interval '7 hours'
FROM chat_demo_accounts a
JOIN lokama.expansion_discussions d ON d.plan_id=md5('lokama-chat-demo:plan')::uuid AND d.partner_user_id=a.investor_id
CROSS JOIN (VALUES
 (1,'Halo Pak, terima kasih sudah tertarik dengan rencana pengembangan Toko Roti kami.'),
 (2,'Halo, sama-sama. Saya tertarik dengan rencana penambahan etalasenya. Saat ini produk apa yang paling diminati?'),
 (3,'Roti produksi sendiri dan brownies titipan mitra cukup diminati. Kami ingin menambah ruang pajang agar pilihannya lebih banyak.'),
 (4,'Baik. Kebutuhan Rp25 juta itu rencananya digunakan untuk apa saja?'),
 (5,'Sekitar Rp15 juta untuk etalase dan peralatan, lalu Rp10 juta untuk modal kerja awal. Ini masih perkiraan untuk pembahasan simulasi.'),
 (6,'Terima kasih, rinciannya membantu. Saya ingin memahami pola penjualan dan kesiapan pasokan mitra sebelum membahas lebih lanjut.'),
 (7,'Siap Pak, kami akan menyiapkan ringkasan penjualan dan daftar mitra pemasok. Apakah besok pukul 10.00 cocok untuk diskusi lanjutan?'),
 (8,'Besok pukul 10.00 cocok. Kita bahas bertahap ya, mulai dari kebutuhan etalase dan proyeksi kapasitas toko.')
) v(n,body) ON CONFLICT (id) DO NOTHING;
COMMIT;
