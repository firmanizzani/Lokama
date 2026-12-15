import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { PGlite } from '@electric-sql/pglite'
import { PGLiteSocketServer } from '@electric-sql/pglite-socket'

const db=await PGlite.create()
const identities={producer:randomUUID(),retailer:randomUUID(),outsider:randomUUID(),capital:randomUUID(),admin:randomUUID()}
await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth; CREATE TABLE auth.users (id uuid PRIMARY KEY, email text NOT NULL DEFAULT '')")
for(const id of Object.values(identities))await db.query('INSERT INTO auth.users (id) VALUES ($1)',[id])
for(const name of ['0001_foundation.sql','0002_discovery.sql','0003_partnership_inventory.sql','0004_sales_settlement.sql','0005_stock_exceptions.sql','0006_intelligence.sql','0007_product_import.sql','0008_sandbox_moderation.sql','0009_private_storage.sql','0010_catalog_images.sql','0011_investor_registration.sql','0012_business_street_address.sql','0013_partner_chat.sql','0014_admin_platform.sql','0015_business_owner_contacts.sql','0016_owner_phone_country_code.sql','0017_numeric_owner_phones.sql','0018_public_business_addresses.sql','0019_ai_conversations.sql','0020_umkm_sandbox_participant.sql'])await db.exec(await readFile('database/migrations/'+name,'utf8'))
const pg=new PGLiteSocketServer({db,host:'127.0.0.1',port:44071})
await pg.start()
const uploadedImages = new Map()
const investorIntent = new Set()
const auth=createServer(async (req,res)=>{
 if(req.url.startsWith('/storage/v1/object/sign/lokama-images/')){
  const object=req.url.split('/lokama-images/')[1]
  if(!uploadedImages.has(object)) return res.writeHead(404).end()
  res.setHeader('Content-Type','application/json')
  return res.end(JSON.stringify({signedURL:req.url.replace('/storage/v1','')+'?token=local-fixture-only'}))
 }
 if(req.url.startsWith('/storage/v1/object/lokama-images/') && req.method==='POST'){
  const chunks=[]
  for await(const chunk of req) chunks.push(chunk)
  uploadedImages.set(req.url.split('/lokama-images/')[1],Buffer.concat(chunks))
  return res.writeHead(200).end('{}')
 }
 if(req.url==='/storage/v1/object/lokama-images' && req.method==='DELETE'){
  const chunks=[]
  for await(const chunk of req) chunks.push(chunk)
  for(const key of JSON.parse(Buffer.concat(chunks)).prefixes) uploadedImages.delete(key)
  return res.writeHead(200).end('[]')
 }
  if(req.url.startsWith('/storage/v1/object/sign/') && req.method==='POST'){
  res.setHeader('Content-Type','application/json')
  return res.end(JSON.stringify({signedURL:req.url.replace('/storage/v1','')+'?token=local-fixture-only'}))
 }
 if(req.url.startsWith('/storage/v1/object/') && req.method==='POST'){
  req.resume()
  return res.writeHead(200).end('{}')
 }
 const actor=req.headers.authorization?.split(' ')[1]
 const id=identities[actor]
 if(!id||req.url!=='/auth/v1/user')return res.writeHead(401).end()
 res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({
  id,email:actor+'@example.invalid',
  email_confirmed_at:actor==='unverifiedInvestor'?null:'2026-01-01T00:00:00Z',
  user_metadata:investorIntent.has(actor)?{lokama_investor_signup:true,role:'admin'}:{role:'admin'},
 }))
})
await new Promise(resolve=>auth.listen(0,'127.0.0.1',resolve))
const server=spawn(process.argv[2],[],{stdio:'inherit',env:{...process.env,PORT:'44072',APP_ENV:'local',EXPANSION_SANDBOX:'true',DATABASE_URL:'postgresql://postgres@127.0.0.1:44071/postgres?sslmode=disable&pool_max_conns=1',SUPABASE_URL:'http://127.0.0.1:'+auth.address().port,SUPABASE_PUBLISHABLE_KEY:'local-fixture',SUPABASE_STORAGE_SERVER_CREDENTIAL:'local-service-fixture',AI_PROVIDER:'',AI_RECORD_ENABLED:'false',AI_ANALYZE_ENABLED:'false'}})
const base='http://127.0.0.1:44072/api/v1'
async function api(user,path,status=200,body,key=randomUUID(),method='POST') {
 const res=await fetch(base+path,{method:body===undefined?'GET':method,headers:{'Authorization':'Bearer '+user,'Idempotency-Key':key,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)})
 const result=await res.json()
 assert.equal(res.status,status,method+' '+path+' '+user+' '+JSON.stringify(result))
 return result.data
}
const testPhoto=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMBAAZXc1MAAAAASUVORK5CYII=','base64')
async function sendImage(user,path,expected=200,body=testPhoto){
 const result=await fetch(base+path,{method:'PUT',headers:{Authorization:'Bearer '+user,'Content-Type':'image/png'},body})
 assert.equal(result.status,expected)
 return (await result.json()).data
}
async function publicImage(path,expected){
 const response=await fetch(base+path,{redirect:'manual'})
 assert.equal(response.status,expected)
 if(expected===302) assert.match(response.headers.get('location'),/\/storage\/v1\/object\/sign\/lokama-images\//)
}

try {
 let ready=false
 for(let i=0;i<60&&!ready;i++){try{await api('producer','/ready');ready=true}catch{};if(!ready)await new Promise(r=>setTimeout(r,100))}
 assert.ok(ready)
 const businesses={}
 for(const user of Object.keys(identities)){
  const input={name:user+' Lokama',city:'Semarang',description:'',supplies_products:user==='producer',accepts_consignment:user!=='producer'}
  if(user==='producer'){
   const location={owner_name:'Rina Pratiwi',owner_phone:'6281581238231',owner_phone_visibility:'partners',street_address:'Jalan Pandanaran No. 10',public_street_address:'Jalan Pandanaran',public_latitude:-6.98,public_longitude:110.41}
   await api(user,'/businesses',422,{...input,...location,public_longitude:null})
   const key=randomUUID()
   businesses[user]=await api(user,'/businesses',201,{...input,...location},key)
   assert.equal((await api(user,'/businesses',201,{...input,...location},key)).id,businesses[user].id)
   assert.equal((await api(user,'/businesses/me')).street_address,location.street_address)
   assert.deepEqual(await api('outsider','/map/businesses'),[])
  } else {
   businesses[user]=await api(user,'/businesses',201,input)
  }
  await api(user,'/businesses/me/publish',200,{expected_version:businesses[user].version})
  if(user==='producer'){
   const [point]=await api('outsider','/map/businesses')
   assert.equal(point.public_latitude,-6.98)
   assert.equal(point.public_longitude,110.41)
   assert.equal(Object.hasOwn(point,'street_address'),false)
   assert.equal((await api('outsider','/businesses/'+businesses[user].slug)).public_street_address,'Jalan Pandanaran')
   assert.equal(Object.hasOwn(await api('outsider','/businesses/'+businesses[user].slug),'street_address'),false)
   assert.equal(point.public_street_address,'Jalan Pandanaran')
  }
 }
 assert.equal((await api('retailer','/registration/investor')).enabled,true)
 for (const actor of ['newInvestor','unverifiedInvestor']) {
  identities[actor]=randomUUID()
  investorIntent.add(actor)
  await db.query('INSERT INTO auth.users (id) VALUES ($1)',[identities[actor]])
 }
 await api('unverifiedInvestor','/me',403)
 assert.equal((await db.query('SELECT user_id FROM lokama.profiles WHERE user_id=$1',[identities.unverifiedInvestor])).rows.length,0)
 const investor=await api('newInvestor','/me')
 assert.equal(investor.role,'capital_partner')
 assert.equal(investor.business,null)
 assert.equal((await api('newInvestor','/me')).role,'capital_partner')
 assert.deepEqual(await api('newInvestor','/expansion/discussions'),[])
 await api('newInvestor','/businesses/me',403)
 investorIntent.add('retailer')
 assert.equal((await api('retailer','/me')).role,'business_manager')
 investorIntent.delete('retailer')
 const grants=(await db.query("SELECT has_function_privilege('anon','lokama.register_sandbox_investor(uuid)','EXECUTE') AS anon, has_function_privilege('authenticated','lokama.register_sandbox_investor(uuid)','EXECUTE') AS authenticated, has_function_privilege('lokama_app','lokama.register_sandbox_investor(uuid)','EXECUTE') AS app")).rows[0]
 assert.deepEqual(grants,{anon:false,authenticated:false,app:true})
 const umkmGrants=(await db.query("SELECT has_function_privilege('anon','lokama.register_sandbox_business_manager(uuid)','EXECUTE') AS anon, has_function_privilege('authenticated','lokama.register_sandbox_business_manager(uuid)','EXECUTE') AS authenticated, has_function_privilege('lokama_app','lokama.register_sandbox_business_manager(uuid)','EXECUTE') AS app")).rows[0]
 assert.deepEqual(umkmGrants,{anon:false,authenticated:false,app:true})
 assert.equal((await db.query('SELECT sandbox_participant FROM lokama.profiles WHERE user_id=$1',[identities.retailer])).rows[0].sandbox_participant,true)
 console.log('LULUS: pendaftaran investor setelah verifikasi, peran tetap, dan hak eksekusi sandbox.')
 const product=await api('producer','/products',201,{name:'Brownies',sku:'BR-01',category:'makanan',unit:'kotak',price_amount:12000,visibility:'public'})
 assert.equal((await api('producer','/products/public?sort=name&min_price=12000&max_price=12000'))[0].public_price,12000)
 assert.deepEqual(await api('producer','/products/public?max_price=11999'),[])
 assert.deepEqual(await api('producer','/products/public?sort=newest&cursor='+product.id),[])
 await api('producer','/products/public?sort=invalid',400)
 const discovery=await api('producer','/discovery/stats')
 assert.equal(discovery.products,1)
 assert.ok(discovery.businesses>=3)
 assert.ok(discovery.cities>=1)

 const contactPath='/businesses/'+businesses.producer.slug
 assert.equal((await api('producer','/businesses/me')).owner_name,'Rina Pratiwi')
 assert.equal((await api('producer','/businesses/me')).owner_phone,'6281581238231')
 assert.equal((await (await fetch(base+contactPath)).json()).data.owner_name,'Rina Pratiwi')
 assert.equal(Object.hasOwn((await (await fetch(base+contactPath)).json()).data,'owner_phone'),false)
 assert.equal(Object.hasOwn(await api('outsider',contactPath+'/contact'),'owner_phone'),false)
 assert.equal((await api('producer',contactPath+'/contact')).owner_phone,'6281581238231')
 assert.equal((await fetch(base+contactPath+'/contact')).status,401)
 async function updateContact(fields) {
  const current=await api('producer','/businesses/me')
  return api('producer','/businesses/me',200,{name:current.name,city:current.city,description:current.description,
   supplies_products:current.supplies_products,accepts_consignment:current.accepts_consignment,category:current.category,
   public_latitude:current.public_latitude,public_longitude:current.public_longitude,expected_version:current.version,
   ...fields},randomUUID(),'PATCH')
 }
 await updateContact({owner_phone_visibility:'public'})
 assert.equal((await (await fetch(base+contactPath)).json()).data.owner_phone,'6281581238231')
 await updateContact({owner_phone_visibility:'partners'})
 assert.equal(Object.hasOwn(await api('retailer',contactPath+'/contact'),'owner_phone'),false)
 const profileImage=await sendImage('producer','/businesses/me/image')
 assert.equal((await api('producer','/me')).business.image_id,profileImage.image_id)
 const mapOwner=await api('producer','/businesses/me')
 await api('producer','/businesses/me',422,{name:mapOwner.name,city:mapOwner.city,description:mapOwner.description,
  supplies_products:true,accepts_consignment:false,category:'makanan',expected_version:mapOwner.version,
  public_latitude:null,public_longitude:null,street_address:'Jalan Pemuda',public_street_address:'Jalan Pemuda'},randomUUID(),'PATCH')
 await api('producer','/businesses/me',200,{name:mapOwner.name,city:mapOwner.city,description:mapOwner.description,
  supplies_products:true,accepts_consignment:false,category:'makanan',expected_version:mapOwner.version,
  public_latitude:-6.98,public_longitude:110.41,street_address:'Jalan Pemuda',public_street_address:'Jalan Pemuda'},randomUUID(),'PATCH')
 assert.equal((await api('producer','/businesses/me')).street_address,'Jalan Pemuda')
 assert.equal((await api('producer','/businesses/me')).public_street_address,'Jalan Pemuda')
 const publicLocation=await api('outsider',contactPath)
 assert.equal(publicLocation.public_street_address,'Jalan Pemuda')
 assert.equal(publicLocation.public_latitude,-6.98)
 assert.equal(publicLocation.public_longitude,110.41)
 const mapPoints=await api('outsider','/map/businesses?city=semarang&category=makanan')
 assert.equal(mapPoints.length,1)
 assert.equal(mapPoints[0].image_id,profileImage.image_id)
 assert.equal(mapPoints[0].supplies_products,true)
 assert.deepEqual(await api('outsider','/map/filters'),{cities:['Semarang'],categories:[{code:'makanan',label:'Makanan'}]})
 const profilePath='/media/profile/'+profileImage.image_id
 await publicImage(profilePath,302)
 await api('outsider',profilePath+'/link',404)
 await api('producer',profilePath+'/link')
 const profile=await api('producer','/businesses/me')
 const hidden=await api('producer','/businesses/me/hide',200,{expected_version:profile.version})
 await publicImage(profilePath,404)
 assert.deepEqual(await api('outsider','/map/businesses'),[])
 assert.deepEqual(await api('outsider','/map/filters'),{cities:[],categories:[]})
 await api('producer',profilePath+'/link')
 await api('producer','/businesses/me/publish',200,{expected_version:hidden.version})
 const replacement=await sendImage('producer','/businesses/me/image')
 assert.notEqual(replacement.image_id,profileImage.image_id)
 assert.equal(uploadedImages.has('profile/'+profileImage.image_id),false)
 await publicImage(profilePath,404)
 const photoPath='/products/'+product.id+'/image'
 await sendImage('outsider',photoPath,404)
 await sendImage('producer',photoPath,422,Buffer.from('<svg></svg>'))
 const productImage=await sendImage('producer',photoPath)
 const publicProductPath='/media/product/'+productImage.image_id
 assert.equal((await api('producer','/products')).find(row=>row.id===product.id).image_id,productImage.image_id)
 assert.equal((await api('producer','/products/public')).find(row=>row.id===product.id).image_id,productImage.image_id)
 await publicImage(publicProductPath,302)
 await api('retailer',publicProductPath+'/link',404)
 const opportunity=await api('retailer','/opportunities',201,{seeking:'producer',title:'Butuh brownies',category:'makanan',region:'Semarang',quantity:30,unit:'kotak',schedule:'Setiap Jumat',requirements:'Kemasan rapi'})
 await api('retailer','/opportunities/'+opportunity.id+'/publish',200,{expected_version:opportunity.version})
 assert.equal((await api('outsider','/opportunities?q=brownies')).length,1)
 const app=await api('producer','/applications',201,{target_slug:businesses.retailer.slug,product_id:product.id,position:'producer',opportunity_id:opportunity.id,quantity:30,schedule:'Setiap Jumat',note:'Uji pengajuan'})
 await api('producer','/applications/'+app.id+'/comments',201,{body:'Bisa memasok Jumat pagi.'})
 assert.deepEqual(await api('outsider','/applications'),[])
 await api('producer','/applications/'+app.id+'/decision',404,{expected_version:app.version,decision:'accepted'})
 await api('retailer','/applications/'+app.id+'/decision',200,{expected_version:app.version,decision:'accepted'})
 assert.equal((await api('retailer','/applications'))[0].comments[0].body,'Bisa memasok Jumat pagi.')
 const partnerProfile=await api('retailer','/businesses/'+businesses.producer.slug)
 const applicationRow=(await api('retailer','/applications'))[0]
 assert.equal(applicationRow.partner_name,partnerProfile.name)
 assert.equal(applicationRow.partner_image_id,partnerProfile.image_id,'Application photo must use the current store profile')
 assert.equal(applicationRow.partner_category,partnerProfile.category)
 assert.equal((await api('retailer','/partnerships'))[0].partner_image_id,partnerProfile.image_id,'Partnership and application photos must match')
 const partnership=(await api('producer','/partnerships'))[0]
 const term=await api('producer','/partnerships/'+partnership.id+'/agreements',201,{expected_version:partnership.version,unit_sale_price:12000,unit_settlement_price:9000,min_quantity:5,settlement_due_days:7,delivery_terms:'Kirim setiap Jumat',return_terms:'Kemasan utuh',loss_terms:'Diskusikan bersama',ending_terms:'Selesaikan stok'})
 const acceptance={expected_version:term.revision}
 await api('outsider','/agreements/'+term.id+'/accept',404,acceptance)
 assert.equal((await api('producer','/agreements/'+term.id+'/accept',200,acceptance)).acceptance_count,1)
 const batch=await api('producer','/inventory/opening-stock',201,{product_id:product.id,lot_code:'BR-NOV',quantity:35,expires_on:''})
 await api('producer','/shipments',403,{partnership_id:partnership.id,batch_id:batch.id,quantity:30})
 assert.equal((await api('retailer','/agreements/'+term.id+'/accept',200,acceptance)).state,'active')
 assert.equal((await api('retailer',contactPath+'/contact')).owner_phone,'6281581238231')
 assert.equal(Object.hasOwn(await api('outsider',contactPath+'/contact'),'owner_phone'),false)
 const shipment=await api('producer','/shipments',201,{partnership_id:partnership.id,batch_id:batch.id,quantity:30})
 assert.equal((await api('producer','/inventory/balances')).own[0].available_quantity,5)
 const receivedPath='/shipments/'+shipment.id+'/receipts'
 await api('outsider',receivedPath,409,{expected_version:shipment.version,quantity:28})
 await api('retailer',receivedPath,409,{expected_version:shipment.version,quantity:31})
 const receiveKey=randomUUID()
 const receipt={expected_version:shipment.version,quantity:28}
 const posted=await api('retailer',receivedPath,200,receipt,receiveKey)
 assert.deepEqual(await api('retailer',receivedPath,200,receipt,receiveKey),posted)
 await api('retailer',receivedPath,409,{...receipt,quantity:29},receiveKey)
 const stock=await api('retailer','/inventory/balances')
 assert.equal(stock.incoming[0].available_quantity,28)
 assert.equal(stock.incoming[0].transit_quantity,2)
 assert.equal(stock.incoming[0].producer_id,businesses.producer.id)
 for (const actor of ['producer','retailer']) {
  const partnerCard=(await api(actor,'/partnerships')).find(k=>k.id===partnership.id)
  assert.equal(partnerCard.consigned_quantity,28)
  assert.equal(partnerCard.outstanding_amount,0)
  assert.equal(partnerCard.partner_name,actor==='producer'?businesses.retailer.name:businesses.producer.name)
 }
 assert.deepEqual(await api('outsider','/shipments'),[])
 assert.equal((await api('producer','/inventory/ledger')).length,5)
 const coffee=await api('retailer','/products',201,{name:'Kopi Susu',sku:'KP-01',category:'minuman',unit:'gelas',price_amount:10000,visibility:'private'})
 await api('retailer','/inventory/opening-stock',201,{product_id:coffee.id,lot_code:'KOPI-LAMA',quantity:2,expires_on:'2000-01-01'})
 await api('retailer','/inventory/opening-stock',201,{product_id:coffee.id,lot_code:'KOPI-AKTIF',quantity:1,expires_on:''})
 const catalog=await api('retailer','/pos/catalog')
 assert.equal(catalog.find(x=>x.product_id===product.id).image_id,productImage.image_id)
 await api('retailer',publicProductPath+'/link')
 const removed=await fetch(base+photoPath,{method:'DELETE',headers:{Authorization:'Bearer producer'}})
 assert.equal(removed.status,200)
 assert.equal((await removed.json()).data.image_id,null)
 assert.equal(uploadedImages.has('product/'+productImage.image_id),false)
 await publicImage(publicProductPath,404)
 assert.equal(catalog.find(x=>x.product_id===coffee.id).available_quantity,1)
 assert.deepEqual((await api('retailer','/pos/catalog?source=own')).map(x=>x.product_id),[coffee.id])
 assert.deepEqual((await api('retailer','/pos/catalog?source=consignment')).map(x=>x.product_id),[product.id])
 const items=[{product_id:coffee.id,quantity:1,unit_sale_price:10000},{product_id:product.id,quantity:1,unit_sale_price:12000}]
 const quote=await api('retailer','/sales/preview',200,{items})
 assert.equal(quote.total_amount,22000)
 assert.equal(quote.payables_created,9000)
 assert.equal(quote.retailer_consignment_share,3000)
 const saleBody={items,expected_total:22000,method:'cash',cash_received:25000,payment_received_confirmed:true}
 const saleKey=randomUUID()
 const sale=await api('retailer','/sales',201,saleBody,saleKey)
 assert.equal(sale.change_amount,3000)
 assert.equal(sale.own_sales,10000)
 assert.equal((await api('retailer','/sales',201,saleBody,saleKey)).id,sale.id)
 await api('retailer','/sales',409,saleBody)
 const [recordedSale]=await api('retailer','/sales')
 assert.equal(recordedSale.id,sale.id)
 const saleDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'}).format(new Date(recordedSale.created_at))
 assert.deepEqual((await api('retailer','/sales?start='+saleDay+'&end='+saleDay)).map(row=>row.id),[sale.id])
 assert.deepEqual((await api('retailer','/sales?range=7')).map(row=>row.id),[sale.id])
 assert.deepEqual((await api('retailer','/sales?range=30')).map(row=>row.id),[sale.id])
 assert.deepEqual(await api('retailer','/sales?start=2000-01-01&end=2000-01-01'),[])
 await api('retailer','/sales?start='+saleDay,422)
 await api('producer','/sales/'+sale.id,404)
 const producerSales=await api('producer','/consignment/sales')
 assert.equal(producerSales.length,1)
 assert.equal(producerSales[0].amount_due,9000)
 assert.ok(!Object.hasOwn(producerSales[0],'total_amount'))
 assert.deepEqual(await api('outsider','/invoices'),[])
 assert.equal((await api('retailer','/inventory/balances')).incoming[0].available_quantity,27)
 for (const actor of ['producer','retailer']) {
  const partnerCard=(await api(actor,'/partnerships')).find(k=>k.id===partnership.id)
  assert.equal(partnerCard.consigned_quantity,27)
  assert.equal(partnerCard.outstanding_amount,9000,'Unbilled sales must appear as pending settlement')
 }
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 const bill={partnership_id:partnership.id,period_start:day,period_end:day}
 const previewPath='/invoices/preview?'+new URLSearchParams({partnership:partnership.id,start:day,end:day})
 await api('retailer',previewPath,403)
 await api('outsider',previewPath,403)
 await api('producer','/invoices/preview?'+new URLSearchParams({partnership:partnership.id,start:day,end:'invalid'}),422)
 const invoicePreview=await api('producer',previewPath)
 assert.equal(invoicePreview.total_amount,9000)
 assert.equal(invoicePreview.sales_gross-invoicePreview.retailer_share+invoicePreview.adjustments,invoicePreview.total_amount)
 await api('retailer','/invoices/generate',403,bill)
 const invoice=await api('producer','/invoices/generate',201,bill)
 assert.equal(invoice.total_amount,9000)
 assert.equal((await api('producer',previewPath)).total_amount,0,'Previously invoiced events are excluded from preview')
 await api('producer','/invoices/generate',422,bill)
 const payment=await api('retailer','/invoices/'+invoice.id+'/payments',201,{amount:5000,method:'transfer',reference:'Lokal'})
 await api('retailer','/invoices/'+invoice.id+'/payments',409,{amount:5000,method:'transfer',reference:'Lokal'})
 let row=(await api('producer','/invoices'))[0]
 assert.equal(row.items.reduce((total,item)=>total+item.amount,0),row.total_amount,'Invoice product detail matches the immutable invoice total')
 assert.equal(row.items[0].product_name,'Brownies')
 assert.equal(row.confirmed_amount,0)
 assert.equal(row.pending_amount,5000)
 await api('outsider','/payments/'+payment.id+'/confirm',404,{reason:''})
 const evidence=new FormData()
 evidence.set('file',new File(['%PDF-1.7\nBukti fiktif untuk pengujian\n'],'bukti.pdf',{type:'application/pdf'}))
 const evidenceUpload=await fetch(base+'/payments/'+payment.id+'/evidence',{method:'POST',headers:{Authorization:'Bearer retailer'},body:evidence})
 assert.equal(evidenceUpload.status,201,await evidenceUpload.text())
 await api('outsider','/payments/'+payment.id+'/evidence',404)
 const evidenceLink=await api('producer','/payments/'+payment.id+'/evidence')
 assert.equal(evidenceLink.expires_in,120)
 assert.match(evidenceLink.url,/\/storage\/v1\/object\/sign\/lokama-payment-evidence\//)
 await api('producer','/payments/'+payment.id+'/confirm',200,{reason:''})
 row=(await api('retailer','/invoices'))[0]
 assert.equal(row.confirmed_amount,5000)
 assert.equal(row.pending_amount,0)
 assert.equal((await api('retailer','/partnerships')).find(k=>k.id===partnership.id).outstanding_amount,4000,'Confirmed payments reduce the card balance')
 const fullReceipt=await api('retailer','/sales/'+sale.id)
 const brownieLine=fullReceipt.allocations.find(x=>x.product_name==='Brownies')
 let correction=await api('retailer','/sales/'+sale.id+'/corrections',201,{allocation_id:brownieLine.id,quantity:1,condition:'sellable',reason:'Pelanggan mengembalikan barang'})
 await api('retailer','/sale-corrections/'+correction.id+'/post',403,{expected_version:correction.version})
 correction=await api('producer','/sale-corrections/'+correction.id+'/approve',200,{expected_version:correction.version})
 await api('retailer','/sale-corrections/'+correction.id+'/post',200,{expected_version:correction.version})
 assert.equal((await api('retailer','/inventory/balances')).incoming[0].available_quantity,28)
 let returned=await api('retailer','/returns',201,{shipment_id:shipment.id,quantity:3,kind:'unsold',reason:'Mitra perlu rotasi produk'})
 assert.equal((await api('retailer','/inventory/balances')).incoming[0].available_quantity,25)
 returned=await api('producer','/returns/'+returned.id+'/approve',200,{expected_version:returned.version})
 returned=await api('retailer','/returns/'+returned.id+'/dispatch',200,{expected_version:returned.version})
 await api('producer','/returns/'+returned.id+'/receive',200,{expected_version:returned.version})
 assert.equal((await api('producer','/inventory/balances')).own[0].available_quantity,8)
 let reconcile=await api('retailer','/reconciliations',201,{shipment_id:shipment.id,actual_quantity:24,reason:'Satu unit hilang ketika dihitung'})
 assert.equal(reconcile.expected_quantity,25)
 reconcile=await api('producer','/reconciliations/'+reconcile.id+'/approve',200,{expected_version:reconcile.version})
 await api('retailer','/reconciliations/'+reconcile.id+'/post',200,{expected_version:reconcile.version})
 assert.equal((await api('retailer','/inventory/balances')).incoming[0].available_quantity,24)
 assert.equal((await api('retailer','/invoices'))[0].confirmed_amount,5000)
 assert.deepEqual(await api('outsider','/returns'),[])
 assert.deepEqual(await api('outsider','/reconciliations'),[])
 const report=await api('retailer','/reports/summary')
 const dashboardReport=await api('retailer','/reports/summary?view=dashboard')
 assert.equal(dashboardReport.own_sales,report.own_sales)
 assert.equal(dashboardReport.consignment_gross,report.consignment_gross)
 assert.equal(dashboardReport.categories.reduce((total,item)=>total+item.sales,0),report.own_sales+report.consignment_gross)
 assert.ok(dashboardReport.top_products.length>0)
 assert.ok(dashboardReport.store_product_units>0)
 assert.ok(dashboardReport.active_partners>0)
 const weeklyDashboard=await api('retailer','/reports/summary?view=dashboard&range=7')
 assert.equal(weeklyDashboard.daily_sales.length,7)
 const allDashboard=await api('retailer','/reports/summary?view=dashboard&range=all')
 assert.equal(allDashboard.period_end,dashboardReport.period_end)
 assert.ok(allDashboard.store_product_units>=dashboardReport.store_product_units)
 const allLines=await api('retailer','/reports/drilldown?range=all')
 assert.ok(allLines.length>0)
 await api('retailer','/reports/summary?range=invalid',422)
 assert.equal(report.own_sales,10000)
 assert.equal(report.consignment_gross,12000)
 assert.equal(report.daily_sales.length,30)
 assert.equal(report.daily_sales.at(-1).date,report.period_end)
 assert.equal(report.daily_sales.reduce((total,day)=>total+day.total,0),report.own_sales+report.consignment_gross)
 assert.equal(report.posted_correction_gross,12000)
 const details=await api('producer','/reports/drilldown?metric=producer_rights')
 assert.equal(details[0].visible_unit_value,9000)
 assert.ok(!Object.hasOwn(details[0],'total_amount'))
 const expiry=await api('retailer','/inventory/expiry')
 assert.equal(expiry.find(x=>x.lot_code==='KOPI-LAMA').available_quantity,2)
 const health=await api('producer','/partnerships/'+partnership.id+'/health')
 assert.equal(health.returned_units,3)
 assert.equal(health.stock_discrepancies,1)
 await api('outsider','/partnerships/'+partnership.id+'/health',404)
 const suggested=await api('producer','/recommendations/partners?product_id='+product.id)
 assert.equal(suggested[0].slug,businesses.retailer.slug)
 assert.equal(suggested[0].category_matches,true)
 let supply=await api('retailer','/supply-requests',201,{partnership_id:partnership.id,quantity:40,needed_on:day,note:'Kebutuhan tambahan'})
 supply=await api('producer','/supply-requests/'+supply.id+'/decision',200,{expected_version:supply.version,decision:'alternative',quantity:35,needed_on:day,note:'Kapasitas 35'})
 supply=await api('retailer','/supply-requests/'+supply.id+'/decision',200,{expected_version:supply.version,decision:'accepted',quantity:0,needed_on:'',note:''})
 await api('producer','/supply-requests/'+supply.id+'/fulfillments',201,{shipment_id:shipment.id})
 const supplyReport=(await api('producer','/supply-requests'))[0]
 assert.equal(supplyReport.shipped,30)
 assert.equal(supplyReport.received,28)
 const analysis=await api('retailer','/ai/analyze',200,{question:'Bagaimana penjualan titipan?'})
 assert.equal(analysis.mode,'report_fallback')
 assert.equal(analysis.metrics.retailer_share,3000)
 await api('retailer','/ai/record/parse',503,{text:'Stok awal kopi 20 batch KOPI-01'})
 await db.query("UPDATE lokama.profiles SET sandbox_participant=true WHERE user_id IN ($1,$2)",[identities.producer,identities.capital])
 await db.query("UPDATE lokama.profiles SET sandbox_participant=false WHERE user_id=$1",[identities.outsider])
 await db.query("UPDATE lokama.profiles SET role='capital_partner' WHERE user_id=$1",[identities.capital])
 await db.query("UPDATE lokama.profiles SET role='admin' WHERE user_id=$1",[identities.admin])
 // Admin photos must use the same Storage objects as the owning business,
 // including private listings. Unrelated users and anonymous visitors stay blocked.
 const adminProfilePhoto=await sendImage('producer','/businesses/me/image')
 const adminProductPhoto=await sendImage('producer','/products/'+product.id+'/image')
 await db.query("UPDATE lokama.businesses SET visibility='private' WHERE id=$1",[businesses.producer.id])
 await publicImage('/media/profile/'+adminProfilePhoto.image_id,404)
 await publicImage('/media/product/'+adminProductPhoto.image_id,404)
 const adminProfileLink=await api('admin','/media/profile/'+adminProfilePhoto.image_id+'/link')
 const adminProductLink=await api('admin','/media/product/'+adminProductPhoto.image_id+'/link')
 assert.ok(adminProfileLink.url.includes('profile/'+adminProfilePhoto.image_id))
 assert.ok(adminProductLink.url.includes('product/'+adminProductPhoto.image_id))
 await api('outsider','/media/profile/'+adminProfilePhoto.image_id+'/link',404)
 await api('outsider','/media/product/'+adminProductPhoto.image_id+'/link',404)
 await api('admin','/media/profile/'+'0'.repeat(32)+'/link',404)
 assert.equal((await api('admin','/admin/umkm')).find(row=>row.id===businesses.producer.id).image_id,adminProfilePhoto.image_id)
 assert.equal((await api('admin','/admin/products')).find(row=>row.id===product.id).image_id,adminProductPhoto.image_id)
 await db.query("UPDATE lokama.businesses SET visibility='public' WHERE id=$1",[businesses.producer.id])
 console.log('LULUS: foto kedai dan produk admin sinkron, akses foto privat terbatas, foto tidak tersedia ditolak.')

 const planInput={title:'Ekspansi simulasi produksi brownies',objective:'Tambah kapasitas di dapur uji',public_summary:'Tambah satu oven simulasi',funding_need:20000000,budget:[{label:'Oven',amount:15000000},{label:'Pelatihan',amount:5000000}],current_capacity:40,target_capacity:80,capacity_unit:'kotak per minggu',assumptions:'Permintaan stabil',risks:'Perawatan oven'}
 await api('outsider','/expansion/plans',403,planInput)
 let plan=await api('producer','/expansion/plans',201,planInput)
 plan=await api('producer','/expansion/plans/'+plan.id+'/publish',200,{expected_version:plan.revision,include_report:true})
 const listed=await api('outsider','/expansion/plans/'+plan.id)
 assert.equal(listed.mode,'simulation')
 assert.ok(!Object.hasOwn(listed,'assumptions'))
 assert.ok(!Object.hasOwn(listed,'budget'))
 await api('producer','/expansion/plans/'+plan.id+'/interest',403,{intro:'Minat melihat rencana simulasi'})
 const room=await api('capital','/expansion/plans/'+plan.id+'/interest',201,{intro:'Simulasi permintaan diskusi'})
 const roomPath='/expansion/discussions/'+room.id
 await api('outsider',roomPath,403)
 await api('capital',roomPath+'/report',404)
 const grant=await api('capital',roomPath+'/access',201,{purpose:'Membaca informasi simulasi'})
 await api('capital','/expansion/access/'+grant.id+'/approve',403,{days:3})
 await api('producer','/expansion/access/'+grant.id+'/approve',200,{days:3})
 assert.equal((await api('capital',roomPath+'/report')).mode,'simulation')
 await api('producer','/expansion/access/'+grant.id+'/revoke',200,{days:0})
 await api('capital',roomPath+'/report',404)
 await api('producer',roomPath+'/messages',201,{body:'Pertemuan simulasi',meeting_at:new Date(Date.now()+86400000).toISOString()})
 const notice=(await api('capital','/notifications')).find(x=>x.target==='/diskusi/'+room.id)
 assert.ok(notice)
 await api('capital','/notifications/read',200,{event_key:notice.event_key})
 assert.ok((await api('capital','/notifications')).find(x=>x.event_key===notice.event_key).read_at)
 assert.ok(!(await api('outsider','/notifications')).some(x=>x.target==='/diskusi/'+room.id))
 await api('producer',roomPath+'/outcomes',201,{outcome:'closed',note:'Penjajakan simulasi telah selesai'})
 assert.equal((await api('capital',roomPath)).status,'closed')
 const dashboardDiscussion=(await api('capital','/expansion/discussions')).find(item=>item.id===room.id)
 assert.equal(dashboardDiscussion.last_message.body,'Pertemuan simulasi')
 assert.equal(dashboardDiscussion.meetings[0].body,'Pertemuan simulasi')
 assert.equal(dashboardDiscussion.access.find(item=>item.id===grant.id).status,'revoked')
 assert.equal(dashboardDiscussion.outcome.outcome,'closed')
 await api('outsider','/expansion/discussions',403)
 await api('capital',roomPath+'/messages',404,{body:'Tidak dapat dikirim setelah tutup'})
 const mod=await api('retailer','/moderation/reports',201,{business_slug:businesses.outsider.slug,reason:'Profil fiktif untuk uji moderasi'})
 await api('retailer','/admin/reports',403)
 await api('admin','/admin/reports/'+mod.id+'/actions',201,{action:'suspend',note:'Uji penangguhan akun fiktif'})
 await api('outsider','/me',403)
 await api('retailer','/businesses/'+businesses.outsider.slug,404)
 assert.equal((await api('admin','/admin/reports'))[0].actions.length,1)
 await api('admin','/admin/reports/'+mod.id+'/actions',201,{action:'restore',note:'Akun fiktif dipulihkan'})
 await api('outsider','/me')
 console.log('LULUS: isolasi sandbox, permintaan izin, pencabutan, notifikasi privat, hasil penjajakan, dan audit admin.')

 console.log('LULUS: laporan dan sumber terotorisasi, kedaluwarsa, kondisi mitra, rekomendasi, pasokan parsial, dan AI fallback.')

 console.log('LULUS: persetujuan koreksi, retur fisik, penahanan stok, rekonsiliasi, dan histori pembayaran tetap utuh.')

 console.log('LULUS: kasir campuran, pemblokiran batch kedaluwarsa, retry, proyeksi produsen, dan setoran sebagian.')

 console.log('LULUS: peluang, tiga tenant, persetujuan dua pihak, saldo batch, kirim 30/terima 28, rollback, dan retry idempoten.')
}finally{server.kill();auth.close();await pg.stop();await db.close();}
