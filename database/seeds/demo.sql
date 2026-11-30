BEGIN;

-- Only seed the fictitious accounts prepared in an isolated demo project.
DO $$
DECLARE
    producer uuid;
    retailer uuid;
    partner uuid;
    producer_business uuid;
    retailer_business uuid;
BEGIN
    SELECT id INTO STRICT producer FROM auth.users WHERE email='produsen@example.invalid';
    SELECT id INTO STRICT retailer FROM auth.users WHERE email='toko@example.invalid';
    SELECT id INTO STRICT partner FROM auth.users WHERE email='mitra-modal@example.invalid';

    INSERT INTO lokama.profiles(user_id,role,sandbox_participant) VALUES
        (producer,'business_manager',true),(retailer,'business_manager',true),(partner,'capital_partner',true)
    ON CONFLICT (user_id) DO UPDATE SET sandbox_participant=true
    WHERE lokama.profiles.role=EXCLUDED.role;
    IF NOT EXISTS (SELECT 1 FROM lokama.profiles WHERE user_id=partner AND role='capital_partner') THEN
        RAISE EXCEPTION 'Siapkan role mitra modal pada akun demo melalui admin database';
    END IF;

    INSERT INTO lokama.businesses(owner_id,slug,name,city,description,category,supplies_products,accepts_consignment,
        visibility,public_latitude,public_longitude,creation_key,creation_hash)
    VALUES
        (producer,'demo-brownies-bu-rina','Brownies Bu Rina','Semarang','Produsen brownies fiktif untuk demonstrasi.', 'makanan',
            true,false,'public',-6.985,110.420,gen_random_uuid(),decode('00','hex')),
        (retailer,'demo-kedai-sore','Kedai Sore','Semarang','Toko mitra fiktif untuk demonstrasi.', 'makanan',
            false,true,'public',-6.970,110.415,gen_random_uuid(),decode('00','hex'))
    ON CONFLICT (owner_id) DO NOTHING;
    SELECT id INTO STRICT producer_business FROM lokama.businesses WHERE owner_id=producer AND slug='demo-brownies-bu-rina';
    SELECT id INTO STRICT retailer_business FROM lokama.businesses WHERE owner_id=retailer AND slug='demo-kedai-sore';

    INSERT INTO lokama.products(business_id,name,sku,category,unit,price_amount,visibility) VALUES
        (producer_business,'Brownies Cokelat','DEMO-BR','makanan','kotak',12000,'public'),
        (retailer_business,'Es Kopi Susu','DEMO-KP','minuman','gelas',10000,'private')
    ON CONFLICT (business_id,sku) DO NOTHING;

    INSERT INTO lokama.partnership_opportunities(business_id,seeking,title,category,region,quantity,unit,schedule,requirements,status)
    SELECT retailer_business,'producer','Pasokan brownies untuk Kedai Sore','makanan','Semarang',30,'kotak',
        'Setiap Jumat','Data fiktif untuk demonstrasi Lokama.','published'
    WHERE NOT EXISTS (SELECT 1 FROM lokama.partnership_opportunities
        WHERE business_id=retailer_business AND title='Pasokan brownies untuk Kedai Sore');
END $$;

COMMIT;
