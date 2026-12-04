import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const db = await PGlite.create()
try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text UNIQUE);
    INSERT INTO auth.users VALUES ('11111111-1111-4111-8111-111111111111','umkm@lokama.com')`)
  for (const name of (await readdir('database/migrations')).filter(n => n.endsWith('.sql')).sort()) {
    await db.exec(await readFile('database/migrations/' + name, 'utf8'))
  }
  // Retain an existing demo profile instead of renaming it or replacing its products.
  await db.exec(`INSERT INTO lokama.profiles(user_id) VALUES ('11111111-1111-4111-8111-111111111111');
    INSERT INTO lokama.businesses(owner_id,slug,name,city,description,supplies_products,accepts_consignment,creation_key,creation_hash)
    VALUES ('11111111-1111-4111-8111-111111111111','toko-asli','Toko Roti','Semarang','Deskripsi awal',true,false,gen_random_uuid(),decode('00','hex'))`)
  const seed = await readFile('database/seeds/demo.sql','utf8')
  await db.exec(seed)
  const scalar = async sql => Object.values((await db.query(sql)).rows[0])[0]
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.businesses'),6)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.products'),18)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.sales'),60)
  assert.equal(await scalar('SELECT count(DISTINCT created_at::date)::int FROM lokama.sales'),30)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.partnerships'),3)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.invoices'),3)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.payments'),4)
  assert.equal(await scalar(`SELECT description FROM lokama.businesses WHERE slug='toko-asli'`),'Deskripsi awal')
  assert.equal(await scalar(`SELECT count(*)::int FROM lokama.sales s WHERE s.total_amount <>
    (SELECT sum(a.quantity*a.unit_sale_price) FROM lokama.sale_allocations a WHERE a.sale_id=s.id)`),0)
  assert.equal(await scalar(`SELECT count(*)::int FROM lokama.stock_batches b WHERE b.available_quantity <>
    (SELECT COALESCE(sum(m.quantity_delta),0) FROM lokama.stock_movements m WHERE m.batch_id=b.id AND m.bucket='own' AND m.holder_id=b.owner_id)`),0)
  assert.equal(await scalar(`SELECT count(*)::int FROM lokama.shipments s WHERE s.available_quantity <>
    (SELECT COALESCE(sum(m.quantity_delta),0) FROM lokama.stock_movements m WHERE m.shipment_id=s.id AND m.bucket='consignment')`),0)
  assert.equal(await scalar(`SELECT count(*)::int FROM lokama.invoices i WHERE i.total_amount <>
    (SELECT sum(amount) FROM lokama.invoice_items WHERE invoice_id=i.id)`),0)
  const snapshot = async () => (await db.query(`SELECT
    (SELECT jsonb_agg(to_jsonb(b) ORDER BY id) FROM lokama.stock_batches b) AS batches,
    (SELECT jsonb_agg(to_jsonb(s) ORDER BY id) FROM lokama.shipments s) AS shipments,
    (SELECT count(*)::int FROM lokama.sales) AS sales,
    (SELECT count(*)::int FROM lokama.payments) AS payments,
    (SELECT count(*)::int FROM lokama.stock_movements) AS movements`)).rows
  const before = await snapshot()
  await db.exec(seed)
  assert.deepEqual(await snapshot(),before,'Repeated seed must not reset stock or duplicate transactions')
  const rinaOwner = await scalar(`SELECT owner_id FROM lokama.businesses WHERE slug='demo-brownies-bu-rina'`)
  await db.exec(`UPDATE auth.users SET email='produsen@example.invalid' WHERE email='burina@lokama.com'`)
  await db.exec(seed)
  assert.equal(await scalar(`SELECT owner_id FROM lokama.businesses WHERE slug='demo-brownies-bu-rina'`),rinaOwner)
  assert.equal(await scalar(`SELECT count(*)::int FROM auth.users WHERE email IN ('burina@lokama.com','produsen@example.invalid')`),1)
  assert.deepEqual(await snapshot(),before,'Legacy Bu Rina email must retain all transactions')
  await db.exec(`UPDATE auth.users SET email='burina@lokama.com' WHERE email='produsen@example.invalid'`)
  await db.exec(seed)
  assert.deepEqual(await snapshot(),before,'Renamed Bu Rina account must retain all transactions')
  console.log('Demo seed verified: 6 businesses, 18 products, 60 receipts, stock and invoice consistency, safe re-run.')
} catch (error) {
  console.error(error.message, error.detail || '', error.where || '')
  process.exitCode = 1
} finally { await db.close() }
