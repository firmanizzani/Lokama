import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const source=process.argv[2];
if(!source)throw Error('Pass the local pre-change snapshot path');
const snapshot=JSON.parse(await readFile(source,'utf8'));
const db=await PGlite.create();
try {
 await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text)");
 for(const name of (await readdir('database/migrations')).filter(n=>/^\d{4}_.*\.sql$/.test(n)&&n<'0021').sort())await db.exec(await readFile('database/migrations/'+name,'utf8'));
 await db.query('INSERT INTO auth.users SELECT * FROM jsonb_populate_recordset(NULL::auth.users,$1::jsonb)',[JSON.stringify(snapshot.auth_users)]);
 const tables=['profiles','businesses','products','applications','application_comments','partnerships','agreement_versions','agreement_acceptances','stock_batches','shipments','shipment_receipts','stock_movements','sales','sale_allocations','payable_events','invoices','invoice_items','payments','supply_requests','expansion_plans','expansion_snapshots','expansion_discussions','discussion_messages','expansion_access','discussion_outcomes','partner_chat_messages','moderation_reports','moderation_actions','support_tickets','support_ticket_replies','admin_activity_logs','admin_settings'];
 for(const table of tables)if(snapshot[table]?.length)await db.query(`INSERT INTO lokama.${table} SELECT * FROM jsonb_populate_recordset(NULL::lokama.${table},$1::jsonb)`,[JSON.stringify(snapshot[table])]);
 const configs=[{email:'investor@lokama.com',name:'Raka Pratama',region:'Jakarta'},{email:'investor.bima@lokama.com',name:'Bima Santoso',region:'Semarang'},{email:'investor.nadia@lokama.com',name:'Nadia Putri',region:'Jakarta'},{email:'investor.dimas@lokama.com',name:'Dimas Wicaksono',region:'Bandung'}];
 for(const c of configs){c.user_id=snapshot.auth_users.find(u=>u.email===c.email)?.id??randomUUID();await db.query('INSERT INTO auth.users(id,email) VALUES($1,$2) ON CONFLICT DO NOTHING',[c.user_id,c.email]);}
 await db.query("SELECT set_config('lokama.activity_investors',$1,false)",[JSON.stringify(configs)]);
 const sql=await readFile('database/seeds/activity.sql','utf8');
 const counts=async()=>Object.fromEntries(await Promise.all(tables.map(async t=>[t,(await db.query(`SELECT count(*)::int n FROM lokama.${t}`)).rows[0].n])));
 console.log('Snapshot imported. Testing activity transaction.');
 await db.exec(sql);
 const first=await counts();console.log('COUNTS',JSON.stringify(first));
 await db.exec(sql);
 assert.deepEqual(await counts(),first,'Rerunning must not add records');
 const query=async q=>(await db.query(q)).rows;
 assert.equal((await query("SELECT count(*)::int n FROM lokama.partnerships WHERE status='active'"))[0].n,27);
 assert.equal((await query("SELECT count(*)::int n FROM lokama.profiles WHERE role='capital_partner'"))[0].n,4);
 const main=snapshot.auth_users.find(u=>u.email==='umkm@lokama.com').id;
 const mainBusiness=snapshot.businesses.find(b=>b.owner_id===main).id;
 const old=snapshot.partnerships.filter(k=>[k.producer_id,k.retailer_id].includes(mainBusiness));
 const current=(await db.query("SELECT to_jsonb(k) row FROM lokama.partnerships k WHERE $1::uuid IN(producer_id,retailer_id) ORDER BY id",[mainBusiness])).rows.map(r=>r.row);
 assert.deepEqual(current,old.sort((a,b)=>a.id.localeCompare(b.id)),'Main partnerships remain unchanged');
 assert.equal((await query("SELECT count(DISTINCT retailer_id)::int n FROM lokama.sales WHERE (created_at AT TIME ZONE 'Asia/Jakarta')::date=(now() AT TIME ZONE 'Asia/Jakarta')::date"))[0].n,snapshot.businesses.length);
 const invariantQueries={
 'stock batch ledger':`SELECT count(*)::int n FROM lokama.stock_batches b WHERE b.available_quantity<>COALESCE((SELECT sum(m.quantity_delta) FROM lokama.stock_movements m WHERE m.batch_id=b.id AND m.bucket='own' AND m.holder_id=b.owner_id),0)`,
 'consignment ledger':`SELECT count(*)::int n FROM lokama.shipments s WHERE s.available_quantity<>COALESCE((SELECT sum(m.quantity_delta) FROM lokama.stock_movements m WHERE m.shipment_id=s.id AND m.bucket='consignment' AND m.holder_id=s.retailer_id),0)`,
 'shipment receipt totals':`SELECT count(*)::int n FROM lokama.shipments s WHERE s.received_quantity<>COALESCE((SELECT sum(r.quantity) FROM lokama.shipment_receipts r WHERE r.shipment_id=s.id),0)`,
 'payment totals':`SELECT count(*)::int n FROM lokama.invoices i WHERE i.total_amount<(SELECT COALESCE(sum(amount),0) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='confirmed')`,
 'message authors':`SELECT count(*)::int n FROM lokama.discussion_messages m JOIN lokama.expansion_discussions d ON d.id=m.discussion_id JOIN lokama.expansion_plans p ON p.id=d.plan_id JOIN lokama.businesses b ON b.id=p.business_id WHERE m.author_user_id NOT IN(d.partner_user_id,b.owner_id)`,
 'investor limit':`SELECT count(*)::int n FROM (SELECT d.partner_user_id FROM lokama.expansion_discussions d JOIN lokama.expansion_plans p ON p.id=d.plan_id GROUP BY d.partner_user_id HAVING count(DISTINCT p.business_id)<>3)x`
 };
 for(const [name,q] of Object.entries(invariantQueries)){const count=(await query(q))[0].n;assert.equal(count,0,name);console.log('PASS',name);}
 const mainInvoices=await db.query("SELECT count(*)::int total,count(*) FILTER(WHERE i.total_amount=COALESCE((SELECT sum(p.amount) FROM lokama.payments p WHERE p.invoice_id=i.id AND p.status='confirmed'),0))::int paid FROM lokama.invoices i JOIN lokama.partnerships k ON k.id=i.partnership_id WHERE k.retailer_id=$1::uuid",[mainBusiness]);
 assert.ok(mainInvoices.rows[0].paid>=6,'Main account has multiple fully paid invoices');
 console.log('PASS main invoice mix',JSON.stringify(mainInvoices.rows[0]));
 console.log('PASS repeatable seed, four investors, 27 active partnerships, main account protected, all businesses have sales today');
} catch(error) {console.error(JSON.stringify({message:error.message,code:error.code,detail:error.detail,where:error.where,position:error.position}));process.exitCode=1;} finally {await db.close();}
