const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
for(const file of ['dist/price-ui.js','dist/release/worldtour-1/price-ui.js','dist/release/pack-20261220-1/price-ui.js']){
 const source=fs.readFileSync(file,'utf8'),body=source.slice(source.indexOf('function priceButtons(){'),source.indexOf('function pricePhase('));
 const els=new Map();let bonusRefreshes=0;
 const ctx=vm.createContext({$:id=>{if(!els.has(id))els.set(id,{});return els.get(id)},priceText(){},pricePhaseValue:'disconnected',priceLoading:false,pricePaused:false,pricePhysical:false,priceTurn:{isOpen:false},turnActive:false,priceTurnActive(){return ctx.turnActive},priceAwaitingPass:false,priceMenuMode:'',retryAllowed:false,priceCanRetry(){return ctx.retryAllowed},priceBonusButtons(){bonusRefreshes++}});
 const refresh=()=>vm.runInContext('priceButtons()',ctx);
 vm.runInContext(body,ctx);
 for(const phase of ['disconnected','error','connecting','reconnecting','calibrating','ready']){
  ctx.pricePhaseValue=phase;refresh();
  assert.equal(els.get('priceStartDemo').hidden,!['disconnected','error'].includes(phase));
  assert.equal(els.get('priceStartBall').hidden,phase!=='ready');
  assert.equal(els.get('priceStartBall').disabled,phase!=='ready');
 }
 ctx.priceLoading=true;refresh();assert(els.get('priceStartBall').disabled);assert(els.get('priceStartDemo').disabled);ctx.priceLoading=false;
 // The legacy pack lacks the turn gate; exercise the added input gates in both current bundles.
 if(body.includes('priceTurn')){
  const timed=['priceLock','priceChooseRed','priceChooseBlue','pricePredictHigher','pricePredictLower','priceMinus','pricePlus','priceFine'];
  const blocked=flag=>{for(const id of timed)assert.equal(els.get(id).disabled,flag,id+' gate in '+file)};
  ctx.pricePhysical=true;ctx.turnActive=true;ctx.priceTurn.isOpen=false;refresh();blocked(true);assert(!els.get('pricePassGo').disabled);
  ctx.priceTurn.isOpen=true;refresh();blocked(false);
  ctx.priceAwaitingPass=true;refresh();blocked(true);assert(!els.get('pricePassGo').disabled);
  ctx.priceAwaitingPass=false;ctx.pricePaused=true;refresh();blocked(true);assert(els.get('priceNext').disabled);assert(els.get('pricePassGo').disabled);
  ctx.pricePaused=false;refresh();blocked(false);assert(!els.get('priceNext').disabled);
  assert(bonusRefreshes>0,'bonus controls refreshed by the current runtime');
  if(body.includes('priceCanRetry')){assert(els.get('priceRetryPass').disabled&&els.get('priceRetryPrediction').disabled);ctx.retryAllowed=true;refresh();assert(!els.get('priceRetryPass').disabled&&!els.get('priceRetryPrediction').disabled);ctx.priceMenuMode='menu';refresh();assert(els.get('priceRetryPass').disabled&&els.get('priceRetryPrediction').disabled);ctx.priceMenuMode='';ctx.pricePaused=true;refresh();assert(els.get('priceRetryPass').disabled&&els.get('priceRetryPrediction').disabled);}
 }
}
console.log('Ball-first start controls verified in all Price This runtime bundles; untimed turn gate, handoff, pause, and bonus-refresh gates verified in current bundles.');
