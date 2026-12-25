/* A real Chrome render of the production entry page, with the existing
   demo and a simulated ready Ball2 for visual inspection only. No changes
   to production code, Bluetooth services or motion input. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const output=process.argv[2]||'/tmp/ballz-arcade-preview';
fs.mkdirSync(output,{recursive:true});
async function main(){
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 assert(pages?.length,'headless Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map();
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(!r.id)return;const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 function cdp(method,params={}){return new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))})}
 async function evalPage(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 async function until(expression,description){for(let i=0;i<160;i++){if(await evalPage(expression))return;await sleep(100)}throw Error('Timed out: '+description+' · '+await evalPage('document.body.innerText.slice(0,1200)'))}
 async function size(width,height){await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})}
 async function shot(name,width,height,scale=1){
  const r=await cdp('Page.captureScreenshot',{format:'jpeg',quality:72,clip:{x:0,y:0,width,height,scale},captureBeyondViewport:false});
  fs.writeFileSync(output+'/'+name+'.jpg',Buffer.from(r.data,'base64'));
  // Small chunks avoid log-line truncation and allow direct inspection even
  // when the repo connector cannot materialize Actions artifacts locally.
  for(const [i,chunk] of r.data.match(/.{1,3400}/g).entries())console.log('VISUAL_PREVIEW '+name+' '+i+' '+chunk);
 }
 // Verify the actual production cascade at the pending-selection state.
 // Set only visual attributes synchronously, never simulate a gesture or start a game.
 async function confirmationCue(selector,art=false,direct=false,leave=false){
  const result=await evalPage(`(()=>{const b=document.querySelector(${JSON.stringify(selector)});if(!b||!b.getClientRects().length)return null;
   const box=()=>b.getBoundingClientRect(),label=b.querySelector('strong')||b,top=()=>label.getBoundingClientRect().top-box().top;
   const before=top(),old=b.dataset.bzMenuConfirm,oldDirect=b.dataset.bzDirectConfirm,oldColor=b.dataset.bzDirectColor,oldOwner=document.body.dataset.bzDirectMenu;
   if(${direct}){b.dataset.bzDirectColor='red';b.dataset.bzDirectConfirm='true';document.body.dataset.bzDirectMenu='court'}else b.dataset.bzMenuConfirm='green';
   const st=getComputedStyle(b,${direct}?'::before':'::after'),r=box();
   const info={content:st.content,width:parseFloat(st.width),height:parseFloat(st.height),cardWidth:r.width,cardHeight:r.height,position:st.position,basis:st.flexBasis,delta:Math.abs(top()-before),labelTop:top(),top:parseFloat(st.top)};
   if(!${leave}){const restore=(el,k,v)=>v===undefined?delete el.dataset[k]:el.dataset[k]=v;restore(b,'bzMenuConfirm',old);restore(b,'bzDirectConfirm',oldDirect);restore(b,'bzDirectColor',oldColor);restore(document.body,'bzDirectMenu',oldOwner)}
   return info;})()`);
  console.log('Confirmation cue '+selector+' '+JSON.stringify(result));
  assert(result&&result.content.includes('again'),'pending instruction visible: '+selector);
  assert(result.height>0&&result.height<=60&&result.height<result.cardHeight,'compact cue: '+selector);
  assert(result.width<=result.cardWidth+1,'cue fits: '+selector);
  assert.equal(result.basis,'auto','never consumes an entire card');
  if(art){assert.equal(result.position,'absolute');assert(result.delta<1,'art card label does not jump: '+selector);assert(result.top+result.height<=result.labelTop+1,'cue does not overlap title: '+selector)}
 }
 await cdp('Page.enable');await cdp('Runtime.enable');await size(1600,900);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#court-games'});
 const hub="document.getElementById('cgArcade')?.getClientRects().length>0";
 await until(hub,'Basketball mode menu');
 await until("performance.getEntriesByType('resource').some(x=>x.name.includes('shootout-hall.webp')&&x.responseEnd>0)",'real scene artwork downloaded');
 await sleep(300);
 await evalPage("window.BallZCourtGames.setReady(true)");
 await confirmationCue('#cgArcade',true,false,true);
 await shot('confirm-court-card',1600,900,.65);
 await evalPage("delete document.getElementById('cgArcade').dataset.bzMenuConfirm");
 await size(390,844);await sleep(100);await confirmationCue('#cgArcade');
 await size(1600,900);await sleep(100);
 await evalPage("document.getElementById('cgArcade').click()");
 await until("document.getElementById('court-games').dataset.state==='play'&&document.getElementById('court-games').dataset.arcadeTeach==='true'&&document.querySelector('#cgPlay .bz-move-card:not([hidden])')",'physical-mode move card and scene');
 await sleep(140);
 const desktop=await evalPage(`(()=>{const b=e=>e.getBoundingClientRect().toJSON(),card=document.querySelector('#cgPlay .bz-move-card');return {canvas:b(document.getElementById('cgCanvas')),card:b(card),art:b(card.querySelector('canvas')),verb:card.querySelector('strong').textContent,score:b(document.getElementById('cgScore')),stage:b(document.getElementById('court-games')),mode:document.getElementById('court-games').dataset.fcInput,grey:getComputedStyle(document.getElementById('cgCanvas')).filter,coach:document.getElementById('cgCoach').dataset.bzCoaching||''}})()`);
 console.log('desktop layout '+JSON.stringify(desktop));assert.equal(desktop.mode,'ball');assert(desktop.canvas.width>=1590&&desktop.canvas.height>=890,'full-bleed canvas');
 assert.equal(desktop.verb,'1 clean spin!');assert.equal(desktop.coach,'','one card, not two');assert.match(desktop.grey,/grayscale/,'court waits in grey before the first shot');
 assert(desktop.art.width>=180,'TV-distance move card art at least 180 CSS pixels');assert(desktop.card.left>desktop.stage.width*.6,'move card leaves the hoop in the center clear');
 assert(desktop.card.right<=desktop.stage.right+1&&desktop.card.bottom<=desktop.stage.bottom+1,'card stays on stage');assert(desktop.score.bottom<desktop.stage.height*.19,'score leaves hoop clear');
 // Real browser: the card's ball must actually be painted (not an empty card).
 await sleep(300);
 const ink=await evalPage(`(()=>{const c=document.querySelector('#cgPlay .bz-mc-art'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,blue=0;for(let i=0;i<d.length;i+=4){if(d[i+3]>40)n++;if(d[i+2]>200&&d[i]<90&&d[i+3]>200)blue++}return {n,blue,w:c.width,h:c.height}})()`);
 console.log('move card ink '+JSON.stringify(ink));assert(ink.n>2000,'the move card paints its ball and shot');assert(ink.blue>100,'the painted ball shows its blue half');
 await shot('desktop',1600,900,.8);
 await size(390,844);await sleep(150);
 const phone=await evalPage(`(()=>{const b=id=>document.getElementById(id).getBoundingClientRect().toJSON();return {canvas:b('cgCanvas'),coach:document.querySelector('#cgPlay .bz-move-card').getBoundingClientRect().toJSON(),score:b('cgScore'),stage:b('court-games')}})()`);
 console.log('phone layout '+JSON.stringify(phone));assert(phone.canvas.width>=389&&phone.canvas.height>=843,'portrait canvas fills stage');assert(!phone.coach.width||phone.coach.bottom<300&&phone.coach.right<=390,'move card remains clear of portrait hoop');
 await shot('phone',390,844);
 await size(1600,900);await sleep(150);
 await evalPage("document.getElementById('cgPause').click()");
 await until("document.querySelectorAll('#cgOverlayActions button').length===3",'three pause actions');
 await confirmationCue('#cgQuit',false,true);
 assert.deepEqual(await evalPage("[...document.querySelectorAll('#cgOverlayActions button strong')].map(x=>x.textContent)"),['Resume','Restart','Home']);
 await sleep(200);await shot('pause',1600,900,.65);
 await evalPage("document.getElementById('cgQuit').click()");
 await until("document.getElementById('cgRestartNow')?.getClientRects().length>0",'safe restart confirmation');
 assert.equal(await evalPage("document.getElementById('cgOverlayTitle').textContent"),'Start over?');
 await evalPage("document.getElementById('cgKeep').click()");
 await until("document.getElementById('cgResume')?.getClientRects().length>0",'restart cancellation');
 await evalPage("document.getElementById('cgQuit').click();document.getElementById('cgRestartNow').click()");
 await until("document.getElementById('court-games').dataset.state==='play'&&document.getElementById('cgPoints').textContent==='0'",'same-mode restart resets the score');
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=shoot#court-games'});
 await until(hub,'demo mode hub');await evalPage("document.getElementById('cgArcade').click()");
 await until("document.getElementById('cgDemoStart')?.getClientRects().length>0",'demo launch');await evalPage("document.getElementById('cgDemoStart').click()");
 await until("document.getElementById('court-games').dataset.state==='play'&&document.getElementById('cgAct').getClientRects().length>0",'demo gameplay');await sleep(250);
 await evalPage("document.getElementById('cgAct').click()");await sleep(400);
 await shot('flight',1600,900,.8);
 await until("Number(document.getElementById('cgPoints').textContent)===2",'demo registers exactly one basket, using original model');
 console.log('Arcade visual preview passed — real desktop and phone browser render, coach containment, and demo scoring.');
 // Round 3 visual stages. Reload into clean routes; do not touch physical input.
 await size(1280,720);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=guide'});
 await until("document.getElementById('bzWelcome')&&document.querySelector('#bzConsole .bz-control-legend[role=button]')?.getClientRects().length>0",'console control guide entry');
 await evalPage("document.querySelector('#bzConsole .bz-control-legend').click()");
 await until("document.querySelectorAll('#bzWelcome[open] .bz-live-motion').length===5",'five real hand illustrations');
 await sleep(300);
 const guideInk=await evalPage(`[...document.querySelectorAll('#bzWelcome .bz-live-motion')].map(c=>{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>40)n++;return n})`);
 console.log('guide card ink '+JSON.stringify(guideInk));assert(guideInk.every(n=>n>2000),'every guide card paints its ball');
 const gallery=await evalPage(`(()=>{const q=s=>[...document.querySelectorAll(s)],box=e=>e.getBoundingClientRect().toJSON();return {cards:q('#bzWelcome .bz-guide-step').map(box),art:q('#bzWelcome .bz-live-motion').map(box),dialog:box(document.getElementById('bzWelcome'))}})()`);
 console.log('Guide gallery '+JSON.stringify(gallery));assert.equal(gallery.cards.length,5);
 assert(gallery.art.every(b=>b.width>=120&&b.height>=80),'large, readable motion demonstrations');
 assert(gallery.cards[3].y>gallery.cards[0].y,'balanced second row');assert(gallery.art.every((b,i)=>b.bottom<=gallery.cards[i].bottom-28),'illustrations leave a separate caption row');
 assert.deepEqual(await evalPage("[...document.querySelectorAll('#bzWelcome .bz-guide-step strong')].map(x=>x.textContent)"),['Tap blue','Tap red','Tap green','Shake','Toss']);
 await shot('control-guide',1280,720,.7);
 await evalPage("document.querySelector('#bzWelcome .bz-guide-close').click();window.BallZConsolePresentation.openConsoleMenu();document.querySelector('#bzPanel [data-console-icon=settings]').click()");
 await until("document.querySelector('#bzPanel[open][data-panel=settings]')",'settings stage');
 const settings=await evalPage("(()=>{const p=document.querySelector('#bzPanel');return {overflow:p.scrollHeight-p.clientHeight,width:p.getBoundingClientRect().width,switches:p.querySelectorAll('button[aria-pressed]').length}})()");
 console.log('Settings layout '+JSON.stringify(settings));assert(settings.width>600&&settings.overflow<5&&settings.switches>=3,'settings fits a TV with consistent toggles');
 await sleep(250);await shot('settings',1280,720,.65);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=visual-golf#golf'});
 await until("document.querySelector('#bzGuidedSetup[data-step=course][open] .bz-guide-art')?.complete",'golf course selection');
 await confirmationCue('#bzGuideChoices .bz-guide-art-choice',true);
 const courses=await evalPage(`(()=>{const d=document.getElementById('bzGuidedSetup'),c=[...d.querySelectorAll('#bzGuideChoices img')];return {count:c.length,art:c.map(x=>[x.naturalWidth,x.getBoundingClientRect().height]),scroll:d.scrollHeight-d.clientHeight}})()`);
 console.log('Golf postcards '+JSON.stringify(courses));assert.equal(courses.count,5);assert(courses.art.every(a=>a[0]>0&&a[1]>70),'each existing world image is visible');
 await shot('golf-postcards',1280,720,.7);
 await evalPage("document.querySelector('#bzGuideChoices button').click()");
 await until("document.querySelector('#bzGuidedSetup[data-step=round] #bzGuideChoices button:nth-child(4)')",'golf round choices');
 await confirmationCue('#bzGuideChoices button');
 await sleep(180);const round=await evalPage("[...document.querySelectorAll('#bzGuideChoices button')].map(x=>x.getBoundingClientRect().toJSON())");
 console.log('Golf round grid '+JSON.stringify(round));await shot('golf-round-choice',1280,720,.65);assert.equal(round.length,4);assert(Math.abs(round[0].y-round[1].y)<5&&Math.abs(round[2].y-round[3].y)<5&&round[2].y>round[1].y,'balanced 2 x 2 round choices');
 await evalPage("document.querySelector('#bzGuideChoices button:nth-child(4)').click()");
 await until("document.querySelectorAll('#bzGuidedSetup[data-step=hole] #bzGuideChoices button').length===18&&document.querySelector('#bzHolePreview strong')?.textContent",'practice hole map');
 const preview=await evalPage("document.getElementById('bzHolePreview').getBoundingClientRect().toJSON()");assert(preview.width>100&&preview.height>20,'selected hole preview is visible');
 await shot('golf-practice',1280,720,.7);
 // Open the actual Putt lesson dialog, not the shared setup wizard.
 await evalPage("document.querySelector('#bzGuidedSetup[open]').close()");
 for(const [w,h] of [[1280,720],[1600,900],[390,844]]){
  await size(w,h);
  const lesson=await evalPage(`(()=>{const d=document.getElementById('bzPuttSpacePrompt');BallZPuttSpacePrompt.show(()=>{}, {physical:false});d.querySelector('.bz-space-cards button').click();const box=s=>d.querySelector(s).getBoundingClientRect().toJSON();const r={head:box('.bz-guide-head'),title:box('#bzPuttSpaceTitle'),art:box('.bz-space-visual'),feedback:box('.bz-space-feedback'),next:box('.bz-space-cards button'),footer:box('footer')};d.close();return r})()`);
  console.log('Putt lesson '+w+' '+JSON.stringify(lesson));
  assert(lesson.head.bottom<=lesson.title.top+2&&lesson.title.bottom<=lesson.art.top+2,'lesson heading and art have separate space');
  assert(lesson.art.bottom<=lesson.feedback.top+2&&lesson.feedback.bottom<=lesson.next.top+2&&lesson.next.bottom<=lesson.footer.top+2,'feedback, Next, footer do not overlap');
 }
 await size(1280,720);

 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=visual-bowl#bowling'});
 await until("window.BallZBowlingEntry&&document.querySelector('#bowlChoices button')",'bowling setup');
 await confirmationCue('#bowlChoices .bowl-theme-choice',true);
 await evalPage("window.BallZBowlingEntry.phase('ready');window.BallZBowlingEntry.openSetup();document.querySelector('#bowlChoices button').click();document.querySelector('#bowlChoices button').click();document.querySelector('#bowlChoices button').click()");
 // Bowling no longer asks "How much room do you have?" (#98): one way to roll.
 await evalPage("window.BallZBowlingEntry.startDemo()");
 await until("document.getElementById('bowlStage').dataset.mode==='aim'&&document.getElementById('bowlCanvas').getClientRects().length",'actual bowling lane');
 await sleep(250);await shot('bowling-lane',1280,720,.65);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=visual-race#racing'});
 await until("window.BallZRacing&&document.querySelector('#raceChoices button')",'racing track stage');
 await confirmationCue('#raceChoices .race-course',true);
 await evalPage("window.BallZRacing.setReady(true);window.BallZRacing.openSetup();document.getElementById('raceMoreOptions').click();document.getElementById('raceGarage').click()");
 await until("document.querySelectorAll('#raceChoices .race-paint-card').length>1",'garage showroom');
 assert(await evalPage("document.querySelector('#raceChoices [data-equipped=true]')?.getClientRects().length>0"),'equipped kart shown');
 const garage=await evalPage("(()=>{const s=document.getElementById('raceGarageShowcase'),c=s.querySelector('canvas');return {shown:!s.hidden,name:document.getElementById('raceShowcaseName').textContent,hero:c.getBoundingClientRect().toJSON(),last:[...document.querySelectorAll('#raceChoices button')].at(-1).getBoundingClientRect().toJSON()}})()");
 console.log('Garage showcase '+JSON.stringify(garage));assert(garage.shown&&garage.name&&garage.hero.height>=140&&garage.last.bottom<=720,'real kart showcase and livery row fit TV');
 await shot('garage',1280,720,.7);
 await size(390,844);await sleep(120);
 const mobileGarage=await evalPage(`(()=>{const list=document.querySelector('.race-lobby-main'),key=document.querySelector('.race-lobby-key'),last=[...document.querySelectorAll('#raceChoices .race-paint-card')].at(-1);last.scrollIntoView({block:'nearest'});const a=list.getBoundingClientRect(),b=last.getBoundingClientRect(),k=key.getBoundingClientRect();return {card:b.toJSON(),list:a.toJSON(),key:k.toJSON(),keyVisible:!!key.getClientRects().length,scroll:list.scrollHeight-list.clientHeight}})()`);
 console.log('Portrait garage '+JSON.stringify(mobileGarage));
 assert(mobileGarage.card.bottom<=mobileGarage.list.bottom+2&&mobileGarage.card.top>=mobileGarage.list.top-2,'last livery can scroll fully into view');
 assert(!mobileGarage.keyVisible||mobileGarage.list.bottom<=mobileGarage.key.top+2,'garage content and legend occupy separate rows');
 await size(1280,720);await sleep(100);

 await evalPage("window.BallZRacing.startDemo()");
 await until("['race','countdown','align'].includes(document.getElementById('raceStage').dataset.state)",'actual racing scene');
 await sleep(300);await shot('racing-scene',1280,720,.65);
 // New move cards in 8 Ballz, Science Lab and Spin the World: with Ball2
 // connected, each shows its move card and paints the ball in real Chrome.
 const cardInk=sel=>evalPage(`(()=>{const c=document.querySelector('${sel} .bz-move-card:not([hidden]) .bz-mc-art');if(!c)return {n:0};const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=4)if(d[i+3]>40)n++;return {n,verb:c.parentNode.querySelector('.bz-mc-verb').textContent}})()`);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=visual-8ballz#eight-ballz'});
 await until("window.BallZEightBallz&&!document.getElementById('eight-ballz').hidden",'8 Ballz stage');
 await evalPage("window.BallZEightBallz.phase(true)");
 await until("document.querySelector('#eight-ballz .bz-move-card:not([hidden])')",'8 Ballz move card');await sleep(300);
 const eightInk=await cardInk('#eight-ballz');console.log('8 Ballz card ink '+JSON.stringify(eightInk));assert(eightInk.n>2000&&eightInk.verb==='Shake','8 Ballz Shake card paints its ball');
 await shot('eight-ballz-card',1280,720,.6);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=visual-science#science'});
 await until("window.BallZScienceLab&&!document.getElementById('science').hidden",'Science Lab');
 await evalPage("window.BallZScienceLab.open('drop')");await sleep(200);
 await evalPage("document.querySelector('#science [data-sci-skip]')?.click();window.BallZScienceLab.adapter.sample([0,9.81,0],[0,0,0],.00125)");
 await until("document.querySelector('#science .bz-move-card:not([hidden])')",'Science Lab move card');await sleep(300);
 const sciInk=await cardInk('#science');console.log('Science Lab card ink '+JSON.stringify(sciInk));assert(sciInk.n>2000&&sciInk.verb==='Drop','Science Lab Drop card paints its ball');
 const sciFit=await evalPage("(()=>{const f=document.querySelector('#science [data-sci-screen]').getBoundingClientRect(),c=document.querySelector('#science .bz-move-card').getBoundingClientRect(),v=document.querySelector('#science .bz-mc-verb').getBoundingClientRect(),l=document.querySelector('#science .bz-mc-line').getBoundingClientRect();return {f:f.toJSON(),c:c.toJSON(),inside:[v,l].every(r=>r.height>0&&r.top>=f.top-1&&r.bottom<=f.bottom+1&&r.left>=f.left-1&&r.right<=f.right+1)}})()");
 console.log('Science Lab card fit '+JSON.stringify(sciFit));assert(sciFit.inside,'Science Lab card words fit inside the stage picture');
 await shot('science-card',1280,720,.6);
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=visual-world#world'});
 await until("window.BallZWorld&&!document.getElementById('world').hidden",'Spin the World');
 await evalPage("window.BallZWorld.phase(true)");
 await until("document.querySelector('#world .bz-move-card:not([hidden])')",'Spin the World move card');await sleep(300);
 const worldInk=await cardInk('#world');console.log('Spin the World card ink '+JSON.stringify(worldInk));assert(worldInk.n>2000&&worldInk.verb==='Spin','Spin the World Spin card paints its ball');
 await shot('world-card',1280,720,.6);
 // Local photo fixture only: verify the actual card renderer without external
 // retail dependencies. This is not a claim about the price of the product.
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1&test=visual-price#price'});
 await until("typeof priceProductCard==='function'&&document.getElementById('priceLobby')",'Price UI available');
 await evalPage(`(()=>{const e=id=>document.getElementById(id);if(document.querySelector('#bzGuidedSetup[open]'))document.getElementById('bzGuideOptions')?.click();document.body.classList.add('price-active','price-physical','price-route');e('priceLobby').hidden=true;e('pricePlay').hidden=false;e('priceRoundBody').hidden=false;e('priceRoundBody').dataset.state='reveal';e('priceRoundBody').dataset.roundType='dial';e('priceRoundBody').dataset.items='1';e('priceRoundBody').dataset.celebration='bullseye';e('priceProducts').className='price-products single';const item={id:'visual-fixture',name:'Fresh pineapple',detail:'Whole fruit',category:'Grocery',cents:500,source:'Visual fixture',observed:'Test only',kind:'Sample',sourceUrl:'#price',imageUrl:'trivia/photos/pineapple.webp',imageCredit:'Local example'};e('priceProducts').replaceChildren(priceProductCard(item,0,{type:'dial',items:[item]},true));e('priceQuestion').textContent='And the price is…';e('priceDialPanel').hidden=true;e('priceResult').hidden=false;e('priceResultLabel').textContent='BULLSEYE!';e('priceAnswer').textContent='$5.00';e('priceResultSummary').textContent='Exact price!';e('priceResultScores').innerHTML='<div class="price-result-line"><span>You</span><strong>+1,000</strong></div>';e('priceNext').textContent='Next round';e('pricePass').hidden=true;})()`);
 await until("document.querySelector('#priceProducts img')?.naturalWidth>0&&document.querySelector('#priceResult').getClientRects().length",'local reveal fixture');
 const price=await evalPage(`(()=>{const b=id=>document.getElementById(id).getBoundingClientRect().toJSON();return {product:b('priceProducts'),answer:b('priceResult'),next:b('priceNext'),photo:document.querySelector('#priceProducts img').getBoundingClientRect().toJSON()}})()`);
 console.log('Price stage '+JSON.stringify(price));assert(price.answer.width>=225&&price.photo.width>90&&price.next.bottom<=720,'price, photo and next action fit on TV');
 assert(await evalPage("document.querySelector('#priceProducts .price-object').dataset.photoState==='ready'"),'real loaded photo immediately visible');
 await sleep(550);await shot('price-reveal-fixture',1280,720,.7);
 await size(1920,1080);await sleep(150);
 const wide=await evalPage("(()=>{const b=id=>document.getElementById(id).getBoundingClientRect().toJSON();return {next:b('priceNext'),result:b('priceResult'),product:b('priceProducts')}})()");
 assert(wide.next.bottom<=1080&&wide.product.bottom<=1080&&wide.result.width>=300,'price stage fit at 1080p');
 await shot('price-reveal-1080',1920,1080,.52);
 await size(1280,720);await evalPage("document.querySelector('#priceProducts .price-object').dataset.photoState='loading'");await until("getComputedStyle(document.querySelector('#priceProducts img')).opacity==='0'",'intentional product loading state');
 await shot('price-loading-preview',1280,720,.65);
 await evalPage("document.querySelector('#priceProducts .price-object').dataset.photoState='ready'");
 // Basket photo gate: actual production card renderer and media status,
 // no network/retailer or physical input dependency.
 await evalPage(`(()=>{const e=id=>document.getElementById(id);e('priceRoundBody').dataset.state='answer';e('priceRoundBody').dataset.roundType='basket';e('priceRoundBody').dataset.items='2';e('priceProducts').className='price-products';const items=['Fresh pineapple','Another fresh pineapple'].map((name,i)=>({id:'basket-fixture-'+i,name,detail:'Whole fruit',category:'Grocery',cents:500,source:'Visual fixture',observed:'Test only',kind:'Sample',sourceUrl:'#price',priceListingUrl:'#price',imageUrl:'trivia/photos/pineapple.webp',imageCredit:'Local example'}));window.__visualBasket=items;e('priceProducts').replaceChildren(...items.map((item,i)=>priceProductCard(item,i,{type:'basket',items},false)));e('priceQuestion').textContent='What do both cost?';e('priceDialPanel').hidden=false;e('priceResult').hidden=true;window.__visualBasketGate=priceNewMediaGate(e('priceProducts'),items);})()`);
 for(const [w,h] of [[1600,900],[1280,720],[390,844]]){
  await size(w,h);await sleep(120);
  await until("priceMediaStatus(window.__visualBasketGate)==='ready'",'both basket photos visible / clock gate ready at '+w+'×'+h);
  const photos=await evalPage("[...document.querySelectorAll('#priceProducts img')].map(e=>e.getBoundingClientRect().toJSON())");
  assert(photos.length===2&&photos.every(r=>r.height>=70&&r.width>=70),'basket photos have meaningful size at '+w+'×'+h);
  console.log('Basket photo geometry '+w+' '+JSON.stringify(photos));
 }
 await size(1280,720);
 await evalPage(`(()=>{const e=id=>document.getElementById(id),items=window.__visualBasket;e('priceRoundBody').dataset.state='reveal';e('priceProducts').replaceChildren(...items.map((item,i)=>priceProductCard(item,i,{type:'basket',items},true)));e('priceDialPanel').hidden=true;e('priceResult').hidden=false;})()`);
 await until("[...document.querySelectorAll('#priceProducts img')].every(i=>i.naturalWidth>0)",'basket reveal photos');
 const reveal=await evalPage("[...document.querySelectorAll('#priceProducts img')].map(e=>e.getBoundingClientRect().height)");
 assert(reveal.length===2&&reveal.every(h=>h>=70),'basket reveal photos remain visible');
 assert(await evalPage("getComputedStyle(document.querySelector('#priceProducts .price-source-link+.price-photo-credit')).display==='block'"),'price source links separated');
 await shot('basket-reveal-fixture',1280,720,.65);
 // Result layout fixture uses the real Trivia markup and direct-color
 // presentation attributes without needing five physical answers.
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#trivia'});
 await until("document.querySelector('#triviaLobby:not([hidden])')?.getClientRects().length",'Trivia lobby');
 for(const [w,h] of [[1600,900],[1280,720],[390,844]]){
  await size(w,h);
  const result=await evalPage(`(()=>{const e=id=>document.getElementById(id);e('triviaLobby').hidden=true;e('triviaPlay').hidden=true;e('triviaFinish').hidden=false;e('triviaWinner').textContent='Nice try!';e('triviaFinalScore1').textContent='0 / 5';document.body.dataset.bzDirectMenu='trivia';const buttons=[...e('triviaFinish').querySelectorAll('button')];buttons.forEach((btn,i)=>{btn.dataset.bzDirectColor=['blue','red','green'][i];btn.dataset.bzActionIcon=['↻','▦','⌂'][i]});return buttons.map(b=>({rect:b.getBoundingClientRect().toJSON(),scroll:b.scrollHeight,client:b.clientHeight}))})()`);
  console.log('Trivia finish '+w+' '+JSON.stringify(result));
  assert(result.every(b=>b.rect.bottom<=h+2&&b.scroll<=b.client+2),'all Trivia result buttons fit at '+w+'×'+h);
 }
 await cdp('Page.navigate',{url:'http://127.0.0.1:8765/?devDemo=1#remote'});
 await until("document.querySelector('#remote:not([hidden])')?.getClientRects().length&&document.querySelector('.bz-only-hud')",'Remote surface');
 for(const [w,h] of [[1600,900],[1280,720],[390,844]]){
  await size(w,h);
  const remote=await evalPage(`(()=>{const hud=document.querySelector('.bz-only-hud'),main=document.querySelector('body>main'),start=document.getElementById('remoteStart');hud.hidden=false;const hint=hud.querySelector('.bz-only-hint');window.BallZMenuKey?.navigation(hint);start.scrollIntoView({block:'nearest'});const box=e=>e.getBoundingClientRect().toJSON();return {hud:box(hud),main:box(main),start:box(start)}})()`);
  console.log('Remote '+w+' '+JSON.stringify(remote));
  assert(remote.main.bottom<=remote.hud.top+2&&remote.start.bottom<=remote.hud.top+2,'Remote action stays above navigation legend');
 }
 console.log('Round 3 visual preview passed: controls, golf postcards and practice, bowling delivery, and garage. Simulated-ready UI only.');

 socket.close();
}
main().catch(e=>{console.error(e);process.exit(1)});
