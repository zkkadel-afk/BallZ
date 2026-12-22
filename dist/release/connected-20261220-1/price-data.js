/* Factual retailer price observations from the named product pages, retrieved
   Dec 20 2026. No retailer photography copied; these are dated game answers,
   not checkout quotes. Open Prices is a separate ODbL provider. */
(function(global){
 const I=global.BallZInternet||(typeof require==='function'?require('./internet-engine.js'):null);
 const stamp='2026-12-20';
 const entries=[
 ['87450164','Bounty paper towels','Select-A-Size · 6 Mega rolls, 164 sheets each','Household',2249,'🧻'],
 ['87877055','Dawn Ultra dish soap','Original · 18 fl oz bottle','Household',299,'🧴'],
 ['79318251','Hamilton Beach toaster','Black · 2-slice, model 22633','Kitchen',2999,'🍞'],
 ['87085874','Crest 3D White toothpaste','Stain Eraser, Icy Clean Mint · 3.8 oz','Personal care',399,'🪥'],
 ['39602815','Cheerios cereal','Plain · 8.9 oz box','Grocery',329,'🥣'],
 ['14151826','Crayola crayons','Classic colors · 24 count','School supplies',149,'🖍️'],
 ['91025668','Owala FreeSip water bottle','Due North · 24 oz stainless steel','Everyday carry',2999,'🚰'],
 ['13918060','Tide Original laundry detergent','HE concentrated liquid · 64 loads, 80 fl oz listing title','Household',1299,'🧺'],
 ['12771015','Wilson Championship tennis balls','Can of 3 balls','Sport',359,'🎾'],
 ['14542252','Dove Daily Moisture shampoo','12 fl oz bottle','Personal care',489,'🧴'],
 ['76486425','Duracell Optimum AA batteries','8-pack · alkaline','Household',1319,'🔋'],
 ['14735602','Campbell’s tomato soup','Condensed · 10.75 oz can','Grocery',159,'🥫'],
 ['10291925','Lodge cast iron skillet','10.25 inch · pre-seasoned','Kitchen',2499,'🍳'],
 ['81278307','Sharpie permanent markers','Black, fine point · 12 pack','School supplies',999,'🖊️'],
 ['14783169','Rubik’s Cube','Classic 3 × 3 puzzle','Toys',999,'🧩'],
 ['94978896','Scrub Daddy dye-free sponges','3 count','Household',399,'🧽']
 ];
 const seed=entries.map(([id,name,detail,category,cents,icon])=>({id:'target-'+id,name,detail,category,cents,icon,source:'Target',sourceUrl:'https://www.target.com/p/-/A-'+id,observed:stamp,kind:'Retailer listed price',currency:'USD'}));
 seed.push({id:'ikea-20611108',name:'IKEA FRAKTA shopping bag',detail:'Blue · large, 19 gallon',category:'Everyday carry',cents:99,icon:'🛍️',source:'IKEA',sourceUrl:'https://www.ikea.com/us/en/p/frakta-shopping-bag-large-blue-20611108/',observed:stamp,kind:'Retailer listed price',currency:'USD'},
 {id:'ikea-60623109',name:'IKEA POKAL drinking glass',detail:'Gray · 12 oz · single glass price',category:'Kitchen',cents:249,icon:'🥛',source:'IKEA',sourceUrl:'https://www.ikea.com/us/en/p/pokal-glass-gray-60623109/',observed:stamp,kind:'Retailer listed price',currency:'USD'});
 function cleanSnapshot(v){if(!v||typeof v.name!=='string'||!Number.isInteger(v.cents)||v.cents<=0||!v.id||!/^https:\/\//.test(v.sourceUrl))return null;return {...v}}
 const safeText=(s,max)=>typeof s==='string'?s.trim().slice(0,max):'';
 function normalizeOpen(r){
  if(!r||r.type!=='PRODUCT'||r.currency!=='USD'||!r.product_code||!r.proof_id||r.duplicate_of||r.price_per&&r.price_per!=='UNIT'||r.price_is_discounted||r.receipt_quantity!=null&&Number(r.receipt_quantity)!==1)return null;
  const location=r.location||{},p=r.product||{},country=location.osm_address_country_code;if(country&&String(country).toUpperCase()!=='US')return null;
  const name=safeText(p.product_name||r.product_name,100),quantity=safeText(p.quantity,70),brand=safeText(p.brands,65),cents=Math.round(Number(r.price)*100);
  if(!name||!quantity||!r.date||!Number.isFinite(cents)||cents<35||cents>15000||!Number.isInteger(Number(r.id)))return null;
  const sourceUrl='https://prices.openfoodfacts.org/api/v1/prices/'+Number(r.id);
  let imageUrl=null;try{const u=new URL(p.image_url);if(u.protocol==='https:'&&(/(^|\.)openfoodfacts\.org$/.test(u.hostname)))imageUrl=u.href}catch{}
  return {id:'open-'+String(r.product_code),observationId:Number(r.id),name,detail:[brand,quantity].filter(Boolean).join(' · '),category:'Grocery / household',cents,icon:'🛒',source:safeText(location.osm_name||location.osm_brand,60)||'Open Prices',city:safeText(location.osm_address_city,48),sourceUrl,observed:String(r.date).slice(0,10),kind:'Community price observation',currency:'USD',imageUrl,license:'ODbL 1.0',imageCredit:'Open Food Facts contributors · CC BY-SA'};
 }
 async function fetchOpen(fetcher){
  const params=new URLSearchParams({currency:'USD',type:'PRODUCT',price__gte:'0.35',price__lte:'150',order_by:'-date',size:'100',price_is_discounted:'false'});
  // Public read-only API; one bounded page, no user identifiers/proof images saved.
  const result=await I.jsonFetch('https://prices.openfoodfacts.org/api/v1/prices?'+params,10000,fetcher);
  const rows=result?.items||result?.results||[];
  // Keep raw provider records separate and strip contributor, receipt, exact store address data.
  return rows.map(r=>({id:r.id,type:r.type,currency:r.currency,product_code:r.product_code,product_name:r.product_name,proof_id:r.proof_id,duplicate_of:r.duplicate_of,price_per:r.price_per,price_is_discounted:r.price_is_discounted,receipt_quantity:r.receipt_quantity,price:r.price,date:r.date,location:{osm_name:r.location?.osm_name,osm_brand:r.location?.osm_brand,osm_address_city:r.location?.osm_address_city,osm_address_country_code:r.location?.osm_address_country_code},product:{product_name:r.product?.product_name,quantity:r.product?.quantity,brands:r.product?.brands,image_url:r.product?.image_url}}));
 }
 const registry=new I.ProviderRegistry().register({id:'retail',label:'US retail edition',asOf:stamp,seed,normalize:cleanSnapshot}).register({id:'open-prices',label:'Open Prices',version:1,fetch:fetchOpen,normalize:normalizeOpen,ttl:3600000,minItems:8,license:'Open Prices · Open Database License (ODbL) 1.0'});
 const api={registry,seed,normalizeOpen,fetchOpen};
 global.PriceData=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
