import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { stageManifest as rawStageManifest, publishManifest } from '../../scripts/catalog/stage.mjs';
const imageHash = 'a'.repeat(64);
const uploadedImages = new Map([[imageHash, 'https://example.com/photo.jpg']]);
const stageManifest = (db, input, images = uploadedImages, progress) => rawStageManifest(db, input, images, progress);
import { reserveCart } from '../../src/lib/catalog/checkout.ts';
import { publicProduct, publishedProductWhere } from '../../src/lib/catalog/public.ts';
import { reviewProduct } from '../../src/lib/catalog/review.ts';

const url = new URL(process.env.CATALOG_TEST_DATABASE_URL || 'http://invalid');
if (!['127.0.0.1','localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) throw Error('Use an isolated local *_test database via CATALOG_TEST_DATABASE_URL');
const db = new PrismaClient({ datasources: { db: { url: url.href } } });
after(() => db.$disconnect());
function manifest() {
 const key = randomUUID().replaceAll('-','').slice(0,24);
 return { schemaVersion:1, products:[{ importKey:`pfp_${key}`, fingerprint:key, name:`Synthetic ${key}`, description:'', publicationStatus:'draft', reviewFlags:[], images:[{sha256:imageHash,filename:'test.jpg'}], categories:[{name:'Synthetic tests',slug:'synthetic-tests'}],lots:[
  {importKey:`pfl_${key}`, fingerprint:key, label:'Lot A',lotNumber:'A',barcode:'0001',expiresAt:'2035-01-01',price:100,costPrice:50,quantity:3,isEnabled:false,reviewFlags:[],sourceData:{rows:[]}},
  {importKey:`pfl_${randomUUID().replaceAll('-','').slice(0,24)}`,fingerprint:key,label:'Lot B',lotNumber:'B',barcode:'0002',expiresAt:'2036-01-01',price:130,costPrice:70,quantity:2,isEnabled:false,reviewFlags:[],sourceData:{rows:[]}},
 ]}],rejected:[] };
}
async function fixture() {
 const data=manifest();
 // Ensure independent keys even when the randomly generated key already ends in f.
 data.products[0].lots[1].importKey=`pfl_${randomUUID().replaceAll('-','').slice(0,24)}`;
 await stageManifest(db,data);
 const p=await db.product.findUniqueOrThrow({where:{importKey:data.products[0].importKey},include:{lots:{orderBy:{label:'asc'}},inventory:true}});
 return {data,p};
}
async function publish(p) {
 await db.product.update({where:{id:p.id},data:{publicationStatus:'published'}});
 await db.productLot.updateMany({where:{productId:p.id},data:{isEnabled:true}});
}
async function order(items) {
 return db.$transaction(async tx=> {
  const {subtotal,itemRows}=await reserveCart(tx,items);
  return tx.order.create({data:{orderNumber:randomUUID(),customerName:'Synthetic test',customerPhone:'0000000000',wilaya:'Test',commune:'Test',subtotal,shippingCost:0,discount:0,total:subtotal,items:{create:itemRows}},include:{items:true}});
 },{isolationLevel:'Serializable'});
}

test('staging is private and reruns cannot reset stock or overwrite a changed snapshot',async()=>{
 const {data,p}=await fixture();
 assert.equal(p.publicationStatus,'draft');assert.equal(p.description,'');assert.equal(p.lots[0].isEnabled,false);
 assert.equal(await db.product.count({where:{id:p.id,...publishedProductWhere()}}),0);
 await db.productLot.update({where:{id:p.lots[0].id},data:{quantity:1}});
 assert.deepEqual(await stageManifest(db,data),{created:0,skipped:1});
 assert.equal((await db.productLot.findUnique({where:{id:p.lots[0].id}})).quantity,1);
 data.products[0].fingerprint='changed';await assert.rejects(()=>stageManifest(db,data),/Snapshot différent/);
});
test('public payload contains only saleable lot data, with no costs or provenance',async()=>{
 const {p}=await fixture();await publish(p);
 const loaded=await db.product.findUnique({where:{id:p.id},include:{lots:true,inventory:true}});
 const safe=publicProduct(loaded);const json=JSON.stringify(safe);
 assert.equal(safe.lots.length,2);assert.equal(safe.price,100);assert.equal(safe.inventory.quantity,5);
 for(const field of ['costPrice','sourceData','fingerprint','importKey','reviewFlags','reviewedBy'])assert.equal(json.includes(`"${field}"`),false,field);
});
test('checkout enforces publication, lot choice, lot ownership, activation, expiry, quantity and server price',async()=>{
 const {p}=await fixture();const item={productId:p.id,lotId:p.lots[0].id,quantity:1};
 await assert.rejects(()=>order([item]),/indisponible/);
 await publish(p);
 await assert.rejects(()=>order([{...item,lotId:undefined}]),/lot disponible/);
 await assert.rejects(()=>order([{...item,lotId:'another-product-lot'}]),/lot disponible/);
 await assert.rejects(()=>order([{...item,quantity:0.5}]),/Quantité/);
 await assert.rejects(()=>order([{...item,expectedUnitPrice:1}]),/prix/);
 await db.productLot.update({where:{id:item.lotId},data:{isEnabled:false}});await assert.rejects(()=>order([item]),/lot disponible/);
 await db.productLot.update({where:{id:item.lotId},data:{isEnabled:true,expiresAt:new Date('2020-01-01')}});await assert.rejects(()=>order([item]),/lot disponible/);
});
test('chosen lot price and snapshots are used, other lot stock remains unchanged',async()=>{
 const {p}=await fixture();await publish(p);
 const o=await order([{productId:p.id,lotId:p.lots[1].id,quantity:2,expectedUnitPrice:130}]);
 assert.equal(o.total,260);assert.equal(o.items[0].lotLabel,'Lot B');assert.equal(o.items[0].lotExpiresAt.toISOString().slice(0,10),'2036-01-01');
 const lots=await db.productLot.findMany({where:{productId:p.id},orderBy:{label:'asc'}});assert.deepEqual(lots.map(l=>l.quantity),[3,0]);
 assert.equal((await db.inventory.findUnique({where:{productId:p.id}})).quantity,3);
});
test('a failure later in the basket rolls back all stock and movements',async()=>{
 const {p}=await fixture();await publish(p);const item={productId:p.id,lotId:p.lots[0].id,quantity:2};
 await assert.rejects(()=>order([item,item]),/Stock insuffisant/);
 assert.equal((await db.productLot.findUnique({where:{id:item.lotId}})).quantity,3);
 assert.equal((await db.inventory.findUnique({where:{productId:p.id}})).quantity,5);
 assert.equal(await db.inventoryMovement.count({where:{inventoryId:p.inventory.id,type:'order'}}),0);
});
test('simultaneous buyers cannot oversell the same lot',async()=>{
 const {p}=await fixture();await publish(p);const item={productId:p.id,lotId:p.lots[0].id,quantity:2};
 const outcomes=await Promise.allSettled([order([item]),order([item])]);assert.equal(outcomes.filter(o=>o.status==='fulfilled').length,1);
 assert.equal((await db.productLot.findUnique({where:{id:item.lotId}})).quantity,1);
});
test('review requires acknowledgment and prevents stale stock edits',async()=>{
 const {p}=await fixture();const body={name:p.name,description:'',categoryId:p.categoryId,publicationStatus:'published',acknowledgeReview:false,lots:p.lots.map(l=>({...l,updatedAt:l.updatedAt.toISOString(),expiresAt:l.expiresAt.toISOString().slice(0,10),isEnabled:true}))};
 await assert.rejects(()=>db.$transaction(tx=>reviewProduct(tx,p.id,body,'test')),/Confirmez/);
 body.acknowledgeReview=true;await db.$transaction(tx=>reviewProduct(tx,p.id,body,'test'),{isolationLevel:'Serializable'});
 await order([{productId:p.id,lotId:p.lots[0].id,quantity:1}]);
 await assert.rejects(()=>db.$transaction(tx=>reviewProduct(tx,p.id,body,'test')),/changé/);
 assert.equal((await db.productLot.findUnique({where:{id:p.lots[0].id}})).quantity,2);
});

test('bulk staging crosses batch boundaries and preserves images, provenance and inventory audits', async () => {
 const products = Array.from({length: 101}, () => {
  const p = manifest().products[0];
  p.lots[1].importKey = `pfl_${randomUUID().replaceAll('-', '').slice(0,24)}`;
  p.images = [{sha256: imageHash,filename:'test.jpg'}];
  return p;
 });
 const input = {schemaVersion: 1, products, rejected: []};
 const progress = [];
 assert.deepEqual(await stageManifest(db, input, new Map([[imageHash, 'https://example.com/photo.jpg']]), p => progress.push(p)), {created: 101, skipped: 0});
 assert.deepEqual(progress.map(p => p.created), [100,101]);
 const saved = await db.product.findMany({where:{importKey:{in:products.map(p=>p.importKey)}},include:{lots:true,images:true,inventory:{include:{movements:true}}}});
 assert.equal(saved.length,101);
 for(const p of saved){assert.equal(p.publicationStatus,'draft');assert.equal(p.lots.length,2);assert.ok(p.lots.every(l=>!l.isEnabled));assert.equal(p.inventory.quantity,5);assert.equal(p.inventory.movements.length,1);assert.equal(p.inventory.movements[0].delta,5);assert.equal(p.images[0].url,'https://example.com/photo.jpg');}
 assert.deepEqual(await stageManifest(db,input),{created:0,skipped:101});
});

test('a database failure rolls back the entire import batch', async () => {
 const a=manifest().products[0], b=manifest().products[0];
 for(const p of [a,b])p.lots[1].importKey=`pfl_${randomUUID().replaceAll('-','').slice(0,24)}`;
 const category=await db.category.findUniqueOrThrow({where:{slug:'synthetic-tests'}});
 await db.product.create({data:{name:'Existing slug conflict',slug:b.importKey.replace('pfp_','catalogue-'),sku:randomUUID(),price:10,categoryId:category.id}});
 await assert.rejects(()=>stageManifest(db,{schemaVersion:1,products:[a,b],rejected:[]}));
 assert.equal(await db.product.count({where:{importKey:{in:[a.importKey,b.importKey]}}}),0);
 assert.equal(await db.productLot.count({where:{importKey:{in:[...a.lots,...b.lots].map(l=>l.importKey)}}}),0);
});

test('import refuses products without photos and missing uploads before database writes', async () => {
 const input=manifest();input.products[0].images=[];
 await assert.rejects(()=>stageManifest(db,input),/Photo obligatoire/);
 input.products[0].images=[{sha256:imageHash,filename:'test.jpg'}];
 await assert.rejects(()=>rawStageManifest(db,input,new Map()),/Photo non téléversée/);
 assert.equal(await db.product.count({where:{importKey:input.products[0].importKey}}),0);
});

test('direct publication enables eligible photographed lots without review and preserves state on rerun', async () => {
 const {data,p}=await fixture();
 await db.productLot.update({where:{id:p.lots[1].id},data:{price:0}});
 assert.deepEqual(await publishManifest(db,data),{published:1,enabledLots:1,excludedLots:1,unchanged:0});
 const published=await db.product.findUniqueOrThrow({where:{id:p.id},include:{lots:true}});
 assert.equal(published.publicationStatus,'published');assert.ok(published.lots.every(l=>l.reviewedAt===null));
 await db.productLot.update({where:{id:p.lots[0].id},data:{isEnabled:false,quantity:1}});
 assert.deepEqual(await publishManifest(db,data),{published:0,enabledLots:0,excludedLots:0,unchanged:1});
 const lot=await db.productLot.findUniqueOrThrow({where:{id:p.lots[0].id}});assert.equal(lot.isEnabled,false);assert.equal(lot.quantity,1);
});

test('direct publication excludes expired and explicitly restricted lots', async () => {
 const {data,p}=await fixture();
 await db.productLot.update({where:{id:p.lots[0].id},data:{expiresAt:new Date('2020-01-01')}});
 await db.productLot.update({where:{id:p.lots[1].id},data:{reviewFlags:['source_restriction_to_verify']}});
 const result=await publishManifest(db,data);assert.equal(result.enabledLots,0);assert.equal(result.excludedLots,2);
 assert.equal(await db.productLot.count({where:{productId:p.id,isEnabled:true}}),0);
});
