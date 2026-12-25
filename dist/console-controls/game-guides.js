/* Console-only, local per-ball play history and optional visual game guides.
   No game, Bluetooth, calibration, or motion-engine callbacks are modified. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZGameGuides=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const titles={golf:'Putt Club',price:'Price This!',color:'Color Rush',spin:'Spin Vault',twin:'Ball Twin'};
 const steps={
  golf:[
   {title:'Twist to aim',copy:'Blue side up. Twist like a jar lid.',kind:'aim',try:'Try turning',result:'Aim changed'},
   {title:'Tap green to lock',copy:'Tap green when aimed.',kind:'lock',tap:true,try:'Tap green',result:'Aim locked'},
   {title:'Twist for power',copy:'Twist to hit softer or harder.',kind:'power',try:'Try turning',result:'Power changed'},
   {title:'Tap green to putt',copy:'Tap green to hit the ball.',kind:'putt',tap:true,try:'Tap green',result:'Nice putt!'}
  ],
  price:[
   {title:'Twist to change the price',copy:'Blue side up. Twist like a jar lid. Take your time.',kind:'price',try:'Try turning',result:'Price changed'},
   {title:'Tap green to lock',copy:'Tap green when your price looks right.',kind:'price-lock',tap:true,try:'Tap green',result:'Guess locked'},
   {title:'Higher or lower?',copy:'Three seconds! Tap blue for higher or red for lower.',kind:'predict',tap:true,try:'Tap a color'},
   {title:'Which costs more?',copy:'Three seconds! Tap the color of the pricier item.',kind:'duel',tap:true,try:'Tap a color'}
  ],
  color:[{title:'Match the color',copy:'See blue? Tap blue. See red? Tap red.',kind:'match',tap:true,try:'Tap the matching color'}],
  spin:[{title:'Spin to unlock',copy:'Hold the ball securely. Spin it in your hands.',kind:'spin',try:'Try spinning',result:'Vault charging!'}],
  twin:[
   {title:'Red side up',copy:'Place your ball on the floor, red facing up. Hold still.',kind:'floor',try:'Try setting it down',result:'Ready to move'},
   {title:'Move your ball',copy:'Lift and move it gently. Watch your twin follow along.',kind:'twin',try:'Try moving',result:'Your twin moves with you'}
  ]
 };
 const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
 function profileKey(id){return id==null?'guest':'ball:'+encodeURIComponent(String(id));}
 function clean(raw){
  const seen={},played=[];for(const route of Object.keys(titles)){if(raw?.seen?.[route]===true)seen[route]=true;}
  if(Array.isArray(raw?.played))for(const route of raw.played){if(owns(titles,route)&&!played.includes(route))played.push(route);}
  return {seen,played};
 }
 function createProfiles(storage){
  const memory=new Map(),prefix='ballz-game-profile-v1:';
  function get(key){if(!memory.has(key)){let val;try{val=JSON.parse(storage?.getItem(prefix+key)||'null');}catch{}memory.set(key,clean(val));}return memory.get(key);}
  function save(key,profile){memory.set(key,profile);try{storage?.setItem(prefix+key,JSON.stringify(profile));}catch{}}
  return {
   seen:(key,route)=>key!=null&&!!get(key).seen[route],
   dismiss(key,route){if(key==null||!owns(titles,route))return;const p=get(key);p.seen[route]=true;save(key,p);},
   played(key,route){if(key==null||!owns(titles,route))return;const p=get(key);p.played=p.played.filter(x=>x!==route);p.played.unshift(route);save(key,p);},
   info:key=>key==null?{seen:{},played:[]}:clean(get(key))
  };
 }
 const sceneMarkup={
  aim:'<div class="bz-tut-green"><i class="bz-tut-cup"></i><i class="bz-tut-aim"></i><i class="bz-tut-golfball"></i></div>',
  lock:'<div class="bz-tut-green"><i class="bz-tut-cup"></i><i class="bz-tut-aim"></i><i class="bz-tut-golfball"></i><b class="bz-tut-lock">✓</b></div>',
  power:'<div class="bz-tut-green"><i class="bz-tut-cup"></i><i class="bz-tut-golfball"></i><span class="bz-tut-power"><i style="width:25%"></i></span></div>',
  putt:'<div class="bz-tut-green"><i class="bz-tut-cup"></i><i class="bz-tut-golfball"></i><span class="bz-tut-power"><i></i></span></div>',
  price:'<div class="bz-tut-price"><small>Your guess</small><strong data-demo-value>$5</strong><span>− &nbsp; +</span></div>',
  'price-lock':'<div class="bz-tut-price"><small>Your guess</small><strong>$5</strong><b class="bz-tut-lock">✓</b></div>',
  predict:'<div class="bz-tut-pair"><span class="red">↓ Lower</span><span class="blue">↑ Higher</span></div>',
  duel:'<div class="bz-tut-pair"><span class="red"><i class="bz-product-icon bz-product-apple" aria-hidden="true"></i> Apple</span><span class="blue"><i class="bz-product-icon bz-product-pack" aria-hidden="true"></i> Backpack</span></div>',
  match:'<div class="bz-tut-target" data-target="blue">Blue</div>',
  spin:'<div class="bz-tut-vault"><strong data-demo-value>0/8</strong><small>Turns</small></div>',
  floor:'<div class="bz-tut-twin-floor"><i class="bz-tut-mini-ball"></i><span></span></div>',
  twin:'<div class="bz-tut-twin-floor"><i class="bz-tut-mini-ball"></i><span></span></div>'
 };
 function create({document:doc,storage,profile,active,reset,cue}){
  const profiles=createProfiles(storage),dialog=doc.createElement('dialog');dialog.id='bzGameTutorial';dialog.className='bz-tutorial';dialog.setAttribute('aria-labelledby','bzTutorialHeading');
  dialog.innerHTML='<div class="bz-tut-top"><strong data-tut-game></strong><span class="bz-tut-tools"><button type="button" class="bz-tut-skip">Skip tutorial</button></span></div><h2 id="bzTutorialHeading"></h2><p data-tut-copy></p><div class="bz-tut-scene"><div class="bz-tut-try"><div class="bz-tut-ball-wrap"><button type="button" class="bz-tut-ball" data-tut-ball><i aria-hidden="true"></i><span aria-hidden="true" class="bz-tut-motion-mark"></span></button><div class="bz-tut-tap-targets" hidden><button type="button" data-tut-tap="red" aria-label="Tap red"><i></i></button><button type="button" data-tut-tap="blue" aria-label="Tap blue"><i></i></button><button type="button" data-tut-tap="green" aria-label="Tap green" hidden><i></i></button></div></div><span data-tut-try></span></div><div class="bz-tut-effect" aria-hidden="true"></div></div><p class="bz-tut-feedback" role="status" aria-live="polite"></p><div class="bz-tut-bottom"><button type="button" class="bz-tut-prev">Back</button><span class="bz-tut-dots" aria-label="Tutorial progress"></span><button type="button" class="bz-tut-next">Next</button></div><p class="bz-tut-ball-hint"></p>';
  doc.body.append(dialog);
  const q=s=>dialog.querySelector(s),game=q('[data-tut-game]'),heading=q('#bzTutorialHeading'),copy=q('[data-tut-copy]'),ball=q('[data-tut-ball]'),taps=q('.bz-tut-tap-targets'),tryLabel=q('[data-tut-try]'),effect=q('.bz-tut-effect'),feedback=q('.bz-tut-feedback'),prev=q('.bz-tut-prev'),next=q('.bz-tut-next'),dots=q('.bz-tut-dots'),hint=q('.bz-tut-ball-hint');
  let route='',key=null,index=0,origin=null,tries=0,target='blue',lastHint='',lastPlaying='',completed=false,advanceEpoch=0;
  const readGate=globalThis.BallZInstructionGate?.create();
  // The one-screen refresher is separate from optional interactive practice.
  // Once per lobby visit/connected ball, never once per animation frame.
  let overview=false,lastOverviewKey=null;
  const brief=doc.createElement('div');brief.className='bz-tut-overview';brief.hidden=true;
  brief.innerHTML='<div class="bz-tut-overview-grid bz-tut-space-overview"><div><span class="bz-tut-icon">→</span><strong>ROLL</strong><small>On the floor</small></div><div><span class="bz-tut-icon">↑</span><strong>TOSS</strong><small>In your hands</small></div></div>';
  q('.bz-tut-scene').before(brief);
  function openOverview(k){
   if(dialog.open||!k||k==='guest')return false;
   route='golf';dialog.dataset.route=route;key=k;index=0;origin=doc.activeElement;overview=true;
   dialog.dataset.overview='true';brief.hidden=false;
   game.textContent='Putt Club';heading.textContent='Ready to play?';copy.textContent='';
   completed=false;q('.bz-tut-skip').textContent='Toss · Skip';dialog.dataset.bzInstructionInline='true';next.textContent='Let’s play · Tap green';hint.textContent='';hint.hidden=true;
   try{dialog.showModal();readGate?.reset();next.focus({preventScroll:true});reset();return true;}
   catch{route='';key=null;overview=false;brief.hidden=true;delete dialog.dataset.overview;return false;}
  }
  const current=()=>steps[route]?.[index];
  function colorPractice(){return ['predict','duel','match'].includes(current()?.kind);}
  function updateHint(){prev.textContent=active()?'Back · Shake':'Back';q('.bz-tut-skip').textContent=active()?'Toss · Skip':'Skip tutorial';const text='';if(text!==lastHint){hint.textContent=text;hint.hidden=!text;lastHint=text;}}
  function render(){
   const step=current();if(!step)return;advanceEpoch++;completed=false;readGate?.reset();dialog.dataset.instruction=route+':'+index;tries=0;target='blue';
   dialog.dataset.route=route;dialog.dataset.kind=step.kind;delete dialog.dataset.demo;delete dialog.dataset.tap;
   game.textContent=titles[route]+(route==='golf'?' · Precision putting':' · How to play');heading.textContent=step.title;copy.textContent=step.copy;effect.innerHTML=sceneMarkup[step.kind];
   ball.setAttribute('aria-label',step.try);if(step.tap)ball.setAttribute('aria-hidden','true');else ball.removeAttribute('aria-hidden');ball.disabled=!!step.tap;ball.tabIndex=step.tap?-1:0;taps.hidden=!step.tap;
   taps.dataset.greenOnly=String(['lock','putt','price-lock'].includes(step.kind));
   taps.dataset.blueOnly='false';
   q('[data-tut-tap=red]').hidden=taps.dataset.blueOnly==='true'||taps.dataset.greenOnly==='true';
   q('[data-tut-tap=blue]').hidden=taps.dataset.greenOnly==='true';
   q('[data-tut-tap=green]').hidden=taps.dataset.greenOnly!=='true';
   tryLabel.textContent=step.tap?(active()?'Try with your ball or on screen':step.try+' on screen'):'Tap to watch the move';feedback.textContent='';prev.hidden=index===0;
   dialog.dataset.bzInstructionInline=String(active());next.textContent=(index===steps[route].length-1?'Done':'Next')+(active()?' · Tap green':'');
   dots.replaceChildren();for(let i=0;i<steps[route].length;i++){const dot=doc.createElement('i');dot.className=i===index?'current':'';dots.append(dot);}
   dots.setAttribute('aria-label','Step '+(index+1)+' of '+steps[route].length);updateHint();
  }
  function open(id,fromButton=false){
   if(!owns(titles,id)||dialog.open)return false;const k=profile();if(k==null||!fromButton&&profiles.seen(k,id))return false;
   route=id;key=k;index=0;origin=doc.activeElement;render();
   try{dialog.showModal();readGate?.reset();next.focus({preventScroll:true});reset();return true;}catch{route='';key=null;return false;}
  }
  function close(remember=true){
   if(!dialog.open)return;advanceEpoch++;const old=route,oldKey=key;

   if(remember)profiles.dismiss(oldKey,old);route='';key=null;overview=false;brief.hidden=true;delete dialog.dataset.overview;dialog.close();reset();
   if(origin?.isConnected&&origin.getClientRects().length)origin.focus({preventScroll:true});origin=null;
  }
  function advance(){if(overview){close();return;}if(index<steps[route].length-1){index++;render();next.focus({preventScroll:true});reset();}else close();}
  function previous(){if(index>0){index--;render();next.focus({preventScroll:true});reset();}}
  function demonstrate(color=null,physical=false){
   const step=current();if(!step)return;
   if(step.tap&&!color||completed&&physical)return;
   if(['lock','putt','price-lock'].includes(step.kind)&&color!=='green'){feedback.textContent='Tap green.';return;}
   if(step.kind==='match'&&color!==target){feedback.textContent='Try '+target+'.';cue('unavailable');return;}
   if(step.kind==='duel'&&color!=='blue'){feedback.textContent='Try the backpack.';cue('unavailable');return;}
   tries++;delete dialog.dataset.demo;delete dialog.dataset.tap;void ball.offsetWidth;dialog.dataset.demo='true';if(color)dialog.dataset.tap=color;
   const value=effect.querySelector('[data-demo-value]');
   if(step.kind==='aim')effect.querySelector('.bz-tut-aim').style.transform='rotate('+([0,26,-26][(tries-1)%3])+'deg)';
   if(step.kind==='power')effect.querySelector('.bz-tut-power i').style.width=(25+(tries%4)*20)+'%';
   if(step.kind==='price'&&value)value.textContent='$'+(5+tries%16);
   if(step.kind==='spin'&&value)value.textContent=Math.min(tries*2,8)+'/8';
   if(step.kind==='match'){target=target==='blue'?'red':'blue';const box=effect.querySelector('[data-target]');box.dataset.target=target;box.textContent=target==='red'?'Red':'Blue';}
   feedback.textContent=step.kind==='predict'?(color==='blue'?'Higher!':'Lower!'):step.kind==='match'?'That’s it! Try the next color.':step.kind==='duel'?'That’s it!':step.kind==='spin'&&tries>=4?'Unlocked!':step.result||'Nice!';
   cue('select');
   // Purposeful color practice advances after brief feedback. A new
   // instruction starts its own reading window.
   if(physical&&step.tap){completed=true;readGate?.confirm();reset();feedback.textContent='Nice!';updateHint();const epoch=++advanceEpoch;setTimeout(()=>{if(epoch!==advanceEpoch||!dialog.open||!completed)return;if(doc.hidden){feedback.textContent='Nice! Tap green to continue.';return;}advance();},600);}
  }
  ball.addEventListener('click',()=>demonstrate());
  taps.addEventListener('click',e=>{const button=e.target.closest('[data-tut-tap]');if(button)demonstrate(button.dataset.tutTap);});
  next.addEventListener('click',advance);prev.addEventListener('click',previous);q('.bz-tut-skip').addEventListener('click',()=>close());dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  function action(action){
   if(!dialog.open||doc.hidden)return false;
   if(action==='back'){close();return true;}
   if(readGate&&!readGate.ready())return true;
   if(action==='menu'){if(!overview&&index>0)previous();return true;}
   if(!overview&&index>0&&(completed?action==='right':!colorPractice()&&action==='left')){previous();return true;}
   if(completed){if(action==='select')advance();return true;}
   if(overview){if(action==='select'){cue('select');advance();}return true;}
   if(action==='select'){if(['lock','putt','price-lock'].includes(current()?.kind))demonstrate('green',true);else{cue('select');advance();}return true;}
   if(action==='left'||action==='right'){
    if(current()?.tap)demonstrate(action==='left'?'blue':'red',true);
    else demonstrate();
    return true;
   }
   return false;
  }
  function observe(routeNow,playing,blocked){
   const p=profile();
   const eligible=routeNow==='golf'&&p!=null&&p!=='guest';
   if(!eligible)lastOverviewKey=null;
   if(playing!==lastPlaying){lastPlaying=playing;if(playing&&p!=null)profiles.played(p,playing);}
   if(dialog.open){
    if(routeNow!==route||p!==key||blocked){close(false);return;}
    if(!overview)updateHint();return;
   }
   if(!blocked&&eligible&&!globalThis.BallZPuttSpacePrompt&&lastOverviewKey!==p&&openOverview(p))lastOverviewKey=p;
  }
  function profileCard(){
   const card=doc.createElement('div');card.className='bz-profile-card';card.innerHTML='<strong></strong><span></span><small>Saved in this browser</small>';updateCard(card);return card;
  }
  function updateCard(card){
   if(!card)return;const p=profile(),data=profiles.info(p),head=p&&p!=='guest'?'Your ball profile':'Guest profile',played=data.played.map(id=>titles[id]);
   const sub=played.length?'Played: '+played.join(' · '):'Your played games will appear here.';
   if(card.querySelector('strong').textContent!==head)card.querySelector('strong').textContent=head;
   if(card.querySelector('span').textContent!==sub)card.querySelector('span').textContent=sub;
  }
  return {get open(){return dialog.open;},openGuide:id=>open(id,true),action,inputReady:()=>readGate?.ready()??true,observe,profileCard,updateCard,profileInfo:key=>profiles.info(key)};
 }
 return {titles,steps,profileKey,createProfiles,create};
});
