/* Bowling Club: standalone game lifecycle, UI, audio and round persistence.
   The core router only forwards Bowling-specific callbacks; BLE ownership is unchanged. */
(() => {
'use strict';
const root=document.getElementById('bowling');if(!root)return;
const $=id=>document.getElementById(id);
const themes={club:{name:'The Club',desc:'Classic lanes · warm timber',color:'#d59456'},neon:{name:'After Hours',desc:'Electric lights · midnight lanes',color:'#b49bff'},alpine:{name:'Summit Lodge',desc:'Mountain views · fireside lanes',color:'#85d5dd'}};
const STORE='ballz-bowling-round-v1', PREF='ballz-bowling-prefs-v1';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d}catch{return d}};
const write=(k,v)=>{try{if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,JSON.stringify(v))}catch{}};
let config={theme:'club',players:1,frames:3,mode:'roll',space:'compact',...read(PREF,{})};
let resumePending=false,shotStartPins=10,shotDown=0,streaks=[],dragAim=false;
let step='alley',state='setup',ready=false,visible=false,match=null,lane=null,scene=null,controls=null,history=[],aim=0,position=0,power=66,focus=0,frameTime=0,last=0,stamp=0,wait=0,next=null,pausedFrom='aim',saved=read(STORE,null),soundCtx=null,activeAudio=new Set(),loop=0;
root.innerHTML=`<div class="bowl-stage" id="bowlStage" data-mode="setup" data-theme="club">
 <canvas id="bowlCanvas" aria-label="Bowling lane"></canvas>
 <div class="bowl-setup-art"></div>
 <section id="bowlSetup" class="bowl-setup">
   <header class="bowl-head"><button class="bowl-button" id="bowlBack">Home</button><strong>Bowling Club</strong><div class="bowl-setup-actions"><button class="bowl-button" id="bowlConnect" hidden>Connect ball</button><button class="bowl-button" id="bowlSetupHelp">Controls</button></div></header>
   <div class="bowl-setup-main"><div class="bowl-title"><h1 id="bowlQuestion">Choose your alley</h1><p id="bowlSub"></p></div><div id="bowlChoices" class="bowl-choices"></div><div id="bowlResumeArea"></div></div>
   <footer class="bowl-foot" id="bowlSetupHint">Click to choose</footer>
 </section>
 <section id="bowlHUD" class="bowl-hud" hidden>
   <div class="bowl-hud-top">
     <div class="bowl-turn"><span id="bowlAlley">The Club</span><strong id="bowlTurn">Player 1</strong><div class="bowl-turn-small"><span id="bowlFrame">Frame 1 of 10</span><span id="bowlBall">Ball 1</span></div></div>
     <div class="bowl-hud-center"><div class="bowl-scorebox"><small>TOTAL SCORE</small><strong id="bowlTotal">0</strong><span id="bowlBest" hidden></span></div><div class="bowl-frame-strip" id="bowlFrames"></div></div>
     <div class="bowl-top-right"><div class="bowl-pinbox"><div class="bowl-pinmap" id="bowlPinmap" aria-label="Standing pins"></div><span id="bowlPinfall" class="bowl-pinfall" aria-live="polite">10 standing</span></div><button class="bowl-button" id="bowlScoreBtn">Scorecard</button><button class="bowl-button" id="bowlMenuBtn">Ⅱ Menu</button></div>
   </div>
   <div class="bowl-command" id="bowlCommand">
      <div id="bowlPose" class="bowl-pose" hidden aria-hidden="true"></div><div class="bowl-instruction" aria-live="polite"><strong id="bowlPrompt">Aim your shot</strong><span id="bowlDetail">Choose a direction, then bowl.</span></div>
      <div class="bowl-meter" id="bowlMotionMeter" hidden><small id="bowlMeterLabel">POWER</small><div class="bowl-meter-track"><span id="bowlMeterFill"></span></div><strong id="bowlPowerVal">66%</strong></div>
      <div class="bowl-demo" id="bowlDemoControls" hidden><label>Direction <input aria-label="Direction" id="bowlAimInput" type="range" min="-40" max="40" value="0"></label><label>Power <input aria-label="Power" id="bowlPowerInput" type="range" min="12" max="100" value="66"></label><button class="bowl-primary" id="bowlLaunch">Bowl</button></div>
   </div>
   <div class="bowl-banner" id="bowlBanner" hidden aria-live="polite"><span id="bowlBannerSmall"></span><strong id="bowlBannerTitle"></strong><p id="bowlBannerDetail"></p></div>
 </section>
 <div class="bowl-overlay" id="bowlOverlay" hidden><div class="bowl-dialog"><div id="bowlOverlayBody"></div></div></div>
 </div>`;
const stage=$('bowlStage'),setup=$('bowlSetup'),hud=$('bowlHUD'),choices=$('bowlChoices'),overlay=$('bowlOverlay'),canvas=$('bowlCanvas');
const physical=()=>config.mode!=='demo';
const labelMode=()=>({roll:'Roll',toss:'Toss',twist:'Seated',demo:'Keyboard & mouse'}[config.mode]);
function tone(kind,strength=1){
 if(!visible||document.hidden||window.BallZMasterSound?.muted)return;
 try{
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;soundCtx ||=new C();
  if(soundCtx.state==='suspended')soundCtx.resume().catch(()=>{});
  const t=soundCtx.currentTime,level=clamp(strength,.1,1),out=soundCtx.createGain();
  out.gain.value=(kind==='impact'?.21+.12*level:kind==='strike'?.29:.18)*(window.BallZVoice?.speaking ? .78:1);out.connect(soundCtx.destination);
  const pitch=['impact','roll','gutter'].includes(kind) ? .96+Math.random()*.08:1;
  const release=node=>{activeAudio.add(node);node.onended=()=>{activeAudio.delete(node);try{node.disconnect()}catch{}}};
  function voice(freq,start,duration,amp,shape='sine',drop=1){const o=soundCtx.createOscillator(),g=soundCtx.createGain();o.type=shape;o.frequency.setValueAtTime(freq*pitch,start);if(drop!==1)o.frequency.exponentialRampToValueAtTime(freq*pitch*drop,start+duration);g.gain.setValueAtTime(.0001,start);g.gain.exponentialRampToValueAtTime(Math.max(.0002,amp),start+.008);g.gain.exponentialRampToValueAtTime(.0001,start+duration);o.connect(g);g.connect(out);release(o);o.start(start);o.stop(start+duration+.014);o.addEventListener?.('ended',()=>g.disconnect(),{once:true});}
  function noise(duration,width,center,amp,kind){const n=Math.max(1,Math.floor(soundCtx.sampleRate*duration)),buffer=soundCtx.createBuffer(1,n,soundCtx.sampleRate),data=buffer.getChannelData(0);let v=0;
   for(let i=0;i<n;i++){const u=i/n;v=.48*v+Math.random()*1.04-.52;const env=kind==='crowd'?Math.sin(Math.PI*u)*(.5+.5*Math.abs(Math.sin(i*.0015))):Math.exp(-u*width);data[i]=v*env;}
   const b=soundCtx.createBufferSource(),f=soundCtx.createBiquadFilter(),g=soundCtx.createGain();b.buffer=buffer;f.type=kind==='crowd'?'lowpass':'bandpass';f.frequency.value=center*pitch;f.Q.value=kind==='crowd'?.7:.68;g.gain.value=amp;b.connect(f);f.connect(g);g.connect(out);release(b);b.start(t);b.addEventListener?.('ended',()=>{f.disconnect();g.disconnect()},{once:true});
  }
  if(kind==='impact'){
   // Short, energy-scaled wooden clacks plus a heavier low-mid contact body.
   noise(.11+.12*level,8,1200+level*850,.53*level,'wood');
   voice(94+level*32,t,.12+.10*level,.30*level,'triangle',.62);
   voice(440+Math.random()*100,t+.014,.095,.12*level,'triangle',.76);
  }else if(kind==='roll'){
   noise(.32,4,190,.14,'wood');voice(83,t,.28,.13,'sine',.9);
  }else if(kind==='strike'||kind==='spare'){
   const notes=kind==='strike'?[392,523,659,784,1047]:[440,587,740];
   notes.forEach((f,i)=>voice(f,t+i*.087,kind==='strike'?.46:.30,.14,'sine'));
   if(kind==='strike')noise(1.28,3,1050,.27,'crowd');
  }else if(kind==='gutter'){voice(155,t,.2,.11,'sine',.68);noise(.15,6,245,.18,'wood');}
  else{voice(480,t,.09,.10);voice(660,t+.045,.09,.08);}
  setTimeout(()=>{try{out.disconnect()}catch{}},kind==='strike'?1650:650);
 }catch{}
}
function silence(){for(const node of activeAudio){try{node.stop()}catch{}}activeAudio.clear();}
window.BallZMasterSound?.subscribe(m=>{if(m)silence()});
const bowlEvents=(()=>{try{return JSON.parse(localStorage.getItem('ballz-bowling-motion-events-v1'))||[]}catch{return []}})();
function bowlLog(event,cause,detail={}){bowlEvents.push({at:new Date().toISOString(),state,event,cause,...detail});if(bowlEvents.length>40)bowlEvents.splice(0,bowlEvents.length-40);try{localStorage.setItem('ballz-bowling-motion-events-v1',JSON.stringify(bowlEvents))}catch{}}
function init(){if(lane)return true;try{lane=new window.BallZBowlingPhysics.Lane();scene=new window.BallZBowlingScene(canvas);controls=new window.BallZBowlingControls({
 onAim:a=>{if(state==='aim'){aim=clamp(a,-.04,.04);$('bowlAimInput').value=String(Math.round(aim*1000));}},
 onPower:p=>{if(state==='aim'){power=clamp(p,0,100);updateMeter();}},
 onLaunch:shot=>{if(state==='aim'&&ready&&physical())launch(shot);},
 onStatus:s=>{if(['aim','rolling','result'].includes(state)&&physical())physicalPrompt(s);},
 onPauseHint:waiting=>{if(['aim','rolling','result'].includes(state))$('bowlMenuBtn').textContent=waiting?'Ⅱ Tap blue again':'Ⅱ Pause · Tap blue twice';},
 onDiagnostic:e=>{if(visible&&physical())bowlLog(e.event,e.cause,e)},
 onMenu:()=>{if(!visible)return;if(['paused','setup','summary','handoff'].includes(state))action('menu');else if(state==='aim'||state==='rolling'||state==='result')pauseGame('','double-blue');},
 onAction:action
 });return true;}catch(e){console.error('Bowling initialization',e);$('bowlQuestion').textContent='Bowling could not load';$('bowlSub').textContent='Return home and try again.';return false;}}
function setTheme(id){config.theme=themes[id]?id:'club';stage.dataset.theme=config.theme;scene?.setTheme(config.theme);$('bowlAlley').textContent=themes[config.theme].name;}
function setState(s){if(s!=='aim'){window.BallZLiveCoach?.hide($('bowlCommand'));bowlLesson?.step(null)}state=s;stage.dataset.mode=s;stage.dataset.input=physical()?'ball':'demo';$('bowlMenuBtn').textContent=physical()?'Ⅱ Pause · Tap blue twice':'Ⅱ Pause · Esc';setup.hidden=s!=='setup';hud.hidden=s==='setup';}
function renderSetupKey(){
 $('bowlSetupHint').innerHTML=ready?
  '<span data-key-color="blue"><b>Tap blue</b> Left</span><span data-key-color="red"><b>Tap red</b> Right</span><span data-key-color="green"><b>Tap green</b> Choose</span><span><b>Toss</b> Back</span>':
  '<span><b>Arrow keys</b> Browse</span><span><b>Enter</b> Choose</span><span><b>Esc</b> Back</span>';
 window.BallZMenuKey?.decorate($('bowlSetupHint'));
}
function setPrompt(title,detail,pose=''){const icon=$('bowlPose');icon.hidden=!pose;icon.dataset.pose=pose;if($('bowlPrompt').textContent!==title)$('bowlPrompt').textContent=title;if($('bowlDetail').textContent!==detail)$('bowlDetail').textContent=detail;}
// One readable next action; pose art is decorative and never the only cue.
// Move card: big on a grey lane the first time each move is asked for
// (setup moves only; the lane stays in colour while aiming), then a chip.
let bowlLesson=null;
function bowlCard(){if(!bowlLesson&&window.BallZMoveCard?.lesson)bowlLesson=window.BallZMoveCard.lesson({host:stage,grey:canvas});return bowlLesson}
function deliveryCoach(gesture,words){
 const host=$('bowlCommand'),coach=window.BallZLiveCoach,card=bowlCard();
 if(state!=='aim'||!physical()||!ready||!gesture){coach?.hide(host);card?.step(null);host.dataset.bzMoveCard='false';return}
 const round=match;
 coach?.show(host,gesture,{channel:'bowling',session:round,words,valid:()=>visible&&ready&&physical()&&state==='aim'&&match===round});
 card?.step(gesture,{verb:$('bowlPrompt').textContent,line:$('bowlDetail').textContent,gesture,tone:'go',grey:['floor','blue','hold','pickup'].includes(gesture)});
 host.dataset.bzMoveCard=String(!!card);
}
function physicalPrompt(message){
 const cues=[
  [/Green down|Place Ball2|Set Ball2 down/, 'Set ball down','Red on your right. Hold still.','side'],
  [/Blue side up/,'Hold blue up','Keep the ball still.','blue'],
  [/Tilt to aim/,'Aim & roll','Tilt to aim. Roll gently forward.',''],
  [/slightly longer/,'Roll a little farther','Keep it gentle.',''],
  [/Roll detected/,'Watch the lane','Your roll is detected.',''],
  [/Let Ball2 come to rest/,'Let the ball stop','Watch your shot.',''],
  [/Pick up Ball2/,'Pick up the ball','Hold blue up if needed.','blue'],
  [/Toss registered/,'Toss registered!','Watch your shot.',''],
  [/Nice roll|Hold Ball2 still\.$/,'Hold still','Watch your shot.',''],
  [/Twist to aim/,'Twist to aim','Tap green to lock.','blue'],
  [/Twist for power/,'Twist for power','Tap green to bowl.','blue'],
  [/Toss upward/,'Toss gently','Toss upward in a small arc.',''],
  [/Gentle upward toss/,'Tossing…','Watch your shot.',''],
  [/ready to toss|toss upward/,'Toss gently','Toss upward in a small arc.',''],
  [/Signal paused/,'Hold still','Waiting for ball signal.','']
 ];
 const cue=cues.find(([pattern])=>pattern.test(message));
 if(cue)setPrompt(cue[1],cue[2],cue[3]);else setPrompt(message,'');
 const lesson=[
  [/Green down|Place Ball2|Set Ball2 down/,'floor',''],
  [/Blue side up/,'blue','Keep Ball2 steady in your hands.'],
  [/Tilt to aim|slightly longer/,'steer','Roll the ball.'],
  [/Twist to aim/,'twist','Tap green.'],
  [/Twist for power/,'power','Tap green.'],
  [/Toss upward gently/,'toss-plain','Toss.'],
  [/Signal paused/,'hold','Keep Ball2 steady in your hands.'],
  [/Pick up Ball2/,'pickup','']
 ].find(([pattern])=>pattern.test(message));
 deliveryCoach(lesson?.[1],lesson?.[2]);

 // The meter is useful only once the delivery or power input is active.
 $('bowlMotionMeter').hidden=state!=='aim'||!(/Tilt to aim|slightly longer|Roll detected|Twist for power|Toss upward|Gentle upward toss/.test(message));
}
function showDeliveryPrompt(){
 $('bowlCommand').hidden=!physical();$('bowlMotionMeter').hidden=true;$('bowlDemoControls').hidden=true;
 if(physical())physicalPrompt(controls?.message||'Watch your shot');
}
// A gentler response around each pocket in physical quick play. There is
// no snap, no hidden correction at release and no assistance on spare shots.
function shotAngle(raw){
 if(!physical()||config.frames!==3||lane?.pins.filter(p=>p.standing).length!==10)return raw;
 const a=Math.abs(raw),sign=Math.sign(raw);
 if(a<=.002)return sign*a*1.35;
 if(a<=.006)return sign*(.0027+(a-.002)*.40);
 if(a<=.012)return sign*(.0043+(a-.006)*(.0077/.006));
 return raw;
}
function bestKey(){return 'ballz-bowling-best-'+config.frames+'-'+config.mode;}
function personalBest(){return Number(read(bestKey(),0))||0;}
function buttons(){const list=[...(overlay.hidden?(state==='setup'?setup:state==='handoff'?$('bowlOverlayBody'):root):$('bowlOverlayBody')).querySelectorAll('button[data-bowl-choice]')];if(state==='setup'&&overlay.hidden&&ready)list.push($('bowlSetupHelp'));return list.filter(b=>!b.disabled&&!b.hidden&&b.getClientRects().length);}
function highlight(){const list=buttons();focus=clamp(focus,0,Math.max(0,list.length-1));for(const b of root.querySelectorAll('.bowl-focused'))if(b!==list[focus]){b.classList.remove('bowl-focused');b.setAttribute('aria-current','false')}list.forEach((b,i)=>{b.classList.toggle('bowl-focused',i===focus);b.setAttribute('aria-current',i===focus?'true':'false')});}
function chooseButton(container,{title,desc='',theme='',icon='',primary=false,click}){const b=document.createElement('button');b.type='button';b.className='bowl-choice'+(theme?' bowl-theme-choice':'')+(primary?' bowl-primary-choice':'');b.dataset.bowlChoice='';if(container.classList.contains('bowl-dialog-actions')){const mark=({Resume:'▶',Continue:'▶',Restart:'↻','Restart round':'↻','New round':'↻','Keep playing':'▶','Start over':'↻','Bowl again':'↻','Play again':'↻',Home:'⌂','Choose alley':'▦','Scorecard':'▤'})[title];if(mark)b.dataset.kidAction=mark}if(theme)b.dataset.theme=theme;const strong=document.createElement('strong');strong.textContent=title;const sm=document.createElement('span');sm.textContent=desc;if(icon){const i=document.createElement('i');i.textContent=icon;b.append(i);if(/^(Solo|\d+ players)$/.test(title))b.dataset.kidPlayers=String(icon)}b.append(strong);if(desc)b.append(sm);b.onclick=()=>{if(window.BallZConsoleTone)window.BallZConsoleTone('confirm');else tone('select');click()};container.append(b);return b}
function showSetup(s='alley'){if(!init())return;resumePending=false;clearBanner();overlay.hidden=true;setState('setup');step=s;choices.dataset.step=s;focus=0;choices.replaceChildren();$('bowlResumeArea').replaceChildren();const q=$('bowlQuestion'),sub=$('bowlSub');let preferred=s==='mode'&&config.mode==='demo'?1:0;
 $('bowlBack').textContent=s==='alley'?'Home':'Back';renderSetupKey();
 $('bowlConnect').hidden=ready||!navigator.bluetooth||window.BallZDevDemo===false;$('bowlSetupHelp').hidden=!ready&&window.BallZDevDemo===false;const add=(title,desc,click,options={})=>chooseButton(choices,{title,desc,click,...options});
 if(!ready&&window.BallZDevDemo===false){q.textContent='Connect your ball';sub.textContent=navigator.bluetooth?'Connect to start bowling.':'Open BallZ in desktop Chrome to connect your ball.';if(navigator.bluetooth)add('Connect your ball','',()=>$('connect')?.click(),{primary:true});highlight();return;}
 if(s==='alley'){
 q.textContent='Choose your alley';sub.textContent='';
 Object.entries(themes).forEach(([id,t],i)=>{if(config.theme===id)preferred=i;add(t.name,'',()=>{setTheme(id);showSetup('players')},{theme:id});});
 saved=read(STORE,null);
 if(savedRoundValid(saved)&&(window.BallZDevDemo!==false||saved.config.mode!=='demo')){preferred=Object.keys(themes).length;const b=chooseButton($('bowlResumeArea'),{title:'Continue',desc:savedRoundDescription(saved),click:restore,primary:true});b.dataset.bowlChoice='';}
 }else if(s==='players'){q.textContent='Players';sub.textContent='';for(let n=1;n<=4;n++){if(config.players===n)preferred=n-1;add(n===1?'Solo':`${n} players`,'',()=>{config.players=n;showSetup('frames')},{icon:String(n)});}}
 else if(s==='frames'){q.textContent='Choose your game';sub.textContent='';if(config.frames===10)preferred=1;add('Quick game','3 frames',()=>{config.frames=3;nextSetup()},{icon:'3'});add('Full game','10 frames',()=>{config.frames=10;nextSetup()},{icon:'10'});}
 else if(s==='mode'){q.textContent='How much room do you have?';sub.textContent='';const options=[['twist','compact','Seated','Twist the ball in your hands'],['roll','compact','Small space','Short, gentle floor rolls'],['roll','open','Open space','A little more room to roll'],['toss','compact','Gentle toss','Small underhand toss']];options.forEach(([m,x,t,d],i)=>{if(config.mode===m&&config.space===x)preferred=i;const card=add(t,d,()=>{config.mode=m;config.space=x;newMatch()});card.dataset.bzConfirm=savedRoundValid(read(STORE,null))?'once':'twice';
 const host=document.createElement('span');host.className='bowl-mode-graphic';host.setAttribute('aria-hidden','true');card.prepend(host);
 window.BallZLiveCoach?.show(host,m,{session:card,valid:()=>card.isConnected&&state==='setup'&&step==='mode'&&ready&&overlay.hidden});});}
 focus=preferred;highlight();if(ready)controls.navigation();
}
function nextSetup(){if(ready)showSetup('mode');else if(window.BallZDevDemo===false)showSetup('alley');else{config.mode='demo';newMatch()}}
function backSetup(){if(!overlay.hidden){closeOverlay();return}const prev={alley:null,players:'alley',frames:'players',mode:'frames'}[step];if(prev)showSetup(prev);else goHome()}
function configOk(c){return c&&Object.hasOwn(themes,c.theme)&&[1,2,3,4].includes(c.players)&&[3,10].includes(c.frames)&&['demo','roll','toss','twist'].includes(c.mode)&&['compact','open'].includes(c.space)}
function persist(){if(!match)return;write(STORE,match.finished?null:{config:{...config},history:[...history]});}
function savedRoundValid(v){return !!(configOk(v?.config)&&Array.isArray(v.history)&&v.history.every(n=>Number.isInteger(n)&&n>=0&&n<=10));}
function savedRoundDescription(v){
 const c=v.config,base=themes[c.theme].name,players=c.players+(c.players===1?' player':' players');
 try{const preview=new window.BallZBowlingPhysics.Match(c.players,c.frames);
  for(const n of v.history){if(preview.finished)break;preview.record(n)}
  return base+' · Frame '+(preview.frameIndex+1)+' of '+c.frames+' · '+players;
 }catch{return base+' · '+players;}
}
function restore(){
 if(!visible||!init())return;
 saved=read(STORE,null);if(savedRoundValid(saved)&&saved.config.mode==='demo'&&window.BallZDevDemo===false){showSetup();return}if(!savedRoundValid(saved)){resumePending=false;write(STORE,null);showSetup();return}
 if(saved.config.mode!=='demo'&&!ready){
   resumePending=true;
   showOverlay('Connect your ball','Your saved round is ready. Connect Ball2 to continue.',[
    {title:'Connect ball',click:()=>{if(navigator.bluetooth)$('connect')?.click();else{resumePending=false;showOverlay('Ball2 required','Open BallZ on a Bluetooth-enabled device to continue this round.',[{title:'Back',click:()=>showSetup(),primary:true}]);}},primary:true},
    {title:'Back',click:()=>{resumePending=false;showSetup();}}]);return
 }
 resumePending=false;config={...saved.config};setTheme(config.theme);
 try{
  match=new window.BallZBowlingPhysics.Match(config.players,config.frames);history=[...saved.history];streaks=Array(config.players).fill(0);
  for(const n of history){const pi=match.playerIndex,out=match.record(n);streaks[pi]=out.strike?streaks[pi]+1:0;}
  if(match.finished){write(STORE,null);showSetup();return}
  const storedMask=saved.standing;
  // Saves created by V125+ contain the exact surviving deck. The count check
  // rejects corrupted masks, not a legitimate split. Zero-history saves rack all ten.
  const standing=Array.isArray(storedMask)&&storedMask.length===10&&storedMask.every(v=>typeof v==='boolean')&&storedMask.filter(Boolean).length===match.currentMax
   ?storedMask:Array.from({length:10},(_,i)=>i<match.currentMax);
  lane.rack(standing);controls.configure(config.mode==='demo'?'roll':config.mode,{space:config.space});overlay.hidden=true;beginShot(false);
 }catch(e){console.warn('Bowling saved round',e);write(STORE,null);showSetup()}
}
function saveDeck(mask){if(!match||match.finished)return;write(STORE,{config:{...config},history:[...history],standing:mask});}
function newMatch(force=false){
 if(!init())return;
 if(!force&&state==='setup'&&savedRoundValid(read(STORE,null))){
  showOverlay('Start a new round?','This replaces your saved round.',[
   {title:'Continue',click:restore,primary:true},
   {title:'New round',click:()=>newMatch(true)}
  ]);return
 }
 resumePending=false;write(PREF,config);setTheme(config.theme);match=new window.BallZBowlingPhysics.Match(config.players,config.frames);
 history=[];streaks=Array(config.players).fill(0);lane.rack();controls.configure(config.mode==='demo'?'roll':config.mode,{space:config.space});overlay.hidden=true;clearBanner();persist();beginShot(false)
}
function beginShot(rack=true){if(!visible||!match||match.finished)return;if(rack)lane.rack();overlay.hidden=true;clearBanner();setState('aim');shotStartPins=lane.pins.filter(p=>p.standing).length;shotDown=0;dragAim=false;aim=0;position=0;power=66;$('bowlAimInput').value=0;$('bowlPowerInput').value=66;$('bowlDemoControls').hidden=physical();$('bowlMotionMeter').hidden=true;$('bowlCommand').hidden=false;updateMeter();updateHUD();
 if(physical()){if(!ready){pausedFrom='aim';pauseGame('Ball disconnected','connection');return}setPrompt('Get the ball ready','Hold it still.');deliveryCoach('hold','Keep Ball2 steady in your hands.');controls.startShot(aim);}
 else{controls.stop();setPrompt('Aim your shot','Tap the lane or adjust direction, then bowl.');}
}
function updateMeter(){$('bowlMeterFill').style.width=power+'%';$('bowlPowerVal').textContent=Math.round(power)+'%';}
function currentPlayer(){return match?.players[match.playerIndex]}
function frameText(rolls=[]){return rolls.map((n,i)=>{const sameRack=i===1&&rolls[0]!==10||i===2&&rolls[0]===10&&rolls[1]!==10;return sameRack&&rolls[i-1]+n===10?'/':n===10?'X':n===0?'–':String(n)}).join('  ');}
function updateHUD(turn=null){if(!match)return;const pi=turn?.playerIndex??match.playerIndex,fi=turn?.frameIndex??match.frameIndex,ri=turn?.rollIndex??match.rollIndex;const p=match.players[pi];$('bowlTurn').textContent=config.players===1?'Your game':p?.name||'Player '+(pi+1);$('bowlFrame').textContent=Math.min(config.frames,fi+1)+' / '+config.frames;$('bowlBall').textContent='Ball '+(ri+1);$('bowlTotal').textContent=p?.total??0;const best=$('bowlBest'),record=personalBest();best.hidden=config.players!==1||record<=0;best.textContent='Best '+record;
 const row=$('bowlFrames');row.replaceChildren();for(let i=0;i<config.frames;i++){const f=document.createElement('div');f.className='bowl-frame'+(i===fi?' is-current':'');const a=document.createElement('small'),b=document.createElement('strong');a.textContent=i+1;b.textContent=frameText(p?.frames?.[i])||'•';f.append(a,b);row.append(f);}
 renderPins();}
function renderPins(){
 const el=$('bowlPinmap'),mask=lane?.pins||[];
 if(el.children.length!==10){el.replaceChildren();for(let i=0;i<10;i++){const n=document.createElement('i');n.dataset.pin=String(i);el.append(n);}}
 let count=0;
 for(let i=0;i<10;i++){const standing=mask[i]?.standing!==false;el.children[i].classList.toggle('out',!standing);if(standing)count++;}
 const label=count+' standing '+(count===1?'pin':'pins');if(el.getAttribute('aria-label')!==label)el.setAttribute('aria-label',label);
 if(state==='rolling'||state==='result'){shotDown=clamp(shotStartPins-count,0,shotStartPins);const text=shotDown>0?shotDown+' down':count+' standing';if($('bowlPinfall').textContent!==text)$('bowlPinfall').textContent=text;}
 else{$('bowlPinfall').textContent=count+' standing';}
}
function launch(shot={}){if(state!=='aim'||!visible||!match||match.finished)return;const p=clamp(Number(shot.power??power)||0,0,100);const angle=shotAngle(clamp(Number(shot.angle??aim)||0,-.04,.04));const hook=clamp(Number(shot.hook)||0,-1,1);try{if(!lane.launch({x:position,angle,power:p,hook}))return;shotStartPins=match.currentMax;shotDown=0;setState('rolling');renderPins();showDeliveryPrompt();tone('roll');frameTime=0;last=performance.now();next=null;}catch(e){console.warn(e);setPrompt('Try again','Reset the ball and bowl again.')}}
let impactAt=0;
function finishedShot(){
 if(state!=='rolling'||!lane.result)return;
 const pins=clamp(Number(lane.result.knocked)||0,0,match.currentMax),oldPlayer=match.playerIndex,oldTurn={playerIndex:oldPlayer,frameIndex:match.frameIndex,rollIndex:match.rollIndex};
 const out=match.record(pins);history.push(pins);streaks[oldPlayer]=out.strike?(streaks[oldPlayer]||0)+1:0;
 next={...out,oldPlayer,mask:out.rerack?Array(10).fill(true):lane.result.standing.slice()};if(match.finished){write(STORE,null)}else{saveDeck(next.mask)}
 setState('result');updateHUD(oldTurn);const turkey=out.strike&&streaks[oldPlayer]===3;
 wait=performance.now()+(out.strike?1650:out.spare?1180:600);
 if(out.strike||out.spare){showBanner(out.strike?'strike':'spare',turkey?'TURKEY!':out.strike?'STRIKE!':'SPARE!',turkey?'Three strikes in a row':out.strike?'All ten down':'Cleaned up the rack');tone(out.strike?'strike':'spare');if(physical())window.BallZVoice?.speak(out.strike?'Well played.':'Nice shot.',{channel:'bowling',priority:2,volume:.65,valid:()=>visible&&!document.hidden});}
 else if(lane.result.gutter){showBanner('result','Gutter ball','');}
 // Live pinfall is already visible in the pin map. Ordinary deliveries don't
 // need a second full-screen result card or a long wait.
}
function showBanner(type,title,detail,small=''){const b=$('bowlBanner');b.hidden=false;b.dataset.kind=type;$('bowlBannerTitle').textContent=title;$('bowlBannerDetail').textContent=detail;$('bowlBannerSmall').textContent=small;}
function clearBanner(){$('bowlBanner').hidden=true}
function advance(){if(!next||state!=='result')return;clearBanner();if(next.finished){summary();return}lane.rack(next.mask);if(next.turnChanged&&config.players>1){setState('handoff');updateHUD();$('bowlCommand').hidden=true;showOverlay((currentPlayer()?.name||'Player '+(match.playerIndex+1))+' is up','Pass the ball to the next bowler.',[{title:'Ready',click:()=>beginShot(false),primary:true},{title:'Menu',click:()=>pauseGame()}]);if(ready&&physical())controls.navigation();else if(physical())pauseGame('Ball disconnected','connection');return}beginShot(false)}
function showOverlay(title,desc,items=[]){const el=$('bowlOverlayBody');el.replaceChildren();const h=document.createElement('h2');h.textContent=title;el.append(h);if(desc){const p=document.createElement('p');p.textContent=desc;el.append(p)}const group=document.createElement('div');group.className='bowl-dialog-actions';el.append(group);items.forEach(item=>chooseButton(group,item));const key=document.createElement('div');key.className='bowl-overlay-key';key.innerHTML=ready?(items.length>1?'<span>Tap blue · Left</span><span>Tap red · Right</span>':'')+'<span>Tap green · Choose</span><span>Toss · Back</span>':(items.length>1?'<span>Arrow keys · Browse</span>':'')+'<span>Enter · Choose</span><span>Esc · Back</span>';window.BallZMenuKey?.decorate(key);el.append(key);overlay.dataset.screen=title==='Ball2 controls'?'help':title==='Scorecard'?'scorecard':title==='Start over?'||title==='Start a new round?'?'confirm':state;overlay.hidden=false;focus=0;highlight();const initial=buttons()[0];initial?.focus({preventScroll:true});}
function closeOverlay(){resumePending=false;overlay.hidden=true;if(state==='setup'){highlight();buttons()[focus]?.focus({preventScroll:true});}}
function openHelp(){
 showOverlay('Ball2 controls',ready?'Choose with the green groove.':'Play with mouse or keyboard.',[{title:'Got it',click:closeOverlay,primary:true}]);
 const lesson=document.createElement('div');lesson.className='bz-sport-lesson bowl-lesson';
 const steps=ready?[
  ['twist','Seated twist','Blue up. Twist to aim & set power. Tap green to lock and bowl.','<b>↶</b><i class="bz-sport-ball blue"></i><b>↷</b>'],
  ['roll','Floor roll','Clear a flat floor. Never roll toward fragile objects.','<i class="bz-sport-ball"></i><b>→</b><i class="bz-sport-lane"></i>'],
  ['toss','Gentle toss','Toss gently upward.','<i class="bz-sport-ball"></i><b>↕</b>']
 ]:[
  ['aim','Aim','Click the lane or use the direction slider.','<b class="bz-sport-keycap">←</b><b class="bz-sport-keycap">→</b>'],
  ['power','Power','Move the power slider.','<i class="bz-sport-meter"></i>'],
  ['bowl','Bowl!','Click Bowl or press Enter.','<b class="bz-sport-keycap">Enter</b>']
 ];
 for(const [kind,title,detail,art] of steps){
  const row=document.createElement('div'),visual=document.createElement('div'),strong=document.createElement('strong'),copy=document.createElement('span');row.dataset.guide=kind;visual.className='bz-sport-visual';visual.setAttribute('aria-hidden','true');visual.innerHTML=art;strong.textContent=title;copy.textContent=detail;row.append(visual,strong,copy);lesson.append(row);
 }
 const body=$('bowlOverlayBody');body.insertBefore(lesson,body.querySelector('.bowl-dialog-actions'));if(ready){
  for(const row of lesson.children){const host=row.querySelector('.bz-sport-visual');window.BallZLiveCoach?.show(host,row.dataset.guide,{session:lesson,valid:()=>lesson.isConnected&&!overlay.hidden&&ready});}
  controls.navigation();
 }
}
function scoreTable(target){const wrap=document.createElement('div');wrap.className='bowl-score-table';const table=document.createElement('table'),head=document.createElement('tr');for(const title of ['Player',...Array.from({length:config.frames},(_,i)=>String(i+1)),'Total']){const c=document.createElement('th');c.textContent=title;head.append(c)}table.append(head);for(let pi=0;pi<match.players.length;pi++){const p=match.players[pi],tr=document.createElement('tr');const n=document.createElement('th');n.textContent=p.name||'Player '+(pi+1);tr.append(n);for(let i=0;i<config.frames;i++){const td=document.createElement('td');const r=document.createElement('span'),s=document.createElement('small');r.textContent=frameText(p.frames[i]);const sc=match.scoreFrame(pi,i);s.textContent=sc===null?'':String(sc);td.append(r,s);tr.append(td)}const score=document.createElement('th');score.textContent=p.total;tr.append(score);table.append(tr)}wrap.append(table);target.insertBefore(wrap,target.querySelector('.bowl-dialog-actions'));}
function summary(){const oldBest=personalBest();setState('summary');$('bowlCommand').hidden=true;clearBanner();const ordered=[...match.players].sort((a,b)=>b.total-a.total);let title=config.players>1?ordered[0].name+' wins!':'Game complete!';if(config.players>1&&ordered[0].total===ordered[1].total)title='It’s a tie!';const solo=config.players===1,record=solo&&ordered[0].total>oldBest;if(record)write(bestKey(),ordered[0].total);showOverlay(title,solo?'Final score: '+ordered[0].total+(record?' · New personal best!':oldBest?' · Best '+oldBest:''):'Final scores',[{title:'Play again',click:()=>newMatch(true),primary:true},{title:'Choose alley',click:()=>showSetup('alley')},{title:'Home',click:goHome}]);const body=$('bowlOverlayBody');if(solo){const score=body.querySelector('p');if(score){score.className='bowl-result-score';score.textContent=String(ordered[0].total);score.setAttribute('aria-label','Final score '+ordered[0].total)}if(record){const bestLabel=document.createElement('p');bestLabel.className='bowl-result-record';bestLabel.textContent='New best!';body.insertBefore(bestLabel,body.querySelector('.bowl-dialog-actions'))}const details=document.createElement('details');details.className='bz-grownup-tools bowl-result-details';const caption=document.createElement('summary');caption.textContent='Scorecard';details.append(caption);body.append(details);scoreTable(body);const card=body.querySelector('.bowl-score-table');if(card)details.append(card)}else scoreTable(body);if(physical())window.BallZVoice?.speak(record?'New high score.':config.players>1?'You win.':'Well played.',{channel:'bowling',priority:3,volume:.65,valid:()=>visible&&!document.hidden});if(ready&&physical())controls.navigation();}
function pauseGame(message='',cause='manual'){if(state==='setup'||state==='summary')return;window.BallZVoice?.stop('bowling');if(state!=='paused'){if(physical())bowlLog('pause',cause,controls?.snapshot?.()||{});pausedFrom=state;}setState('paused');$('bowlCommand').hidden=true;clearBanner();controls.stop();silence();showOverlay(message||'Paused',message?(physical()&&!ready?'Connect your ball':''):' ',[
 {title:physical()&&!ready?'Connect ball':'Resume',click:resumeGame,primary:true},{title:'Restart round',click:()=>showOverlay('Start over?','This will replace the current round.',[{title:'Keep playing',click:()=>pauseGame(),primary:true},{title:'Restart',click:()=>newMatch(true)}])},{title:'Home',click:goHome}]);if(physical()&&!ready)window.BallZPlatform?.bindRecovery(buttons()[0]);if(ready&&physical())controls.navigation();}
function resumeGame(){if(state!=='paused')return;if(physical()&&!ready){$('connect')?.click();return}closeOverlay();if(pausedFrom==='rolling'){setState('rolling');last=performance.now();frameTime=0;controls.observeRecovery?.();showDeliveryPrompt();}else if(pausedFrom==='result'){setState('result');controls.observeRecovery?.();showDeliveryPrompt();wait=performance.now()+500;}else if(pausedFrom==='handoff'){setState('result');advance()}else beginShot(false);}
function openScores(origin='game'){if(!match)return;if(origin==='game'){if(state==='rolling'||state==='result')return;pauseGame();}showOverlay('Scorecard','',[{title:'Back to menu',click:()=>pauseGame(),primary:true}]);scoreTable($('bowlOverlayBody'));}
function goHome(){window.BallZVoice?.stop('bowling');if(typeof showPage==='function')showPage('home');else location.hash='#home'}
const directMenu=window.BallZDirectMenu;
directMenu?.register('bowling',()=>{
 if(!visible||!ready||overlay.hidden)return null;
 const list=buttons(),title=$('bowlOverlayBody').querySelector('h2')?.textContent||'';
 if(state==='handoff'||state==='setup'&&title==='Ball2 controls')return {key:title,kind:'short',items:directMenu.build(list).map(x=>({...x,color:/^(Ready|Got it)$/.test(x.label)?'green':'red'}))};
 if(state==='setup'&&title==='Start a new round?')return {key:title,kind:'confirm',items:directMenu.build(list)};
 if(!['paused','summary'].includes(state))return null;
 return {key:title,kind:state==='summary'?'results':title==='Start over?'?'confirm':'pause',items:directMenu.build(list).map(x=>({...x,nativeConfirm:x.label==='Restart round'}))};
});
function action(a,source='ball'){if(!visible)return;if(!overlay.hidden||state==='setup'||state==='summary'||state==='handoff'){
 if(a==='menu'&&source==='ball')return;
 if(a==='back'||a==='menu'){if(directMenu?.cancel('bowling'))return;if(state==='paused'){const title=$('bowlOverlayBody').querySelector('h2')?.textContent;if(title==='Start over?'||title==='Scorecard')pauseGame();else resumeGame();}else if(state==='setup')backSetup();else if(state==='handoff')pauseGame();else goHome();return}
 if(directMenu?.dispatch('bowling',a,source))return;
 const list=buttons();if(a==='left'||a==='right'){directMenu?.cancelSelection?.('bowling');const old=focus;focus=clamp(focus+(a==='right'?1:-1),0,Math.max(0,list.length-1));highlight();if(old!==focus)window.BallZConsoleTone?.(a);}else if(a==='select'){const b=list[focus];if(b)directMenu?.select?.(b,undefined,'bowling')??b.click();}return;}
 if(a==='back'){pauseGame();return}if(state==='aim'&&!physical()){if(a==='left'||a==='right')moveAim(a==='right'?.003:-.003);else if(a==='select')launch();}
}
function moveAim(d){aim=clamp(aim+d,-.04,.04);$('bowlAimInput').value=Math.round(aim*1000);if(physical())controls.setAim?.(aim)}
function tick(t){if(!visible){loop=0;return}loop=requestAnimationFrame(tick);const dt=last?Math.min(.25,(t-last)/1000):.016;last=t;
 if(state==='rolling'){
  const pace=lane.ball.z<14&&!lane.gutter?clamp(5.2/Math.max(1,lane.ball.vz),1,1.65):1;
  lane.step(Math.min(.25,dt*pace));frameTime+=dt;let strongest=0,contacts=0,pinfall=false;
  for(const e of lane.drainEvents()){if(e.type==='impact'){strongest=Math.max(strongest,e.strength||.2);contacts++;}if(e.type==='pinfall')pinfall=true;if(e.type==='gutter')tone('gutter');}
  if(strongest>0&&t-impactAt>32){tone('impact',Math.min(1,strongest+Math.min(3,contacts-1)*.06));impactAt=t;}
  if(pinfall||shotDown!==shotStartPins-lane.pins.filter(p=>p.standing).length)renderPins();
  if(lane.done)finishedShot();
 }
 if(state==='result'&&t>wait)advance();
 if(physical()&&state==='aim'&&ready){const fault=controls.health?.(t);if(fault)pauseGame('Ball signal paused',fault);}
 try{if(state!=='setup')scene.render({ball:lane.ball,pins:lane.pins,aim:state==='aim'?shotAngle(aim):aim,position,phase:state,dt,cameraTime:frameTime})}catch(e){if(!stage.dataset.renderError){stage.dataset.renderError='true';console.error('Bowling scene',e);}}
}
function enter(previous,current){if(current==='bowling'){if(!init())return;visible=true;ready=window.BallZConnectionUX?.snapshot()?.ready??(typeof phase!=='undefined'&&phase==='ready');last=0;setTheme(config.theme);if(previous!==current){showSetup();}if(!loop)loop=requestAnimationFrame(tick);}
 else if(previous==='bowling'){visible=false;resumePending=false;controls?.stop();silence();if(loop)cancelAnimationFrame(loop);loop=0;overlay.hidden=true;clearBanner();}}
function phaseChange(p){ready=p==='ready';if(!visible||!controls)return;if(!ready&&physical()&&match){if(['rolling','result'].includes(state)){controls.connectionInterrupted?.();bowlLog('deferred','connection');return;}if(['aim','handoff'].includes(state)){pauseGame('Ball disconnected','connection');return;}}if(state==='setup'){$('bowlConnect').hidden=ready||!navigator.bluetooth;if(ready&&resumePending){restore();return}if(window.BallZDevDemo===false){showSetup(step);return}if(ready){controls.navigation();renderSetupKey();}else{controls.stop();renderSetupKey();}}else if(state==='paused'&&physical()){const title=$('bowlOverlayBody').querySelector('h2')?.textContent;if(title!=='Start over?'&&title!=='Scorecard')pauseGame(ready?'':'Ball disconnected');if(ready)controls.navigation();}}
function sample(a,g,q,dt){if(!visible||!ready||!controls||document.hidden)return;if(state==='setup'||physical())controls.sample(a,g,q,dt)}
function startDemo(){if(window.BallZDevDemo===false)return;if(!visible||!init())return;if(savedRoundValid(read(STORE,null))){restore();return}config={...config,theme:'club',players:1,frames:3,mode:'demo',space:'compact'};newMatch()}
$('bowlConnect').onclick=()=>{goHome();$('connect')?.click()};$('bowlBack').onclick=backSetup;$('bowlSetupHelp').onclick=openHelp;$('bowlMenuBtn').onclick=()=>pauseGame();$('bowlScoreBtn').onclick=()=>openScores();$('bowlLaunch').onclick=()=>launch();$('bowlAimInput').oninput=e=>{if(state==='aim'&&!physical())aim=Number(e.target.value)/1000;};$('bowlPowerInput').oninput=e=>{if(state==='aim'&&!physical()){power=Number(e.target.value);updateMeter()}};
function pointAim(e){if(!visible||state!=='aim'||physical()||!overlay.hidden||!scene?.aimFromViewport)return;const rect=canvas.getBoundingClientRect();if(rect.width<=0||rect.height<=0)return;const a=scene.aimFromViewport((e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height,position);if(Number.isFinite(a)){aim=clamp(a,-.04,.04);$('bowlAimInput').value=Math.round(aim*1000);}}
canvas.addEventListener('pointerdown',e=>{if(state==='aim'&&!physical()&&overlay.hidden){dragAim=true;canvas.setPointerCapture?.(e.pointerId);pointAim(e);}});
canvas.addEventListener('pointermove',e=>{if(dragAim)pointAim(e);});
for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{dragAim=false});
window.addEventListener('keydown',e=>{if(!visible||e.repeat||['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName))return;if(e.key==='Escape'){e.preventDefault();if(!overlay.hidden&&(state==='setup'||state==='paused')){if(state==='paused')resumeGame();else closeOverlay()}else if(state==='setup')backSetup();else pauseGame();return}if(e.target?.tagName==='BUTTON'&&['Enter',' '].includes(e.key)&&state==='aim'&&overlay.hidden)return;if(['ArrowLeft','ArrowRight','Enter',' '].includes(e.key)){e.preventDefault();action(e.key==='ArrowLeft'?'left':e.key==='ArrowRight'?'right':'select','keyboard')}});
document.addEventListener('visibilitychange',()=>{if(!visible)return;if(document.hidden){controls?.stop();silence();if(['aim','rolling','result','handoff'].includes(state))pauseGame('','tab-hidden')}else if(ready&&state==='setup')controls?.navigation()});
window.BallZBowlingEntry={diagnostics:()=>({events:bowlEvents.slice(),controller:controls?.snapshot?.()}),page:enter,phase:phaseChange,sample,action,startDemo,openSetup:()=>showSetup(),get state(){return state},get active(){return visible},get setup(){return state==='setup'},resumeSaved:restore,discardSaved:()=>{write(STORE,null);match=null;saved=null;resumePending=false;},get hasSaved(){const s=read(STORE,null);return savedRoundValid(s)&&(window.BallZDevDemo!==false||s.config.mode!=='demo')}};
})();


