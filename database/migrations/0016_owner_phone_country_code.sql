BEGIN;

UPDATE lokama.businesses
SET owner_phone = '+62 ' || substring(owner_phone FROM 2), version = version + 1
WHERE owner_phone LIKE '08%';

COMMIT;
