/* BallZ Racing for two balls: split screen, top and bottom. Both players get
   the same steering-only wheel driving as solo Racing: steady speed, no bumps.
   Ball 1 arrives through the platform route; ball 2 through BallZSecondBall. Neither is written to: each ball gets its
   own read-only Racing controls; ball 2's pose comes from the shared
   BallZSecondBall feed. Keyboard: player 1 uses the
   arrow keys, player 2 uses W A S D. */
(function(root){
 'use strict';
 const doc=root.document;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // ---------- Ranking shared by both screens ----------
 function standings(players,rivals,length){
  const all=[...players.map((p,i)=>({kind:'player',i,progress:p.progress,finished:p.done?p.time:null})),...rivals.map((r,i)=>({kind:'rival',i,progress:r.progress,finished:r.finished}))];
  all.sort((a,b)=>{
   if(a.finished!==null&&b.finished!==null)return a.finished-b.finished;
   if(a.finished!==null)return -1;if(b.finished!==null)return 1;
   return b.progress-a.progress;
  });
  return all;
 }
 const api={standings};
 if(typeof module==='object'&&module.exports){module.exports=api;return}
 if(!doc)return;
 const P=root.BallZRacingPhysics,S=root.BallZRaceScene,C=root.BallZRacingControls;
 if(!P||!S||!C)return;
 const COURSES=['coast','alpine','metro'];
 const PAINT=['#e6eced','#ffd23f'],LABEL=['Player 1','Player 2'];
 const WHEEL='<svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="84" fill="none" stroke="#141c25" stroke-width="26"></circle><circle r="84" fill="none" stroke="#3d4b5b" stroke-width="12"></circle><rect x="-80" y="-10" width="160" height="20" rx="10" fill="#26313d"></rect><rect x="-10" y="0" width="20" height="80" rx="10" fill="#26313d"></rect><circle r="30" fill="#0f171f" stroke="#55677a" stroke-width="5"></circle><rect x="-8" y="-104" width="16" height="26" rx="4" fill="#ffd650"></rect></svg>';
 let page=null,halves=[],overlay=null,active=false,state='lobby',course=0,races=[null,null],scenes=[null,null],ctl=[null,null];
 let primaryReady=false,steer=[0,0],throttle=[0,0],ready=[false,false],aligned=[false,false],keys=new Set(),raf=0,last=0,countdown=0,results=null,unsub=null,lastPaint=0,reason='';
 const $=id=>doc.getElementById(id);
 const text=(el,t)=>{if(el&&el.textContent!==t)el.textContent=t};
 function build(){
  page=$('racing-duo');if(!page||page.dataset.built)return !!page;
  page.dataset.built='true';page.classList.add('race-duo');
  page.innerHTML='<div class="race-duo-split"></div><div class="race-duo-overlay" role="dialog" aria-live="polite"><h2></h2><p></p><div class="race-duo-tracks"></div><div class="race-duo-seats"></div><div class="race-duo-actions"></div></div>';
  const split=page.querySelector('.race-duo-split');
  for(let i=0;i<2;i++){
   const half=doc.createElement('div');half.className='race-duo-half';half.dataset.player=String(i+1);
   half.innerHTML='<canvas></canvas><div class="race-duo-hud"><span class="race-duo-tag">P'+(i+1)+'</span><strong class="race-duo-place">1<sup>st</sup></strong><span class="race-duo-stars">★ 0</span></div><div class="race-duo-coach"><b></b><i></i></div><div class="race-duo-wheel">'+WHEEL+'</div><div class="race-duo-toast" hidden></div>';
   split.append(half);
   halves.push({el:half,canvas:half.querySelector('canvas'),place:half.querySelector('.race-duo-place'),stars:half.querySelector('.race-duo-stars'),coach:half.querySelector('.race-duo-coach'),wheel:half.querySelector('.race-duo-wheel svg'),toast:half.querySelector('.race-duo-toast'),toastUntil:0});
  }
  overlay=page.querySelector('.race-duo-overlay');
  return true;
 }
 function multi(){return root.BallZMultiplayer?.snapshot?.()||null}
 function refreshReady(){
  const s=multi(),demo=root.BallZDevDemo!==false&&!s?.primary?.ready;
  const next=[!!(s?s.primary?.ready:primaryReady),!!s?.secondary?.ready];
  for(let i=0;i<2;i++){if(next[i]!==ready[i]){ready[i]=next[i];ctl[i]?.setReady(ready[i]);if(!ready[i])aligned[i]=false}}
  if(active&&(state==='race'||state==='countdown')&&!demo&&(!ready[0]||!ready[1])&&!keyboardOnly())pause(!ready[0]?'Ball 1 needs to reconnect.':'Ball 2 needs to reconnect.');
  if(active&&state==='lobby')paintLobby();
 }
 // Keyboard play stays possible with no balls (dev demo) or alongside one.
 function keyboardOnly(){return !ready[0]&&!ready[1]}
 function makeControls(i){
  return C.create({
   onSteer:v=>{steer[i]=clamp(v||0,-1,1)},
   onThrottle:v=>{throttle[i]=clamp(v||0,-1,1)},
   onReady:()=>{aligned[i]=true;if(state==='lobby'||state==='align')paintLobby()},
   onStatus:()=>{if(state==='align')paintLobby()},
   onAction:a=>action(a,i),
   onFault:()=>{aligned[i]=false;if(state==='race'||state==='countdown')pause(LABEL[i]+': hold your ball still to carry on.')}
  });
 }
 function mode(m){for(let i=0;i<2;i++){ctl[i]?.setReady(ready[i]);ctl[i]?.activate(m);}}
 // ---------- Screens ----------
 function button(parent,label,fn,primary){const b=doc.createElement('button');b.type='button';b.textContent=label;if(primary){b.dataset.primary='true';b.dataset.focus='true';}b.addEventListener('click',fn);parent.append(b);return b}
 function showOverlay(kind){overlay.hidden=false;overlay.dataset.kind=kind;page.dataset.state=state}
 function paintLobby(){
  if(!overlay)return;state=state==='align'?'align':'lobby';showOverlay(state);
  const tracks=overlay.querySelector('.race-duo-tracks'),seats=overlay.querySelector('.race-duo-seats'),actions=overlay.querySelector('.race-duo-actions');
  text(overlay.querySelector('h2'),state==='align'?'Hold your balls like wheels':'2-Ball Racing');
  text(overlay.querySelector('p'),state==='align'?'Both players: blue left, red right, green up. Hold still. Tap blue twice to go back.':'Tap red or blue to pick a track. Tap green to race. Toss to go Home.');
  tracks.hidden=state==='align';tracks.replaceChildren();
  COURSES.forEach((id,k)=>{const b=button(tracks,P.TRACKS[id].name,()=>{course=k;startAlign()});b.dataset.course=id;b.className='race-duo-track';if(k===course)b.dataset.selected='true';});
  seats.replaceChildren();
  for(let i=0;i<2;i++){const s=doc.createElement('div');s.className='race-duo-seat';s.dataset.player=String(i+1);s.dataset.ready=String(state==='align'?aligned[i]||keyboardOnly():ready[i]);
   s.textContent=LABEL[i]+(state==='align'?(aligned[i]?' · Ready!':keyboardOnly()?' · Keyboard':' · Hold still'):(ready[i]?' · Ball connected':' · Keyboard'));seats.append(s)}
  actions.replaceChildren();
  if(state==='lobby'){button(actions,'Race',startAlign,true);button(actions,'Back',goHome)}
  else button(actions,'Back',()=>{state='lobby';mode('nav');paintLobby()});
 }
 function startAlign(){
  state='align';aligned=[false,false];mode('steer');for(const c of ctl)c?.recenter?.();paintLobby();warm();
  if(keyboardOnly())beginCountdown();
 }
 function bothAligned(){return keyboardOnly()||(aligned[0]||!ready[0])&&(aligned[1]||!ready[1])}
 function newRaces(){
  const id=COURSES[course];
  races=[0,1].map(i=>new P.Race({course:id,mode:'easy',players:2,physical:true,kart:true,steerOnly:true}));
  // One shared field: player 1's race runs two rivals for both screens.
  races[0].rivals=races[0].rivals.slice(0,2);races[1].rivals=[];
  results=null;
  for(let i=0;i<2;i++){races[i].lane=i?.45:-.45;halves[i].el.dataset.course=id}
 }
 // Load and draw the whole track on both screens before the lights, so the
 // race doesn't stutter in its first seconds. It starts during the grip step.
 let warmKey='',warmJob=null,warmDone=false,loadToken=0;
 function warmFrames(i,id){
  const frames=[];
  try{
   const r=new P.Race({course:id,mode:'easy',players:2,physical:true,kart:true}),len=r.track.length||1000;
   for(const at of [.14,.3,.46,.62,.78,.92,0]){
    r.progress=at*len;r.lane=i?.45:-.45;r.rivals?.forEach((o,k)=>{o.progress=r.progress+10+k*8;o.lane=[-.45,.45,0][k%3]});
    const f=r.frame('countdown');f.paint=PAINT[i];f.renderTime=at*60;frames.push(f);
   }
  }catch{}
  return frames;
 }
 function warm(){
  const id=COURSES[course];
  for(let i=0;i<2;i++){if(!scenes[i])scenes[i]=S.create(halves[i].canvas)}
  if(warmKey===id&&warmJob)return warmJob;
  warmKey=id;warmDone=false;
  const limit=new Promise(done=>setTimeout(()=>done(false),5000));
  const job=Promise.race([Promise.resolve().then(()=>Promise.all(scenes.map((sc,i)=>typeof sc?.warm==='function'?sc.warm(id,warmFrames(i,id)):true))),limit]).catch(()=>false).then(ok=>{if(warmKey===id)warmDone=true;return ok});
  warmJob=job;return job;
 }
 function beginCountdown(){
  for(let i=0;i<2;i++){if(!scenes[i])scenes[i]=S.create(halves[i].canvas)}
  if(!(warmDone&&warmKey===COURSES[course])&&scenes.every(sc=>typeof sc?.warm==='function')){
   const token=++loadToken;state='loading';races=[];page.dataset.state=state;
   const slow=setTimeout(()=>{if(token===loadToken&&active&&state==='loading'){showBigText('Loading track');text(overlay.querySelector('p'),P.TRACKS[COURSES[course]].name)}},180);
   warm().then(()=>{clearTimeout(slow);if(token===loadToken&&active&&state==='loading')beginCountdown()});
   return;
  }
  newRaces();state='countdown';countdown=3.2;overlay.hidden=true;page.dataset.state=state;
  showBigText('3');
 }
 function showBigText(t){overlay.hidden=false;overlay.dataset.kind='count';text(overlay.querySelector('h2'),t);text(overlay.querySelector('p'),'');overlay.querySelector('.race-duo-tracks').hidden=true;overlay.querySelector('.race-duo-seats').replaceChildren();overlay.querySelector('.race-duo-actions').replaceChildren()}
 function startRace(){state='race';overlay.hidden=true;page.dataset.state=state;root.BallZVoice?.speak?.('Game on',{channel:'racing',priority:3,replace:true,volume:.66,maxAge:1500})}
 function pause(why){
  if(state!=='race'&&state!=='countdown')return;
  reason=why||'Paused';state='paused';page.dataset.state=state;mode('nav');
  if(openPauseMenu())return;
  showOverlay('paused');
  text(overlay.querySelector('h2'),'Paused');text(overlay.querySelector('p'),reason);overlay.querySelector('.race-duo-tracks').hidden=true;overlay.querySelector('.race-duo-seats').replaceChildren();
  const actions=overlay.querySelector('.race-duo-actions');actions.replaceChildren();
  button(actions,'Keep racing',resume,true);button(actions,'Quit race',()=>{state='lobby';mode('nav');paintLobby()});
  text(overlay.querySelector('p'),reason+' · Tap red or blue to move, green to choose');
 }
 // The site's pause menu, the same one Putt Club and Racing use.
 let pauseMenu=null;
 function openPauseMenu(){
  pauseMenu??=root.BallZPauseMenu?.create({owner:'racing-duo',game:'2-Ball Racing',host:page,ready:()=>ready[0]||ready[1],onBack:()=>resume()});
  if(!pauseMenu)return false;
  overlay.hidden=true;
  pauseMenu.show({title:'Paused',reason:reason==='Paused'?'':reason,actions:[
   {id:'resume',label:'Keep racing',sub:'Line up and go again',primary:true,countdown:false,run:resume},
   {id:'quit',label:'Quit race',sub:'Pick another track',run:()=>{pauseMenu.hide();state='lobby';mode('nav');paintLobby();}},
   {id:'home',label:'Home',sub:'Leave 2-Ball Racing',run:()=>{pauseMenu.hide();goHome();}}
  ]});
  return true;
 }
 function resume(){
  if(state!=='paused')return;
  if(!keyboardOnly()&&(!ready[0]||!ready[1]))return;
  pauseMenu?.hide();
  state='align';aligned=[false,false];mode('steer');for(const c of ctl)c?.recenter?.();paintLobby();
  const actions=overlay.querySelector('.race-duo-actions');actions.replaceChildren();button(actions,'Back',()=>{state='paused';if(!openPauseMenu())pause(reason)});
  overlay.querySelector('.race-duo-tracks').hidden=true;resumeAfterAlign=true;
  if(keyboardOnly()){resumeAfterAlign=false;state='race';overlay.hidden=true;page.dataset.state='race'}
 }
 let resumeAfterAlign=false;
 function finish(){
  state='results';page.dataset.state=state;mode('nav');
  const order=standings(races,races[0].rivals,races[0].track.length);
  results=[0,1].map(i=>1+order.findIndex(x=>x.kind==='player'&&x.i===i));
  showOverlay('results');
  const winner=results[0]<results[1]?0:1;
  text(overlay.querySelector('h2'),LABEL[winner]+' wins!');
  text(overlay.querySelector('p'),'Tap red or blue to move, green to choose');
  overlay.querySelector('.race-duo-tracks').hidden=true;
  const seats=overlay.querySelector('.race-duo-seats');seats.replaceChildren();
  for(let i=0;i<2;i++){const medal=P.medal({position:results[i],stars:races[i].stars},races[i].track.gates.length);const s=doc.createElement('div');s.className='race-duo-seat race-duo-result';s.dataset.player=String(i+1);s.dataset.medal=medal;
   s.innerHTML='<b></b><strong></strong><span></span>';s.querySelector('b').textContent=LABEL[i];s.querySelector('strong').textContent=results[i]+ordinal(results[i]);s.querySelector('span').textContent=medal[0].toUpperCase()+medal.slice(1)+' · ★ '+races[i].stars+' · '+P.formatTime(races[i].time);seats.append(s)}
  const actions=overlay.querySelector('.race-duo-actions');actions.replaceChildren();
  button(actions,'Race again',startAlign,true);button(actions,'Pick a track',()=>{state='lobby';paintLobby()});
  root.BallZVoice?.speak?.('Great driving',{channel:'racing',priority:2,volume:.66,maxAge:2500});
 }
 const ordinal=n=>[,'st','nd','rd'][n]||'th';
 function goHome(){if(typeof root.showPage==='function')root.showPage('home');else root.location.hash='#home'}
 // ---------- Input ----------
 function action(a,from){
  if(!active)return;
  if(pauseMenu?.open){if(a!=='menu')pauseMenu.action(a,'ball');return}
  if((a==='back'||a==='menu')&&state==='loading'){loadToken++;state='lobby';mode('nav');paintLobby();return}
  if(a==='menu'){if(state==='race'||state==='countdown')pause(LABEL[from]+' paused the race.');else if(state==='align')overlay.querySelector('.race-duo-actions button')?.click();return}
  if(state==='race'||state==='countdown'||state==='align'||state==='loading')return;
  const primaryBtn=overlay.querySelector('.race-duo-actions [data-primary]');
  if(state==='lobby'){
   if(a==='left'||a==='right'){course=(course+(a==='right'?1:COURSES.length-1))%COURSES.length;paintLobby();return}
   if(a==='select'){startAlign();return}
   if(a==='back'){goHome();return}
  }
  // Paused and results: red/blue move the ring between the buttons, green presses it.
  const list=[...overlay.querySelectorAll('.race-duo-actions button')];
  if((a==='left'||a==='right')&&list.length){let k=list.findIndex(b=>b.dataset.focus==='true');if(k<0)k=Math.max(0,list.indexOf(primaryBtn));k=(k+(a==='right'?1:-1)+list.length)%list.length;list.forEach((b,j)=>b.dataset.focus=String(j===k));return}
  if(a==='select'){(list.find(b=>b.dataset.focus==='true')||primaryBtn)?.click();return}
  if(a==='back'){if(state==='paused')resume();else{state='lobby';paintLobby()}}
 }
 function keyAxis(i){
  const L=i?['a','A']:['ArrowLeft'],R=i?['d','D']:['ArrowRight'],U=i?['w','W']:['ArrowUp'],D=i?['s','S']:['ArrowDown'];
  const has=list=>list.some(k=>keys.has(k));
  return {steer:(has(R)?1:0)-(has(L)?1:0),throttle:has(U)?1:has(D)?-.4:0,any:has([...L,...R,...U,...D])};
 }
 function onKey(e){
  if(!active)return;
  const down=e.type==='keydown';
  if(down)keys.add(e.key);else keys.delete(e.key);
  if(!down||e.repeat)return;
  if(pauseMenu?.open){pauseMenu.keydown(e);return}
  if(e.key==='Escape'){e.preventDefault();if(state==='race'||state==='countdown')pause('Paused');else action('back',0);return}
  if(state==='race'||state==='countdown')return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();action('select',0)}
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();action(e.key==='ArrowLeft'?'left':'right',0)}
 }
 // ---------- Frame ----------
 function input(i){
  const k=keyAxis(i);
  if(!ready[i]||k.any)return {steer:k.steer,throttle:k.throttle,roll:null};
  return {steer:steer[i],throttle:throttle[i],roll:ctl[i]?.snapshot?.().roll};
 }
 function frameFor(i,phase){
  const r=races[i],o=races[1-i],f=r.frame(phase);
  f.paint=PAINT[i];
  f.opponents=[...races[0].rivals.filter(x=>x.finished===null||x.progress>r.progress).map(x=>({progress:x.progress,lane:x.lane,color:x.color,name:x.name,id:x.id,speed:x.speed,boost:x.boost/1.5,steer:x.turn})),
   {progress:o.progress,lane:o.lane,color:PAINT[1-i],name:LABEL[1-i],id:'p'+(2-i),speed:o.speed,boost:o.boost,steer:o.steer}];
  return f;
 }
 function toast(i,msg){const h=halves[i];h.toast.textContent=msg;h.toast.hidden=false;h.toastUntil=performance.now()+1100}
 function events(i){
  for(const e of races[i].drain()){
   if(e.type==='star')toast(i,'★ BOOST!');
   else if(e.type==='brake-good'||e.type==='turn-good')toast(i,'GRIP BOOST!');
   else if(e.type==='brake-hit')toast(i,'BOING!');
   else if(e.type==='turn-slide')toast(i,'WHOA!');
   else if(['boost','glide','fastlane'].includes(e.type))toast(i,'⚡ BOOST!');
  }
 }
 function paintHud(i,inp){
  const h=halves[i],r=races[i],order=standings(races,races[0].rivals,r.track.length),place=1+order.findIndex(x=>x.kind==='player'&&x.i===i);
  const html=place+'<sup>'+ordinal(place)+'</sup>';if(h.place.innerHTML!==html)h.place.innerHTML=html;
  text(h.stars,'★ '+r.stars);
  const hz=r.nextHazard,coach=h.coach;
  if(hz&&hz.distance-r.progress<=P.hazardWarningDistance(r.speed,hz)){
   const safe=P.bumpSpeedStatus(r.speed,hz)==='safe';coach.dataset.kind='brake';coach.dataset.safe=String(safe);
   text(coach.querySelector('b'),hz.kind==='turn'?'BIG TURN':'BUMP');text(coach.querySelector('i'),safe?'GOOD!':'LEAN BACK!');
  }else{
   const g=r.nextMarker;coach.dataset.kind=g?(g.id.includes('-g')?'star':'pad'):'finish';coach.dataset.safe='';
   if(g){const d=g.lane-r.lane,near=Math.abs(d)<=g.width/2+.1;text(coach.querySelector('b'),g.id.includes('-g')?'★':'⚡');text(coach.querySelector('i'),near?'↑':d<0?'←':'→');}
   else{text(coach.querySelector('b'),'🏁');text(coach.querySelector('i'),'GO!')}
  }
  const deg=Number.isFinite(inp.roll)?clamp(inp.roll*180/Math.PI,-150,150):inp.steer*90;
  const t='rotate('+deg.toFixed(1)+'deg)';if(h.wheel.style.transform!==t)h.wheel.style.transform=t;
  if(h.toastUntil&&performance.now()>h.toastUntil){h.toast.hidden=true;h.toastUntil=0}
 }
 function loop(t){
  if(!active)return;raf=root.requestAnimationFrame(loop);
  const dt=last?clamp((t-last)/1000,0,.1):0;last=t;
  if(state==='align'&&bothAligned()){
   if(resumeAfterAlign){resumeAfterAlign=false;state='race';overlay.hidden=true;page.dataset.state='race'}
   else beginCountdown();
  }
  if(state==='countdown'){
   countdown-=dt;const n=Math.ceil(countdown-.2);
   if(countdown<=.2)startRace();else if(overlay.dataset.kind==='count')text(overlay.querySelector('h2'),n>0?String(n):'GO!');
  }
  if(!races[0])return;
  const inputs=[input(0),input(1)];
  if(state==='race'){
   // Player 1's race also moves the shared rivals; player 2's race has none.
   for(let i=0;i<2;i++){if(!races[i].done)races[i].step(dt,inputs[i].steer,inputs[i].throttle);events(i)}
   if(races[0].done&&races[1].done)finish();
  }
  const phase=state==='race'?'race':'countdown';
  for(let i=0;i<2;i++){
   if(scenes[i]){const f=frameFor(i,phase);f.inputSteer=inputs[i].steer;f.renderTime=t/1000;try{scenes[i].render(f)}catch{}}
   if(t-lastPaint>33||i===1)paintHud(i,inputs[i]);
  }
  if(t-lastPaint>33)lastPaint=t;
 }
 // ---------- Route ----------
 function enter(){
  if(!build())return;
  active=true;state='lobby';course=0;keys.clear();last=0;
  for(let i=0;i<2;i++){if(!ctl[i])ctl[i]=makeControls(i)}
  const second=root.BallZSecondBall;
  if(second&&!unsub)unsub=second.subscribe((a,g,dt,q)=>{if(active)ctl[1]?.sample(a,g,dt,q)});
  // Ball 2's link lives with the 2-Ball games bundle; make sure it is loaded.
  second?.prepare?.().then(()=>{if(active)refreshReady()},()=>{});
  refreshReady();mode('nav');paintLobby();
  cancelAnimationFrame(raf);raf=root.requestAnimationFrame(loop);
 }
 function leave(){
  if(!active)return;active=false;pauseMenu?.hide();cancelAnimationFrame(raf);raf=0;keys.clear();
  for(const c of ctl)c?.activate('off');
  unsub?.();unsub=null;races=[null,null];
 }
 doc.addEventListener('keydown',onKey);doc.addEventListener('keyup',onKey);
 doc.addEventListener('ballz:multiplayer',()=>{
  refreshReady();
  // Connecting ball 2 on the solo Racing track picker opens 2-Ball Racing.
  const s=multi();
  if(!active&&s?.ready&&doc.documentElement.dataset.ballzRoute==='racing'&&root.BallZRacing?.setup&&typeof root.showPage==='function')root.showPage('racing-duo');
 });
 doc.addEventListener('visibilitychange',()=>{if(active&&doc.hidden)pause('Paused while away.')});
 // The always-loaded route stub (console-shell/racing-duo-route.js) forwards here.
 function phase(v){primaryReady=!!v;refreshReady()}
 root.BallZRacingDuo=Object.assign({enter,leave,phase,sample:(a,g,dt,q)=>{if(active)ctl[0]?.sample(a,g,dt,q)},suspend:why=>pause(why==='hidden'?'Paused while away.':'Paused'),get state(){return state},action,races:()=>races},api);
})(typeof globalThis!=='undefined'?globalThis:this);
