import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile, readdir } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

const region = process.argv[2] || 'jabodetabek'
assert.ok(['jabodetabek','nusantara'].includes(region))
const expected = region==='nusantara'?34:25
const shops = JSON.parse(await readFile('database/seeds/'+region+'.json','utf8'))
const catalogs = JSON.parse(await readFile('database/seeds/jabodetabek-products.json','utf8'))
const specialties = JSON.parse(await readFile('database/seeds/regional-specialties.json','utf8'))
const seed = await readFile('database/seeds/jabodetabek.sql','utf8')
const db = await PGlite.create()
try {
  assert.equal(shops.length,expected)
  assert.equal(new Set(shops.map(shop=>specialties[shop.slug][0])).size,expected)
  assert.equal(new Set(shops.map(s=>s.slug)).size,expected)
  if(region==='nusantara') {
    assert.equal(new Set(shops.map(s=>catalogs[s.catalog].category)).size,6)
    assert.equal(shops.filter(s=>!['makanan','minuman'].includes(catalogs[s.catalog].category)).length,28)
  }
  const rad = v=>v*Math.PI/180
  const km = (a,b)=>12742*Math.asin(Math.sqrt(Math.sin(rad(b.latitude-a.latitude)/2)**2+
    Math.cos(rad(a.latitude))*Math.cos(rad(b.latitude))*Math.sin(rad(b.longitude-a.longitude)/2)**2))
  for (const shop of shops) {
    const neighbors = shops.filter(other=>other!==shop && km(shop,other)<=2)
    assert.ok(neighbors.length>=1&&neighbors.length<=2,shop.name+' needs 1–2 nearby businesses')
    assert.equal(catalogs[shop.catalog].products.length,5)
  }
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY)`)
  for(const name of (await readdir('database/migrations')).filter(n=>n.endsWith('.sql')).sort())
    await db.exec(await readFile('database/migrations/'+name,'utf8'))
  await db.exec(`CREATE TEMP TABLE demo_region_input(owner_id uuid PRIMARY KEY,slug text UNIQUE,name text,city text,area text,latitude double precision,longitude double precision,category text,unit text,products jsonb)`)
  for(const s of shops) {
    const id=randomUUID(),c=catalogs[s.catalog]
    await db.query('INSERT INTO auth.users VALUES($1)',[id])
    await db.query('INSERT INTO demo_region_input VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id,s.slug,s.name,s.city,s.area,s.latitude,s.longitude,c.category,c.unit,JSON.stringify([...c.products,specialties[s.slug]])])
  }
  const scalar = async sql=>Object.values((await db.query(sql)).rows[0])[0]
  await db.query("SELECT set_config('lokama.demo_batch',$1,false)",[region+'-v1'])
  await db.exec(seed)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.businesses'),expected)
  assert.equal(await scalar("SELECT count(*)::int FROM lokama.products WHERE visibility='public'"),expected*6)
  assert.equal(await scalar("SELECT count(*)::int FROM lokama.products WHERE sku LIKE '%-6'"),expected)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.sales'),expected*12)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.sale_allocations'),expected*24)
  assert.equal(await scalar('SELECT count(*)::int FROM lokama.partnership_opportunities'),expected)
  assert.equal(await scalar(`SELECT count(*)::int FROM lokama.stock_batches b JOIN lokama.products p ON p.id=b.product_id WHERE p.category NOT IN ('makanan','minuman') AND b.expires_on IS NOT NULL`),0)
  assert.equal(await scalar(`SELECT count(*)::int FROM lokama.sales s WHERE total_amount<>(SELECT sum(quantity*unit_sale_price) FROM lokama.sale_allocations WHERE sale_id=s.id)`),0)
  assert.equal(await scalar(`SELECT count(*)::int FROM lokama.stock_batches b WHERE available_quantity<>(SELECT sum(quantity_delta) FROM lokama.stock_movements WHERE batch_id=b.id AND bucket='own')`),0)
  const snapshot=async()=>(await db.query(`SELECT
    (SELECT jsonb_agg(to_jsonb(b) ORDER BY id) FROM lokama.stock_batches b) AS stock,
    (SELECT count(*) FROM lokama.sales) AS sales,
    (SELECT count(*) FROM lokama.stock_movements) AS movements`)).rows
  const before=await snapshot()
  await db.exec(seed)
  assert.deepEqual(await snapshot(),before,'Re-running must not reset balances or duplicate transactions')
  console.log(`${region} verified: ${expected} shops, ${expected*6} products, ${expected*12} receipts, 1–2 neighbors within 2 km, consistent stock, safe re-run.`)
} catch(error) {
  console.error(error.message,error.detail||'',error.where||'')
  process.exitCode=1
} finally { await db.close() }
