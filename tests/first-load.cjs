/* Faster first load: Home loads the console, the ball engine and Putt Club only.
   Racing, Bowling, Basketball, Arcade/Full Court and Trivia wait in inert
   <template data-bz-game> blocks and load when highlighted, previewed or opened.
   Default run: static and loader checks (no dependencies).
   `--browser`: measures a real headless Chrome on http://127.0.0.1:8765 (see
   .github/workflows/first-load.yml) and opens every on-demand game. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const html=read('index.html');
assert.equal(html,read('putt-club.html'),'compatibility page mirror');

const lazyGames=['racing','bowling','basketball','court-games','trivia','science','world','eight-ballz','math','music','big-catch','pet','smash-shop','glow-rally'];
const lazyDir=/^(racing|bowling|basketball|court-games|trivia|science|world|eight-ballz|math|music|big-catch|pet|smash-shop|glow-rally)\//;
const templates=[...html.matchAll(/<template data-bz-game="([^"]+)">([\s\S]*?)<\/template>/g)].map(m=>({games:m[1].split(/\s+/),body:m[2]}));
const eager=html.replace(/<template\b[\s\S]*?<\/template>/g,'');
const refs=text=>[
 ...[...text.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(m=>({kind:'js',url:m[1]})),
 ...[...text.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*\bhref="([^"]+)"/g)].map(m=>({kind:'css',url:m[1]}))
];
const file=url=>url.split('?')[0];

// 1. Nothing from an on-demand game is requested by the Home page markup.
const eagerRefs=refs(eager);
assert(eagerRefs.length>40,'core scripts and stylesheets still load directly');
for(const {url} of eagerRefs)assert(!lazyDir.test(file(url)),url+' should load on demand, not on first visit');
for(const core of ['engine.js','release/worldtour-1/app.js','console-shell/console.js','release/worldtour-1/golf-ui.js','console-shell/game-loader.js'])
 assert(eagerRefs.some(r=>file(r.url)===core),core+' stays on the first load');
assert(eager.indexOf('src="console-shell/game-loader.js?')<eager.indexOf('src="console-shell/console.js?')&&eager.indexOf('src="console-shell/game-loader.js?')<eager.indexOf('src="release/worldtour-1/app.js?'),'loader is ready before the shell and router');

// 2. Every on-demand file sits in a template for its game, exists, and nothing is lost.
const lazyRefs=templates.flatMap(t=>refs(t.body).map(r=>({...r,games:t.games})));
for(const t of templates){
 assert.equal(t.body.replace(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>|<link\b[^>]*rel="stylesheet"[^>]*>/g,''),'','templates hold only script and stylesheet tags');
 for(const g of t.games)assert(lazyGames.includes(g),'unknown game group '+g);
}
for(const g of lazyGames){
 const own=lazyRefs.filter(r=>r.games.includes(g));
 assert(own.some(r=>r.kind==='js')&&own.some(r=>r.kind==='css'),g+' has its scripts and stylesheet');
}
for(const r of lazyRefs){assert(fs.existsSync(path.join(dist,file(r.url))),'missing '+r.url);assert(lazyDir.test(file(r.url)),r.url+' is game-owned');}
// Arcade and Full Court reuse Hoop Club's shot physics; it must come with them.
assert(lazyRefs.some(r=>file(r.url)==='basketball/physics.js'&&r.games.includes('court-games')&&r.games.includes('basketball')));
const order=(a,b)=>assert(html.indexOf(a)<html.indexOf(b),a+' before '+b);
order('court-games/full-court-camera.js','court-games/full-court-scene.js');order('court-games/full-court-scene.js','court-games/game.js');
order('racing/physics.js','racing/game.js');order('bowling/physics.js','bowling/game.js');order('trivia/multiplayer.js','trivia/trivia-ui.js');

// 3. The routes and buttons that open a game wait for its files.
const app=read('release/worldtour-1/app.js'),consoleJs=read('console-shell/console.js'),preview=read('console-shell/quick-preview.js');
assert(app.indexOf("if(window.BallZLazyGames?.hold(p,showPage))return;")>0&&app.indexOf('BallZLazyGames?.hold(p,showPage)')<app.indexOf('window.BallZPlatform?.leaveRoute(previousPage,p)'),'showPage holds an unloaded game before leaving the current route');
assert(consoleJs.indexOf('lazy.prepare(entry.id)')>0&&consoleJs.indexOf('lazy.prepare(entry.id)')<consoleJs.indexOf('if(!decision&&entryHasSaved(entry.id))'),'Play reads saved games only after loading them');
assert(consoleJs.includes('window.BallZLazyGames?.warm(entry.id)')&&consoleJs.includes("addEventListener('ballz:game-loaded',syncHeroConnection)"),'highlighting a game warms it and refreshes the hero');
assert(consoleJs.includes("window.BallZLazyGames?.load('trivia')"),'2-Ball panel loads the guest-ball link');
assert(preview.includes('lazy.load(id).then(again,again)'),'previews load the real renderer');

// 4. Loader behaviour with a small fake document.
function fakePage(){
 const inserted=[],events=[],attrs={'data-ballz-route':'home'},timers=new Map();let timerId=0;
 const node=(localName,a)=>({localName,getAttribute:k=>a[k]??null});
 const tpl=(games,nodes)=>({games,getAttribute:k=>k==='data-bz-game'?games:null,content:{children:nodes},parentNode:{insertBefore(el,ref){el.before=ref;inserted.push(el);}}});
 const list=[
  tpl('bowling',[node('script',{src:'bowling/physics.js?v=1'})]),
  tpl('racing',[node('script',{src:'racing/physics.js?v=1'}),node('script',{src:'racing/game.js?v=1'})]),
  tpl('basketball court-games',[node('script',{src:'basketball/physics.js?v=1'})]),
  tpl('basketball',[node('script',{src:'basketball/game.js?v=1'})]),
  tpl('court-games',[node('script',{src:'court-games/game.js?v=1'})]),
  tpl('trivia',[node('link',{rel:'stylesheet',href:'trivia/trivia.css?v=1'}),node('script',{src:'trivia/trivia-ui.js?v=1'})]),
  tpl('racing',[node('link',{rel:'stylesheet',href:'racing/style.css?v=1'})])
 ];
 const label={textContent:'Opening BallZ…'};
 const doc={
  documentElement:{hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k]??null,setAttribute:(k,v)=>{attrs[k]=String(v)},removeAttribute:k=>{delete attrs[k]}},
  querySelectorAll:sel=>{assert.equal(sel,'template[data-bz-game]');return list;},
  getElementById:id=>id==='bzRouteName'?label:null,
  createElement:tag=>{const h={};return {tag,handlers:h,addEventListener:(t,f)=>{h[t]=f},remove(){this.removed=true}};},
  dispatchEvent:e=>events.push(e)
 };
 const win={setTimeout:(f,ms)=>{timers.set(++timerId,{f,ms});return timerId},clearTimeout:id=>timers.delete(id),requestIdleCallback:f=>f(),CustomEvent:class{constructor(type,o){this.type=type;this.detail=o.detail}},console:{warn(){}}};
 const runTimers=()=>{for(const [id,t] of [...timers]){timers.delete(id);t.f();}};
 return {doc,win,inserted,events,attrs,label,runTimers,finish:(match,kind='load')=>{for(const el of inserted.filter(e=>(e.src||e.href||'').startsWith(match)&&!e.done)){el.done=true;el.handlers[kind]();}}};
}
const {mount,groupFor}=require('../dist/console-shell/game-loader.js');
assert.equal(groupFor('trivia-duel'),'trivia');
const tick=()=>new Promise(r=>setImmediate(r));
(async()=>{
 {// Loading keeps order, cascade position, and runs each shared file once.
  const page=fakePage(),lazy=mount(page.win,page.doc);
  assert(lazy.needs('racing')&&lazy.needs('trivia-duel')&&!lazy.needs('golf')&&!lazy.needs('home'));
  const racing=lazy.load('racing');
  assert.deepEqual(page.inserted.map(e=>e.src||e.href),['racing/physics.js?v=1','racing/game.js?v=1','racing/style.css?v=1']);
  assert(page.inserted.slice(0,2).every(e=>e.async===false),'game scripts run in their original order');
  assert.equal(page.inserted[2].rel,'stylesheet');assert.equal(page.inserted[2].before.games,'racing','stylesheet inserted at its original cascade position');
  assert.equal(lazy.load('racing'),racing,'one load per game');
  page.finish('racing');assert.equal(await racing,true);
  assert(!lazy.needs('racing')&&lazy.isLoaded('racing'));assert.equal(page.events.at(-1).detail.game,'racing');
  const court=lazy.load('court-games');page.finish('basketball/physics');page.finish('court-games');await court;
  const hoop=lazy.load('basketball');
  assert.equal(page.inserted.filter(e=>e.src==='basketball/physics.js?v=1').length,1,'shared physics is not run twice');
  page.finish('basketball/game');await hoop;
  lazy.warm('trivia');assert.equal(page.inserted.at(-1).fetchPriority,'low','highlight warm-up is low priority');
  assert.equal(await lazy.load('golf'),false,'eager games need nothing');
 }
 {// showPage waits, opens once ready, and a newer request replaces an older one.
  const page=fakePage(),lazy=mount(page.win,page.doc),opened=[];const open=r=>opened.push(r);
  assert.equal(lazy.hold('golf',open),false);
  assert.equal(lazy.hold('racing',open),true);assert.equal(lazy.pending,'racing');
  page.runTimers();assert.equal(page.attrs['data-ballz-boot'],'true');assert.equal(page.attrs['data-ballz-route'],'racing');assert.equal(page.label.textContent,'Opening Racing…');
  page.finish('racing');await tick();await tick();
  assert.deepEqual(opened,['racing']);assert(!('data-ballz-boot' in page.attrs),'loading screen cleared');assert.equal(page.attrs['data-ballz-route'],'home');
  assert.equal(lazy.hold('racing',open),false,'loaded games open at once');
  assert.equal(lazy.hold('bowling',open),true);assert.equal(lazy.hold('home',open),false,'Back cancels a waiting game');
  page.finish('bowling');await tick();await tick();assert.deepEqual(opened,['racing'],'cancelled game does not open later');
 }
 {// A deep link that fails falls back to Home; buttons can retry later.
  const page=fakePage();page.attrs['data-ballz-boot']='true';page.attrs['data-ballz-route']='trivia';
  const lazy=mount(page.win,page.doc),opened=[];
  assert.equal(lazy.hold('trivia-duel',r=>opened.push(r)),true);page.runTimers();
  assert.equal(page.label.textContent,'Opening BallZ…','startup screen already shows the route');
  page.finish('trivia/trivia.css');page.finish('trivia/trivia-ui','error');await tick();await tick();
  assert.deepEqual(opened,['home']);assert(lazy.needs('trivia'));
  const retry=lazy.prepare('trivia');assert.equal(page.inserted.filter(e=>e.src==='trivia/trivia-ui.js?v=1').length,2,'failed file is requested again');
  page.finish('trivia/trivia-ui');assert.equal(await retry,true);
 }
 {// A fast load never flashes the loading screen.
  const page=fakePage(),lazy=mount(page.win,page.doc);const p=lazy.prepare('racing');page.finish('racing');await p;page.runTimers();
  assert(!('data-ballz-boot' in page.attrs));
 }

 // 5. First-load size budget for the Home page markup (raw bytes, before compression).
 let raw=Buffer.byteLength(html),br=zlib.brotliCompressSync(html).length,count=1;
 for(const {url} of eagerRefs){const b=fs.readFileSync(path.join(dist,file(url)));raw+=b.length;br+=zlib.brotliCompressSync(b).length;count++;}
 let lazyRaw=0;for(const f of new Set(lazyRefs.map(r=>file(r.url))))lazyRaw+=fs.statSync(path.join(dist,f)).size;
 assert(count<=125,'first-load script and stylesheet requests: '+count);
 assert(raw<=2.75e6,'first-load script and stylesheet bytes: '+raw);
 console.log('First load: '+count+' HTML/script/stylesheet requests, '+(raw/1e6).toFixed(2)+' MB raw ('+(br/1e3).toFixed(0)+' KB compressed); '+(lazyRaw/1e3).toFixed(0)+' KB of game code now waits until a game is chosen.');

 if(process.argv.includes('--browser')){await browser();process.exit(0);}
})().catch(e=>{console.error(e);process.exit(1);});

async function browser(){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const base=process.env.BALLZ_URL||'http://127.0.0.1:8765/';
 let pages;for(let i=0;i<100;i++){try{pages=await(await fetch('http://127.0.0.1:9222/json/list')).json();if(pages.length)break}catch{}await sleep(100)}
 assert(pages?.length,'headless Chrome must start');
 const socket=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((res,rej)=>{socket.onopen=res;socket.onerror=rej});
 let seq=0;const pending=new Map(),listeners=[];
 socket.onmessage=e=>{const r=JSON.parse(e.data);if(!r.id){for(const l of listeners)l(r);return;}const cb=pending.get(r.id);if(cb){pending.delete(r.id);r.error?cb.reject(Error(JSON.stringify(r.error))):cb.resolve(r.result)}};
 const cdp=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
 async function evalPage(expression){const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
 async function until(expression,description){for(let i=0;i<200;i++){if(await evalPage(expression))return;await sleep(100)}throw Error('Timed out: '+description)}
 const requests=new Map(),errors=[];
 listeners.push(m=>{
  if(m.method==='Network.requestWillBeSent')requests.set(m.params.requestId,{url:m.params.request.url,bytes:0});
  if(m.method==='Network.loadingFinished'&&requests.has(m.params.requestId))requests.get(m.params.requestId).bytes=m.params.encodedDataLength;
  if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);
 });
 await cdp('Network.enable');await cdp('Runtime.enable');await cdp('Page.enable');
 await cdp('Network.setCacheDisabled',{cacheDisabled:true});
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 async function visit(url,settle=3500){requests.clear();errors.length=0;await cdp('Page.navigate',{url});await until("document.readyState==='complete'",'page load '+url);await sleep(settle);}
 const local=u=>u.startsWith(base);
 const summary=label=>{const list=[...requests.values()].filter(r=>local(r.url));const bytes=list.reduce((s,r)=>s+r.bytes,0);console.log('FIRST_LOAD '+label+' requests='+list.length+' bytes='+bytes+' ('+(bytes/1e6).toFixed(2)+' MB)');return list;};
 const measureOnly=process.argv.find(a=>a.startsWith('--measure='));
 if(measureOnly){await visit(base+'?firstload=1');summary(measureOnly.slice(10));socket.close();return;}

 await visit(base);
 const home=summary('home');
 const gameRequests=home.filter(r=>lazyDir.test(new URL(r.url).pathname.slice(1)));
 assert.deepEqual(gameRequests.map(r=>r.url),[],'Home requested no on-demand game files');
 assert.deepEqual(errors,[],'Home ran without script errors');
 assert(await evalPage("!!window.BallZLazyGames&&typeof showPage==='function'"));

 // Every game still opens, from a deep link and from the Home shelf.
 const checks={racing:"!!window.BallZRacing&&document.querySelector('#racing').children.length>0",bowling:"!!window.BallZBowlingEntry",basketball:"!!window.BallZBasketball&&document.querySelector('#basketball').children.length>0",'court-games':"!!window.BallZCourtGames&&document.querySelector('#court-games').children.length>0",trivia:"!!window.BallZTrivia&&!!window.BallZMultiplayer",science:"!!window.BallZScienceLab&&document.querySelector('#science').children.length>0",world:"!!window.BallZWorld&&!!window.maplibregl",'eight-ballz':"!!window.BallZEightBallz&&!!document.querySelector('#eight-ballz .eb-canvas')",pet:"!!window.BallZPet&&!!document.querySelector('#pet .bp-canvas')",'big-catch':"!!window.BallZBigCatch&&!!document.querySelector('#big-catch .bc-canvas')",'smash-shop':"!!window.BallZSmashShop&&!!document.querySelector('#smash-shop .ss-canvas')",music:"!!window.BallZMusicLab&&document.querySelector('#music').children.length>0",'glow-rally':"!!window.BallZGlowRally&&!!document.querySelector('#glow-rally .grly-court')"};
 for(const [route,ready] of Object.entries(checks)){
  await visit(base+'?devDemo=1#'+route,1500);
  await until("document.documentElement.dataset.ballzRoute==="+JSON.stringify(route)+"&&!document.documentElement.hasAttribute('data-ballz-boot')&&!document.getElementById("+JSON.stringify(route)+").hidden&&("+ready+")",route+' deep link opens');
  assert.deepEqual(errors,[],route+' opened without script errors');
  console.log('Deep link #'+route+' opened');
 }
 // 8 Ballz draws, shakes with the on-screen button and shows an answer in a real browser.
 await visit(base+'?devDemo=1#eight-ballz',1500);
 await until("!!window.BallZEightBallz&&!document.getElementById('eight-ballz').hidden",'8 Ballz opens');
 await evalPage("(()=>{const b=document.querySelector('#eight-ballz .eb-shake');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));setTimeout(()=>b.dispatchEvent(new PointerEvent('pointerup',{bubbles:true})),300);return true})()");
 await until("!!window.BallZEightBallz._debug.answer&&!document.querySelector('#eight-ballz .eb-caption').hidden",'8 Ballz answers a shake');
 assert(await evalPage("(()=>{const c=document.querySelector('#eight-ballz .eb-canvas'),x=c.getContext('2d').getImageData(c.width/2,c.height*.44,1,1).data;return c.width>0&&x[3]>0})()"),'8 Ballz drew the ball');
 assert.deepEqual(errors,[],'8 Ballz ran without script errors');
 console.log('8 Ballz answered a shake: '+await evalPage("window.BallZEightBallz._debug.answer.text"));
 // Music Lab: pick a song, pick Easy, play it with the keyboard, and see notes on the highway.
 await visit(base+'?devDemo=1#music',1500);
 await until("!!window.BallZMusicLab&&!document.getElementById('music').hidden&&window.BallZMusicLab._debug.screen==='pick'",'Music Lab opens on the jukebox');
 // Real key presses, so the browser lets the song's sound start.
 const press=async key=>{const code=key===' '?'Space':key;await cdp('Input.dispatchKeyEvent',{type:'keyDown',key,code,text:key===' '?' ':undefined,windowsVirtualKeyCode:key===' '?32:13});await cdp('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:key===' '?32:13});};
 await sleep(700);await press('Enter');
 await until("window.BallZMusicLab._debug.screen==='level'",'a song is chosen');
 await sleep(700);await press('Enter');
 await until("window.BallZMusicLab._debug.screen==='play'&&!!window.BallZMusicLab._debug.game?.player",'the song starts');
 await sleep(4500);
 for(let i=0;i<6;i++){await press(' ');await sleep(350);}
 assert(await evalPage("(()=>{const c=document.querySelector('#music .rr-canvas'),x=c.getContext('2d').getImageData(c.width/2,c.height*.6,1,1).data;return c.width>0&&x[3]>0})()"),'Music Lab drew the note highway');
 assert(await evalPage("window.BallZMusicLab._debug.songTime()>0"),'the song clock runs');
 assert.deepEqual(errors,[],'Music Lab ran without script errors');
 console.log('Music Lab played '+await evalPage("window.BallZMusicLab._debug.game.song.title")+', '+await evalPage("JSON.stringify(window.BallZMusicLab._debug.game.judge.counts)"));
 // Big Catch: cast, hook and reel a fish with the on-screen button in a real browser.
 await visit(base+'?devDemo=1#big-catch',1500);
 await until("!!window.BallZBigCatch&&!document.getElementById('big-catch').hidden",'Big Catch opens');
 const pressCatch=(type)=>evalPage("(()=>{document.querySelector('#big-catch .bc-action').dispatchEvent(new PointerEvent('"+type+"',{bubbles:true,pointerId:1}));return true})()");
 await pressCatch('pointerdown');await pressCatch('pointerup');
 await until("window.BallZBigCatch._debug.phase==='waiting'",'Big Catch casts');
 assert(await evalPage("window.BallZBigCatch._debug.prepareBiteForTest()"),'test setup places a fish at the cast bobber and triggers a bite');
 await until("window.BallZBigCatch._debug.phase==='bite'",'a fish bites');
 // Synthetic pointer events are not trusted browser input; use the exposed debug hook for this one phase.
 await evalPage("window.BallZBigCatch._debug.hookFish()");
 await until("window.BallZBigCatch._debug.phase==='fight'",'the fish is hooked');
 await pressCatch('pointerdown');
 await until("window.BallZBigCatch._debug.phase==='caught'",'holding the button reels the fish in');
 await pressCatch('pointerup');
 await until("window.BallZBigCatch._debug.catches.length===1",'the fish lands in the cooler');
 assert(await evalPage("(()=>{const c=document.querySelector('#big-catch .bc-canvas'),x=c.getContext('2d').getImageData(c.width/2,c.height*.2,1,1).data;return c.width>0&&x[3]>0})()"),'Big Catch drew the scene');
 assert.deepEqual(errors,[],'Big Catch ran without script errors');
 console.log('Big Catch landed a '+await evalPage("window.BallZBigCatch._debug.catches[0].fish.name"));
 // Responsive visual QA: exercise the actual fish-book and fight HUD at phone sizes.
 for(const [label,width,height] of [['phone portrait',390,844],['phone landscape',844,390]]){
  await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:2,mobile:true});
  await visit(base+'?devDemo=1&layout='+label.replace('phone ','')+'#big-catch',900);
  await until("!!window.BallZBigCatch&&!document.getElementById('big-catch').hidden",'Big Catch opens at '+label);
  const stage=await evalPage("(()=>{const r=document.querySelector('#big-catch .bc-stage').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()");
  assert(stage.w>0&&stage.h>0&&stage.x>=-1&&stage.x+stage.w<=width+1,label+' stage fits the viewport: '+JSON.stringify(stage));
  await evalPage("window.BallZBigCatch._debug.openOverlay('book')");
  await until("!document.querySelector('#big-catch .bc-book').hidden",'fish book opens at '+label);
  const book=await evalPage("(()=>{const r=document.querySelector('#big-catch .bc-book-card').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()");
  assert(book.w>0&&book.h>0&&book.x>=-1&&book.y>=-1&&book.x+book.w<=width+1&&book.y+book.h<=height+1,label+' fish book stays fully on-screen: '+JSON.stringify(book));
  await evalPage("window.BallZBigCatch._debug.closeOverlays()");
  // Big Catch opens on its title screen; picking a spot leaves it and shows the cast control.
  await evalPage("(()=>{document.querySelector('#big-catch .bc-title .bc-spot.bc-on, #big-catch .bc-title .bc-spot')?.click();return true})()");
  await until("!document.querySelector('#big-catch .bc-stage').dataset.title",label+' title closes after picking a spot');
  const actionBox=await evalPage("(()=>{const e=document.querySelector('#big-catch .bc-action'),r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,y:r.y,w:r.width,h:r.height,display:s.display,visibility:s.visibility}})()");
  assert(actionBox.w>0&&actionBox.h>0&&actionBox.x>=-1&&actionBox.y>=-1&&actionBox.x+actionBox.w<=width+1&&actionBox.y+actionBox.h<=height+1&&actionBox.display!=='none'&&actionBox.visibility!=='hidden',label+' cast control is visible and on-screen: '+JSON.stringify(actionBox));
  await evalPage("window.BallZBigCatch._debug.cast(.72)");
  await until("window.BallZBigCatch._debug.phase==='waiting'",label+' cast');
  assert(await evalPage("window.BallZBigCatch._debug.prepareBiteForTest()"),label+' deterministic bite');
  await evalPage("window.BallZBigCatch._debug.hookFish()");
  await until("window.BallZBigCatch._debug.phase==='fight'",label+' fight HUD appears');
  const fightBox=await evalPage("(()=>{const r=document.querySelector('#big-catch .bc-fight').getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()");
  assert(fightBox.w>0&&fightBox.h>0&&fightBox.x>=-1&&fightBox.y>=-1&&fightBox.x+fightBox.w<=width+1&&fightBox.y+fightBox.h<=height+1,label+' fight meter stays fully on-screen: '+JSON.stringify(fightBox));
  assert.deepEqual(errors,[],label+' rendered without browser exceptions');
  console.log('Big Catch responsive QA passed: '+label+' '+width+'x'+height);
 }
 await cdp('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false});
 // Smash Shop: clock in, two players, one job, and a full turn with real smashes.
 await visit(base+'?devDemo=1#smash-shop',1500);
 await until("!!window.BallZSmashShop&&!document.getElementById('smash-shop').hidden",'Smash Shop opens');
 await evalPage("(()=>{const d=window.BallZSmashShop._debug;d.clockIn();d.setCount(2);d.playersOk();d.chooseJob('plates');return true})()");
 await until("window.BallZSmashShop._debug.screen==='intro'",'Smash Shop shows the job');
 await evalPage("window.BallZSmashShop._debug.next()");
 await until("window.BallZSmashShop._debug.screen==='ready'",'first smasher is up');
 await evalPage("window.BallZSmashShop._debug.startCount()");
 await until("window.BallZSmashShop._debug.screen==='play'",'countdown starts the turn');
 for(let i=0;i<40;i++){await evalPage("window.BallZSmashShop._debug.onSmash(.8)");await sleep(120);}
 assert(await evalPage("window.BallZSmashShop._debug.sim.swings>0"),'smashes reach the station');
 assert(await evalPage("(()=>{const c=document.querySelector('#smash-shop .ss-canvas'),x=c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data;return c.width>0&&x[3]>0})()"),'Smash Shop drew the station');
 await evalPage("(()=>{const s=window.BallZSmashShop._debug.sim;s.t=99;s.done=true;return true})()");
 await until("window.BallZSmashShop._debug.screen==='result'",'turn ends with a result card');
 assert.deepEqual(errors,[],'Smash Shop ran without script errors');
 console.log('Smash Shop played a turn: '+await evalPage("window.BallZSmashShop._debug.results[0].score")+' points');
 await visit(base+'?devDemo=1',1500);
 await evalPage("document.querySelector('#bzShelf [data-game=racing]').click()");
 await until("window.BallZLazyGames.isLoaded('racing')",'highlighting Racing warms it');
 await evalPage("document.querySelector('#bzShelf [data-game=racing]').click()");
 await until("document.documentElement.dataset.ballzRoute==='racing'&&!document.getElementById('racing').hidden",'Racing opens from the shelf');
 await evalPage("showPage('home')");await until("!document.getElementById('home').hidden",'back to Home');
 await evalPage("showPage('basketball')");await until("!document.getElementById('basketball').hidden&&!!window.BallZBasketball",'Basketball opens');
 await evalPage("showPage('court-games')");await until("!document.getElementById('court-games').hidden&&!!window.BallZCourtGames",'Arcade/Full Court opens from Basketball');
 assert.deepEqual(errors,[],'shelf and in-game routes ran without script errors');
 console.log('Shelf launch, Basketball and court routes opened');
 socket.close();
}
