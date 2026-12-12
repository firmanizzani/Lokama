BEGIN;

WITH numbered AS (
    SELECT id, row_number() OVER (ORDER BY slug) AS position
    FROM lokama.businesses
)
UPDATE lokama.businesses b
SET owner_phone = (6281581238230::bigint + n.position)::text,
    version = b.version + 1
FROM numbered n
WHERE b.id = n.id AND b.owner_phone ~* 'x';

WITH normalized AS (
    SELECT id, CASE WHEN owner_phone LIKE '08%'
        THEN '62' || substring(regexp_replace(owner_phone, '[^0-9]', '', 'g') FROM 2)
        ELSE regexp_replace(owner_phone, '[^0-9]', '', 'g') END AS phone
    FROM lokama.businesses
    WHERE owner_phone <> ''
)
UPDATE lokama.businesses b
SET owner_phone = n.phone, version = b.version + 1
FROM normalized n
WHERE b.id = n.id AND b.owner_phone <> n.phone;

ALTER TABLE lokama.businesses
    ADD CONSTRAINT owner_phone_indonesia_format
    CHECK (owner_phone = '' OR owner_phone ~ '^628[0-9]{5,10}$');

COMMIT;
