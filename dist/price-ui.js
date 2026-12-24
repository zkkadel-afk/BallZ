/* BallZ Price This: original product-pricing party and solo modes.
   Ball modes are scoped to this page and never control other pages. */
const PEngine=BallZInternet,PGame=PriceGame;
const priceInput=new PEngine.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector,menuShake:true});
let priceSession=null,priceFeed=null,pricePhysical=false,pricePaused=false,priceLoading=false,pricePhaseValue='disconnected',priceToken=0,priceLastSample=0,priceCooldown=0,priceGuess=500,priceFine=false,priceRunId='',priceEvents=[],priceDialAngle=0,priceRenderKey='',priceFinishedSaved=false,priceMode='party',priceLength='quick',priceMenuMode='',priceEndedEarly=false,priceMarkedRound=-1,priceTVActive=false,priceEnteredFullscreen=false;
let priceDialAccum=0;
let priceMediaGate=null,priceBonusMediaGate=null,priceDailyAlternate=false,priceFailedPhotos=new Set(),priceFinishMessage='',priceFinishCelebration='';
const priceClock=new PGame.TurnClock();let priceAwaitingPass=false,priceClockReadyAt=0,priceClockSecond=null,priceClockNotice='',priceHandoffFrom=-1;
const priceBonusClock=new PGame.TurnClock();let priceBonus=null,priceBonusRounds=[],priceBonusCards=[],priceBonusOwner='',priceBonusSource='',priceBonusScreen='',priceBonusUsed=false,priceBonusPauseMode='',priceBonusPauseMessage='',priceBonusReadyAt=0,priceBonusSecond=null,priceBonusChoiceAt=0;
const priceText=(id,t)=>{const e=$(id);if(e.textContent!==String(t))e.textContent=String(t)};
const priceMoney=v=>PGame.dollars(Math.round(v));
const pricePrefs=PEngine.safeGet('ballz-price-prefs-v1')||{};
$('priceReverse').checked=!!pricePrefs.reverse;
const priceAudio=new BallZAudio.ShowAudio({volume:Number.isFinite(pricePrefs.volume)?pricePrefs.volume:.42,muted:!!pricePrefs.muted,music:pricePrefs.music!==false});
$('priceMusic').checked=priceAudio.musicEnabled;$('priceVolume').value=String(Math.round(priceAudio.volume*100));
function priceMusicMix(){const music=globalThis.BallZArcadeMusic;if(!music?.ownsGameMusic)return;priceAudio.setExternalMusic(true);music.setGameMix('price',{enabled:priceAudio.musicEnabled&&!priceAudio.muted&&priceAudio.volume>0,gain:priceAudio.volume/.42});}
function priceSoundUI(){priceMusicMix();const silent=priceAudio.muted||priceAudio.silent||priceAudio.volume===0;priceText('priceMute',silent?'Unmute':'Mute');$('priceMute').setAttribute('aria-pressed',String(silent));priceText('priceVolumeLabel',Math.round(priceAudio.volume*100)+'%');}
function priceSavePrefs(){PEngine.safeSet('ballz-price-prefs-v1',{reverse:$('priceReverse').checked,volume:priceAudio.volume,muted:priceAudio.muted,music:priceAudio.musicEnabled});priceSoundUI();}
$('priceReverse').onchange=priceSavePrefs;
$('priceMusic').onchange=()=>{priceAudio.configure({music:$('priceMusic').checked});priceSavePrefs();};
$('priceVolume').oninput=()=>{priceAudio.configure({volume:Number($('priceVolume').value)/100,muted:false});priceSavePrefs();};
$('priceMute').onclick=()=>{priceAudio.unlock();const silent=priceAudio.muted||priceAudio.silent||priceAudio.volume===0;const volume=silent&&priceAudio.volume===0?.42:priceAudio.volume;if(silent)globalThis.BallZMasterSound?.setMuted(false);priceAudio.configure({muted:!silent,volume});$('priceVolume').value=String(Math.round(volume*100));priceSavePrefs();};
priceSoundUI();
document.addEventListener('DOMContentLoaded',priceMusicMix,{once:true});
globalThis.BallZMasterSound?.subscribe(()=>priceSoundUI());
const priceSeenKey=provider=>'ballz-price-seen-v2:'+provider;
// Local main-round checkpoint; never persist the live sensor pipeline or photo DOM.
function priceSaveValid(v){
 const s=v?.session,rounds=s?.rounds,ps=s?.players;
 const roundOk=r=>['dial','duel','basket','prediction'].includes(r?.type)&&Array.isArray(r.items)&&r.items.length>=1&&r.items.length<=2&&r.items.every(p=>typeof p?.id==='string'&&typeof p.name==='string'&&Number.isSafeInteger(p.cents)&&p.cents>0);
 return !!(v&&typeof v.runId==='string'&&['party','daily','family'].includes(v.mode)&&['quick','standard','long'].includes(v.length)&&typeof v.physical==='boolean'&&
 Array.isArray(rounds)&&rounds.length>0&&rounds.length<=60&&rounds.every(roundOk)&&
 Array.isArray(ps)&&ps.length>=1&&ps.length<=4&&ps.every(p=>typeof p.name==='string'&&Number.isFinite(p.score)&&p.score>=0)&&
 Number.isInteger(s.index)&&s.index>=0&&s.index<rounds.length&&Number.isInteger(s.turn)&&s.turn>=0&&s.turn<ps.length&&
 (ps.length===1?['answer','reveal'].includes(s.state):['estimate','predict','reveal'].includes(s.state)&&Number.isInteger(s.estimator)&&s.estimator>=0&&s.estimator<ps.length&&(s.state==='estimate'||Number.isFinite(s.estimate)))&&
 Array.isArray(s.answers)&&s.answers.length<=ps.length&&Array.isArray(s.history)&&s.history.length===s.index+(s.state==='reveal'?1:0)&&s.history.every(h=>roundOk(h.round)&&Array.isArray(h.answers)&&h.answers.length===ps.length&&h.answers.every(a=>Number.isFinite(a.points)&&Number.isInteger(a.player)&&a.player>=0&&a.player<ps.length))&&
 Number.isFinite(v.guess)&&v.guess>=0&&v.guess<=100000&&Number.isFinite(v.remaining)&&v.remaining>=0&&v.remaining<=15000&&Array.isArray(v.bonusRounds)&&v.bonusRounds.every(roundOk));
}
const priceStore=globalThis.BallZPlatform?.createStore('price',{validate:priceSaveValid});
let priceRestoring=false,priceSavedAt=-Infinity;
function priceCheckpoint(){
 if(!priceStore||priceRestoring||!priceSession||priceSession.state==='finished')return;
 const s=priceSession;
 const remaining=Math.max(0,priceClock.remaining-(priceClock.last===null?0:Math.max(0,performance.now()-priceClock.last)));
 priceStore.write({runId:priceRunId,mode:priceMode,length:priceLength,physical:pricePhysical,quickDemo:priceQuickDemoActive,guess:priceGuess,fine:priceFine,angle:priceDialAngle,
  remaining,awaiting:priceAwaitingPass,handoffFrom:priceHandoffFrom,notice:priceClockNotice,bonusRounds:priceBonusRounds,alternate:priceDailyAlternate,session:{rounds:s.rounds,players:s.players,index:s.index,turn:s.turn,answers:s.answers,history:s.history,state:s.state,estimator:s.estimator,estimate:s.estimate}});
}
function priceRestoreCheckpoint(){
 if(priceSession||!priceStore)return false;const v=priceStore.read();if(!v||(!v.physical&&globalThis.BallZDevDemo===false))return false;priceRestoring=true;
 try{
  const s=v.session,names=s.players.map(p=>p.name);
  priceSession=names.length>1?new PEngine.PredictionSession(s.rounds,names,{answerValue:r=>r.items[0].cents,scoreEstimate:PGame.scoreGuess,scorePrediction:PGame.PREDICTION_POINTS}):new PEngine.ConnectedSession(s.rounds,names);
  for(const k of ['players','index','turn','answers','history','state','estimator','estimate'])if(k in s)priceSession[k]=s[k];
  priceFeed=PriceData.registry.snapshot('retail');priceRunId=v.runId;priceMode=v.mode;priceLength=v.length;pricePhysical=v.physical;priceQuickDemoActive=!!v.quickDemo;priceBonusRounds=v.bonusRounds;priceDailyAlternate=!!v.alternate;
  pricePhotos=new Map();priceFailedPhotos=new Set();priceMediaGate=null;priceEvents=[];priceFinishedSaved=false;priceEndedEarly=false;priceMarkedRound=-1;priceRenderKey='';priceClock.reset();priceClockNotice=v.notice||'';priceAwaitingPass=!!v.awaiting;priceHandoffFrom=v.handoffFrom??-1;
  priceGuess=v.guess;priceFine=!!v.fine;priceDialAngle=Number(v.angle)||0;pricePaused=true;
  $('priceLobby').hidden=true;$('priceFinish').hidden=true;$('pricePlay').hidden=false;$('priceResume').hidden=false;$('priceMenuHint').hidden=!pricePhysical;
  priceControlLabels(pricePhysical);priceText('priceEditionStatus',priceModeLabel(priceMode));priceText('priceFine',priceFineLabel());priceText('priceGuess',priceMoney(priceGuess));$('priceDialRing').style.transform='rotate('+priceDialAngle+'deg)';
  priceRender(true);priceClock.remaining=Math.min(priceClock.duration,v.remaining);priceClock.last=null;priceDisplayClock();priceInput.stop();priceAudio.setScene('off');
  priceText('priceMotionState','Your game is saved. Continue when ready.');priceButtons();return true;
 }catch(e){priceSession=null;priceStore.clear();$('priceLobby').hidden=false;$('pricePlay').hidden=true;$('priceFinish').hidden=true;console.warn('Price save could not be restored',e);return false}
 finally{priceRestoring=false}
}
globalThis.BallZPlatform?.register('price',{checkpoint:priceCheckpoint,
 resumeLabel:()=>{const active=priceSession&&(priceSession.state!=='finished'||['ready','playing'].includes(priceBonusScreen));const saved=!priceSession&&priceStore?.read();return active&&(globalThis.BallZDevDemo!==false||pricePhysical)||saved&&(globalThis.BallZDevDemo!==false||saved.physical)?'Continue game':null;},
 continueGame:()=>{const b=$(['ready','playing'].includes(priceBonusScreen)?'priceBonusResume':'priceResume');if(b&&!b.hidden&&!b.disabled)b.click();},
 newGame:priceReset,
 prepareFresh:()=>{if(priceSession?.state==='finished')priceReset();}
});

function priceControlLabels(physical){
 const labels={pricePassGo:physical?'Tap green when ready':'Ready',priceContinueHint:'Keep playing',priceConfirmHint:'Confirm choice',priceCancelHint:'Keep your game',priceAimInstruction:physical?'Twist':'← → Change',priceGrip:physical?'Each click is a new price.':'Use the arrow keys or − / + to move one price at a time.',priceLockLabel:physical?'Tap green to lock':'Lock guess · Enter',priceDuelRedHint:physical?'Tap red':'R',priceDuelBlueHint:physical?'Tap blue':'B',pricePredictRedHint:physical?'Tap red':'R',pricePredictBlueHint:physical?'Tap blue':'B',priceBonusRedHint:physical?'Tap red':'R',priceBonusBlueHint:physical?'Tap blue':'B',priceBonusEnter:'Play bonus',priceBonusStart:physical?'Tap green to start':'Start',priceBonusBack:physical?'Tap red to go back':'Back',priceBonusDone:physical?'Tap green to return to scores':'Back to scores',priceBonusPause:physical?'Pause · Tap blue twice':'Pause · Esc'};
 for(const [id,label] of Object.entries(labels))if($(id))priceText(id,label);
}
function priceModeChoice(){const v=$('priceEdition').value;return v==='daily'?'daily':v==='family'?'family':'party';}
function priceModeLabel(choice){return choice==='daily'?'Daily':choice==='family'?'Family':'Quick';}
function priceLobbyInfo(){const count=Number($('pricePeople').value)||2;for(const option of $('priceLength').options){const label={quick:'Quick',standard:'Standard',long:'Long'}[option.value];option.textContent=label+' · '+PGame.roundCount(count,option.value)+' rounds';}const choice=priceModeChoice(),total=PriceData.seed.length;priceText('pricePackStatus',choice==='daily'?'Same challenge today for this format · '+total+' products in the catalogue':total+' real-priced products · '+(choice==='family'?'15s dial / basket · 8s prediction · 6s duel':'shuffled each game'));if(!priceSession)priceText('priceEditionStatus',priceModeLabel(choice));}
$('pricePeople').onchange=$('priceEdition').onchange=priceLobbyInfo;priceLobbyInfo();
function priceEventsLog(action,detail='',actor=priceSession?.turn??0){priceEvents.push({time:new Date().toISOString(),action,detail,round:priceSession?.index??0,player:actor});if(priceEvents.length>300)priceEvents.shift()}
function priceDialActive(){return !!priceSession&&['estimate','answer'].includes(priceSession.state)&&priceSession.current?.type!=='duel';}
function priceContextHint(){const s=priceSession;if(!s||pricePaused)return;const text=priceAwaitingPass?'Pass the ball, then tap green when ready.':s.state==='reveal'?(pricePhysical?'Tap green for the next round.':'Enter for the next round.'):s.state==='predict'?(pricePhysical?'Red = lower · blue = higher.':'R = lower · B = higher.'):s.current?.type==='duel'?(pricePhysical?'Tap the color of the more expensive item.':'Choose the more expensive item · R / B.'):priceFine?'Fine tune · one dollar at a time.':pricePhysical?'Twist the ball · each click is a new price.':'← → change the price · Enter locks.';priceText('priceMotionState',text);if(pricePhysical&&priceDialActive()&&!priceAwaitingPass)priceText('priceGrip',priceFine?'Fine tune · one dollar per click.':'Each click is a new price.');}
function priceFineLabel(){$('priceFine').setAttribute('aria-pressed',String(priceFine));$('priceDialPanel').dataset.fine=String(priceFine);return (pricePhysical?'Tap red · ':'')+'Fine: '+(priceFine?'on':'off');}
function priceResetDial(){priceGuess=PGame.LADDER_START;priceFine=false;priceDialAngle=0;priceDialAccum=0;priceText('priceFine',priceFineLabel());priceText('priceGuess',priceMoney(priceGuess));$('priceDialRing').style.transform='rotate(0deg)';priceTagRender();}
// The price tag shows the current rung with its neighbours, and the gauge needle
// sits on a log scale from $1 to $500, so each click visibly moves something.
function priceTagRender(bump=0){
 const fine=priceFine,prev=fine?PGame.fineStep(priceGuess,-1):PGame.ladderStep(priceGuess,-1),next=fine?PGame.fineStep(priceGuess,1):PGame.ladderStep(priceGuess,1);
 priceText('priceGuessPrev',prev<priceGuess?priceMoney(prev):'');priceText('priceGuessNext',next>priceGuess?priceMoney(next):'');
 const lo=Math.log(PGame.LADDER[0]),hi=Math.log(PGame.LADDER.at(-1)),pos=PEngine.clamp((Math.log(Math.max(1,priceGuess))-lo)/(hi-lo),0,1);
 $('priceDialPanel').style.setProperty('--gauge',pos.toFixed(4));
 if(bump){const tag=$('priceTag');tag.dataset.bump=bump>0?'up':'down';if(tag.classList){tag.classList.remove('bump');void tag.offsetWidth;tag.classList.add('bump');}}
}
function priceReadyInput(){if(pricePhysical&&!pricePaused&&pricePhaseValue==='ready'&&page==='price'){priceInput.start();priceLastSample=performance.now();priceCooldown=performance.now()+650;}}
function pricePause(message){if(!priceSession||priceSession.state==='finished')return;pricePaused=true;priceSuspendClock();if(priceMenuMode)priceCloseMenu(false);priceInput.stop();priceAudio.setScene('off');priceText('priceMotionState',message);$('priceResume').hidden=false; $('priceResume').disabled=pricePhysical&&pricePhaseValue!=='ready';priceButtons();priceCheckpoint();}
function priceButtons(){
 $('priceTVConnect').hidden=!['disconnected','error'].includes(pricePhaseValue);
 $('priceStartBall').disabled=priceLoading||pricePhaseValue!=='ready';
 $('priceStartDemo').disabled=priceLoading;
 $('priceStartBall').hidden=pricePhaseValue!=='ready';
 $('priceStartDemo').hidden=globalThis.BallZDevDemo===false||['ready','connecting','reconnecting','calibrating'].includes(pricePhaseValue);
 priceText('priceLobbyIntro',pricePhaseValue==='ready'?'Your ball is ready. Let’s play.':globalThis.BallZDevDemo===false?'Connect your ball to play.':'Connect the ball to play, or try without a ball.');
 $('priceResume').disabled=pricePhysical&&pricePhaseValue!=='ready';
 priceText('priceResume',!pricePhysical?'Continue':pricePhaseValue==='ready'?'Tap blue to resume':'Reconnect ball to resume');if($('priceResume').dataset)$('priceResume').dataset.bzNativeBlue=String(pricePhysical&&pricePhaseValue==='ready');
 if($('priceReconnect')){$('priceReconnect').hidden=!pricePhysical||!pricePaused||pricePhaseValue==='ready'||pricePhaseValue==='calibrating';if(globalThis.BallZPlatform?.bindRecovery)globalThis.BallZPlatform.bindRecovery($('priceReconnect'));else $('priceReconnect').disabled=false;}
 const blocked=pricePaused,waiting=priceClock.duration>0&&priceClock.last===null;
 for(const id of ['priceLock','priceChooseRed','priceChooseBlue','pricePredictHigher','pricePredictLower','priceMinus','pricePlus','priceFine'])$(id).disabled=blocked||waiting||priceAwaitingPass;
 for(const id of ['priceNext','pricePassGo'])$(id).disabled=blocked;
 for(const id of ['priceRetryPass','priceRetryPrediction'])$(id).disabled=blocked||!!priceMenuMode||!priceCanRetry();
 priceText('priceConnection',pricePhaseValue==='ready'?'Ball connected':pricePhaseValue==='connecting'||pricePhaseValue==='reconnecting'?'Connecting ball…':pricePhaseValue==='calibrating'?'Matching your ball…':'Ball disconnected');if(pricePhysical&&pricePaused&&pricePhaseValue==='ready')priceText('priceMotionState','Welcome back! Your game is safe. Resume when ready.');
 priceBonusButtons();
}
function pricePhase(p){pricePhaseValue=p;if(pricePhysical&&priceSession?.state==='finished'){if(p!=='ready'){if(priceBonusScreen==='ready'||priceBonusScreen==='playing')priceBonusPause('Ball disconnected. Connect and resume.','signal');else{priceInput.stop();priceAudio.setScene('off');}}else if(page==='price'&&!priceBonusPauseMode){priceReadyInput();priceCooldown=performance.now()+650;}}else if(p!=='ready'&&pricePhysical&&priceSession)pricePause('Ball connection paused. Connect, then resume this round.');priceButtons()}
function pricePage(old,p){
 if(old==='price'&&p!=='price'){priceSuspendClock();if(priceBonusScreen==='ready'||priceBonusScreen==='playing')priceBonusPause('Bonus paused. Resume when you return.','page');priceCloseMenu(false);document.body.classList.remove('price-active','price-physical','price-route');if(priceTVActive)priceToggleTV();priceToken++;priceLoading=false;priceInput.stop();priceAudio.setScene('off');if(priceSession&&priceSession.state!=='finished')pricePause('Game paused. Resume when you return.');priceCheckpoint();}
 if(p==='price'){if(!priceSession)priceRestoreCheckpoint();priceLobbyInfo();document.body.classList.add('price-route');document.body.classList.toggle('price-active',!!priceSession&&(priceSession.state!=='finished'||!!priceBonusScreen));document.body.classList.toggle('price-physical',pricePhysical);priceLobbyPhotos();if(priceBonusScreen){if(!priceBonusPauseMode)priceAudio.setScene(priceBonusScreen==='playing'?'play':'finish');if(pricePhysical&&!priceBonusPauseMode&&pricePhaseValue==='ready')priceReadyInput();}else if(priceSession&&!pricePaused){priceAudio.setScene(priceSession.state==='finished'?'finish':priceSession.state==='reveal'?'reveal':'play');if(priceSession.state==='finished'&&pricePhysical&&pricePhaseValue==='ready')priceReadyInput();}if(typeof remoteOn!=='undefined'&&remoteOn)remoteStop('Remote mode turned off for Price This.');priceButtons();}
}
// Load the exact image elements before the game starts. A failed photo never
// enters a playable round, and a loaded element is reused without a new request.
let pricePhotos=new Map();
function priceLoadPhoto(item){
 if(typeof Image!=='function')return Promise.resolve(null); // non-browser unit tests
 return new Promise(resolve=>{
  const img=new Image();let finished=false;
  const done=ok=>{if(finished)return;finished=true;clearTimeout(timer);img.onload=img.onerror=null;resolve(ok&&img.naturalWidth>0?img:false);};
  const timer=setTimeout(()=>done(false),3500);
  img.alt=item.name;img.referrerPolicy='no-referrer';img.decoding='async';img.onload=()=>{if(typeof img.decode==='function'){img.decode().then(()=>done(true),()=>done(false));}else done(true);};img.onerror=()=>done(false);img.src=item.imageUrl;
 });
}
async function pricePhotoPlan(items,key,players,opts,token){
 const photos=new Map(),failed=new Set();
 for(let attempt=0;attempt<7;attempt++){
  if(token!==priceToken||page!=='price')throw Error('Game setup cancelled.');
  const pool=items.filter(p=>p.imageUrl&&!failed.has(p.id));
  const rr=players>1?PGame.partyRounds(pool,key,players,opts):PGame.rounds(pool,key,opts);
  const main=rr.flatMap(r=>r.items),bonus=PGame.bonusRounds(pool,key+':bonus',main.map(p=>p.id));
  const selected=[...new Map([...main,...bonus.flatMap(r=>r.items)].map(p=>[p.id,p])).values()];
  priceText('priceLobbyStatus','Checking product photos…');
  await Promise.all(selected.filter(p=>!photos.has(p.id)).map(async p=>{const img=await priceLoadPhoto(p);if(img===false)failed.add(p.id);else photos.set(p.id,img);}));
  if(selected.every(p=>photos.has(p.id)))return {rr,bonus,photos,failed};
 }
 throw Error('Not enough product photos loaded. Please try again.');
}
// A quick guest demo uses the shortest existing solo format. It does not
// write to the lobby selectors or overwrite a guest's saved party choices.
let priceQuickDemoActive=false;
function priceQuickDemoAvailable(){
 const start=$('priceStartDemo');
 return !priceSession&&!priceStore?.has()&&!priceLoading&&!$('priceLobby').hidden&&['disconnected','error'].includes(pricePhaseValue)&&!!start&&!start.hidden&&!start.disabled;
}
function priceQuickDemoStart(){
 if(page!=='price'||!priceQuickDemoAvailable())return false;
 priceStart(false,true);return true;
}
function priceResumeLabel(){
 if(!priceSession)return priceStore?.has()?'Continue game':null;
 if(['ready','playing'].includes(priceBonusScreen))return 'Continue bonus';
 return priceSession.state==='finished'?'View results':'Continue game';
}
globalThis.BallZQuickPriceDemo={available:priceQuickDemoAvailable,start:priceQuickDemoStart,resumeLabel:priceResumeLabel,get pending(){return priceLoading&&priceQuickDemoActive;}};
async function priceStart(physical,quickDemo=false){
 if(priceLoading||physical&&pricePhaseValue!=='ready'||quickDemo&&physical)return;priceAudio.unlock();
 priceQuickDemoActive=!!quickDemo;
 const choice=quickDemo?'party':priceModeChoice(),players=quickDemo?1:Number($('pricePeople').value)||1,length=quickDemo?'quick':$('priceLength').value||'quick',token=++priceToken;priceLoading=true;priceButtons();
 priceText('priceLobbyStatus','Preparing the game…');let feed;
 try{
  feed=PriceData.registry.snapshot('retail');
  if(token!==priceToken||page!=='price')return;
  if(physical&&pricePhaseValue!=='ready')throw Error('Connect your ball again before starting.');
  const key=choice==='daily'?'retail-daily:'+PEngine.dayKey()+':'+players:choice+':'+Date.now()+':'+Math.random();
  const seen=choice==='daily'?[]:PEngine.safeGet(priceSeenKey(feed.provider))||[],opts={length,seen};const plan=await pricePhotoPlan(feed.items,key,players,opts,token);if(token!==priceToken||page!=='price')return;if(physical&&pricePhaseValue!=='ready')throw Error('Connect your ball again before starting.');const rr=plan.rr;
  priceSession=players>1?new PEngine.PredictionSession(rr,Array.from({length:players},(_,i)=>'Player '+(i+1)),{answerValue:r=>r.items[0].cents,scoreEstimate:PGame.scoreGuess,scorePrediction:PGame.PREDICTION_POINTS}):new PEngine.ConnectedSession(rr,['You']);
  priceClearBonus();pricePhotos=plan.photos;priceFailedPhotos=plan.failed;priceDailyAlternate=choice==='daily'&&plan.failed.size>0;priceMediaGate=null;priceFinishMessage='';priceFinishCelebration='';priceBonusRounds=plan.bonus;priceMode=choice;priceLength=length;priceMarkedRound=-1;priceEndedEarly=false;priceClock.reset();priceClockNotice='';priceAwaitingPass=false;priceHandoffFrom=-1;priceFeed=feed;pricePhysical=physical;document.body.classList.add('price-active');document.body.classList.toggle('price-physical',physical);pricePaused=false;priceEvents=[];priceRunId=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);priceFinishedSaved=false;priceRenderKey='';priceResetDial();
  $('priceLobby').hidden=true;$('priceFinish').hidden=true;$('pricePlay').hidden=false;$('priceResume').hidden=true;$('priceMenuHint').hidden=!physical;
  priceControlLabels(physical);priceText('priceEditionStatus',priceModeLabel(choice));priceText('priceMotionState',physical?'Blue side up for the dial. Pass the ball when prompted.':'Keyboard mode: left/right adjusts the guess; Enter locks; R/B chooses red/blue.');
  priceEventsLog('start',feed.kind);priceReadyInput();priceRender(true);priceAudio.cue('start');
 }catch(err){if(token===priceToken)priceText('priceLobbyStatus',err.message);}
 finally{if(token===priceToken){priceLoading=false;priceButtons()}}
}
function roundPointsAfter(i){const s=priceSession;return s?.state==='reveal'?(s.history.at(-1)?.answers||[]).filter(a=>a.player===i).reduce((t,a)=>t+a.points,0):0;}
function priceScoreList(target,final=false,bump=false){
 const root=$(target);root.replaceChildren();if(!priceSession)return;
 const roundPoints=i=>priceRevealPending&&!final&&priceSession.state==='reveal'?(priceSession.history.at(-1)?.answers||[]).filter(a=>a.player===i).reduce((t,a)=>t+a.points,0):0;
 priceSession.players.forEach((p,i)=>{
  const node=document.createElement('div');node.className=final?'price-result-line':'price-score-person'+(i===priceSession.turn&&priceSession.state!=='reveal'?' active':'')+(bump&&roundPointsAfter(i)>0?' bump':'');node.dataset.player=String(i+1);
  const name=document.createElement('span'),points=document.createElement('strong');name.textContent=p.name;
  // Solo engine scores immediately; hide any mid-round points until reveal.
  const hidden=priceSession.state!=='reveal'&&priceSession.state!=='finished'&&!(priceSession instanceof PEngine.PredictionSession)?priceSession.answers.filter(a=>a.player===i).reduce((t,a)=>t+a.points,0):0;
  points.textContent=(p.score-hidden-roundPoints(i)).toLocaleString();node.append(name,points);root.append(node);
 });
}
function pricePhotoPresentation(object,img){
 const ready=()=>{object.dataset.photoState='ready';};
 const loading=()=>{object.dataset.photoState='loading';};
 if(img.complete&&img.naturalWidth>0)ready();else{loading();img.addEventListener?.('load',ready,{once:true});img.addEventListener?.('error',()=>{object.dataset.photoState='unavailable';},{once:true});}
}
function priceProductImage(item){
 const object=document.createElement('div');object.className='price-object';
 const cached=pricePhotos.get(item.id);
 if(cached){object.append(cached);pricePhotoPresentation(object,cached);return object;}
 if(!item.imageUrl){object.hidden=true;return object;}
 const img=document.createElement('img');img.alt=item.name;img.referrerPolicy='no-referrer';img.decoding='async';
 img.onerror=()=>{object.dataset.failed='true';};object.append(img);pricePhotoPresentation(object,img);img.src=item.imageUrl;return object;
}
// Display-only grouping: never alter the catalog, answer, quantity, or source.
function priceDisplayTitle(name){
 const exact={
  'Cozypal Interactive IQ Level 2 Slow Feeding Dog Puzzle Toy':['Cozypal dog puzzle feeder','Interactive IQ · Level 2 · Slow feeding'],
  'Brita Water Filter 10-Cup Tahoe Water Pitcher Dispenser with Standard Water Filter':['Brita Tahoe 10-cup water pitcher','Standard water filter included'],
  'Arlo Essential Pan Tilt Indoor Security 2K App-Compatible Plug-in-Power Pet Camera':['Arlo Essential 2K indoor pet camera','Pan & tilt · Plug-in power · App-compatible'],
  'Earth Rated Thick Hypoallergenic 3-in-1 Lavender Scented Dog & Cat Grooming Wipes':['Earth Rated 3-in-1 pet grooming wipes','Thick · Hypoallergenic · Lavender · Dog & cat'],
  'VIVIPAL 3-in-1 Deshedding & Massaging Self-Cleaning Dog & Cat Hair Steam Brush':['VIVIPAL 3-in-1 pet steam brush','Deshedding · Massaging · Self-cleaning · Dog & cat'],
  'PETKIT Fresh Nano 15 Degree Adjustable Stainless Steel Elevated Dog & Cat Bowl':['PETKIT Fresh Nano elevated pet bowl','15-degree adjustable · Stainless steel · Dog & cat'],
  'Gourmia 6qt Digital Window Air Fryer with 12 Presets and Guided Cooking Black':['Gourmia 6qt digital window air fryer','12 presets · Guided cooking · Black'],
  'Cuisinart Classic 15pc White Triple Rivet Knife Block Set - C77WTR-15P2':['Cuisinart Classic 15pc knife block set','White triple rivet · C77WTR-15P2'],
  'Petdiary Quilted Water Resistant Hammock Dog & Cat Car Seat Cover':['Petdiary pet hammock car seat cover','Quilted · Water resistant · Dog & cat']
 };
 if(exact[name])return exact[name];
 if(name.length<=48)return [name,''];
 const split=name.match(/^(.{24,55}?)(\s+with\s+|\s+-\s+|,\s+)(.+)$/i);
 return split?[split[1],(split[2].trim().toLowerCase()==='with'?'with ':'')+split[3]]:[name,''];
}
function priceProductCard(item,i,round,reveal,existingImage){
 const box=document.createElement('div');box.className='price-product'+(round.type==='duel'?(i===0?' red':' blue'):'');
 const object=existingImage||priceProductImage(item),details=document.createElement('div');details.className='price-product-info';
 const category=document.createElement('small');category.textContent=round.type==='duel'?(i===0?'RED · ITEM A':'BLUE · ITEM B'):item.category;
 const h=document.createElement('h3'),[name,qualifiers]=reveal?[item.name,'']:priceDisplayTitle(item.name);h.textContent=name;h.title=item.name;h.classList.toggle('price-long-title',name.length>48);const p=document.createElement('p');p.textContent=[qualifiers,item.detail].filter(Boolean).join(' · ');details.append(category,h,p);
 if(reveal){const a=document.createElement('a');a.className='price-source-link';a.target='_blank';a.rel='noopener noreferrer';a.href=item.sourceUrl;a.title='Dated price snapshot; the current price may differ.';a.textContent=item.source+' · '+item.observed+' · '+(item.sourceScope==='listing'?'Retailer listing (snapshot)':item.kind);details.append(a);if(item.priceListingUrl){const evidence=document.createElement('a');evidence.className='price-photo-credit';evidence.href=item.priceListingUrl;evidence.target='_blank';evidence.rel='noopener noreferrer';evidence.textContent='Original price listing';details.append(evidence);}if(round.items.length>1){const v=document.createElement('div');v.className='price-product-price';v.textContent=priceMoney(item.cents);details.append(v);}
 if(item.imageUrl){const credit=document.createElement(item.imageSourceUrl?'a':'span');credit.className='price-photo-credit';credit.textContent='Photo: '+item.imageCredit;if(item.imageSourceUrl){credit.href=item.imageSourceUrl;credit.target='_blank';credit.rel='noopener noreferrer';}details.append(credit);}}
 box.append(object,details);return box;
}
function priceLobbyPhotos(){const root=$('priceLobbyProducts');if(root.children.length)return;const ids=['target-91025668','target-14151826','target-10291925'];for(const id of ids){const item=PriceData.seed.find(p=>p.id===id);if(item)root.append(priceProductImage(item));}}
function priceSetTV(active){priceTVActive=active;document.body.classList.toggle('price-tv',active&&page==='price');$('priceTV').setAttribute('aria-pressed',String(active));$('priceTV').replaceChildren();const icon=document.createElement('span');icon.className='price-tv-icon';icon.setAttribute('aria-hidden','true');$('priceTV').append(icon,document.createTextNode(active?' Exit TV mode':' TV mode'));}
async function priceToggleTV(){if(priceTVActive){priceSetTV(false);if(document.fullscreenElement&&priceEnteredFullscreen){try{await document.exitFullscreen()}catch{}}priceEnteredFullscreen=false;return;}priceSetTV(true);try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();priceEnteredFullscreen=true;}}catch{priceEnteredFullscreen=false;}try{window.scrollTo(0,0)}catch{}}
$('priceTV').onclick=priceToggleTV;
$('priceTVConnect').onclick=()=>$('connect').click();
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&priceEnteredFullscreen){priceEnteredFullscreen=false;priceSetTV(false)}});
// Decode off-screen at setup; then require the exact mounted images to be
// visible across a paint before either clock can run. No network work in rAF.
function priceNewMediaGate(root,items){
 return {root,items,images:[...root.querySelectorAll('img')],painted:false,pending:false,recovering:false,retryAt:0,loadingSince:null};
}
function priceMediaStatus(gate){
 if(!gate||gate.recovering)return 'waiting';
 if(typeof Image!=='function')return 'ready'; // non-browser deterministic fixtures
 const imgs=gate.images;
 if(imgs.length!==gate.items.length||imgs.some(img=>img.complete===true&&!(img.naturalWidth>0)))return 'failed';
 if(imgs.some(img=>!(img.naturalWidth>0)||img.complete===false)){
  // A mounted request can stall without ever firing an error. Replace it
  // after the same bounded wait as preloading, without consuming play time.
  gate.loadingSince??=performance.now();
  return performance.now()-gate.loadingSince>=3500?'failed':'waiting';
 }
 gate.loadingSince=null;
 const visible=()=>!document.hidden&&!globalThis.BallZGuidedSetup?.open&&imgs.every(img=>{
  if(typeof img.getBoundingClientRect!=='function')return true;
  const r=img.getBoundingClientRect();
  if(r.width<1||r.height<1||r.right<=0||r.bottom<=0||r.left>=window.innerWidth||r.top>=window.innerHeight)return false;
  const style=window.getComputedStyle?.(img);return !style||style.visibility!=='hidden'&&style.display!=='none'&&Number(style.opacity)>0;
 });
 if(!visible()){gate.painted=false;return 'waiting';}
 if(!gate.painted){
  if(typeof window.requestAnimationFrame!=='function')gate.painted=true;
  else if(!gate.pending){gate.pending=true;window.requestAnimationFrame(()=>{window.requestAnimationFrame(()=>{gate.pending=false;gate.painted=visible();});});}
 }
 return gate.painted?'ready':'waiting';
}
function priceWaitForMedia(gate,clock,bonus,now){
 if(!gate)return true;
 const status=priceMediaStatus(gate);
 if(status==='ready')return false;
 // Do not charge the interval in which an image first became unavailable.
 if(clock.last!==null){clock.pause(clock.last);if(bonus){priceBonusDisplayClock();priceBonusButtons();}else{priceDisplayClock();priceButtons();}}
 if(status==='failed'&&!gate.recovering&&now>=gate.retryAt)priceRecoverMedia(gate,bonus);
 if(bonus)priceText('priceBonusTimerLabel',gate.recovering?'Replacing photo…':'Loading photos…');
 else priceText('priceTimerLabel',gate.recovering?'Replacing photo…':'Loading photos…');
 return true;
}
async function priceRecoverMedia(gate,bonus){
 gate.recovering=true;const token=priceToken,s=priceSession,b=priceBonus,current=bonus?b?.current:s?.current;
 if(!current){gate.recovering=false;return;}
 const valid=()=>token===priceToken&&page==='price'&&priceSession===s&&(bonus?priceBonus===b&&b.current===current&&priceBonusMediaGate===gate:s.current===current&&priceMediaGate===gate);
 for(const item of gate.items){priceFailedPhotos.add(item.id);pricePhotos.delete(item.id);}
 const excluded=new Set([...s.rounds,...priceBonusRounds].flatMap(r=>r.items.map(p=>p.id)));
 let pool=PGame.freshOrder(priceFeed.items.filter(p=>p.imageUrl&&!excluded.has(p.id)&&!priceFailedPhotos.has(p.id)&&(!bonus||p.speedEligible!==false)),priceRunId+':replacement:'+s.index+':'+(b?.index??0));
 try{
  for(let attempt=0;attempt<8&&pool.length;attempt++){
   let replacement=PGame.replacementRound(current.type,pool,bonus);if(!replacement)break;
   const loaded=await Promise.all(replacement.items.map(async item=>[item,await priceLoadPhoto(item)]));
   if(!valid())return;
   for(const [item,img] of loaded){if(img===false){priceFailedPhotos.add(item.id);pool=pool.filter(p=>p.id!==item.id);}else pricePhotos.set(item.id,img);}
   if(loaded.some(([,img])=>img===false))continue;
   if(bonus){
    b.rounds[b.index]=replacement;priceBonusRounds[b.index]=replacement;
    priceBonusCards[b.index]=replacement.items.map((item,i)=>priceProductCard(item,i,replacement,false));
    priceBonusRenderPair();priceText('priceBonusStatus','Photo replaced · choose when ready.');
   }else{
    // No points are committed until the reveal; replay this round with a
    // fresh item and the original estimator, rather than score a blank image.
    s.rounds[s.index]=replacement;
    if(s instanceof PEngine.PredictionSession)s.startRound();else{s.answers=[];s.state='answer';}
    priceEvents=priceEvents.filter(e=>e.round!==s.index||e.action==='start');priceEventsLog('photo-replaced');
    if(priceMode==='daily')priceDailyAlternate=true;
    priceClock.reset();priceResetDial();priceMarkedRound=-1;priceClockNotice='Photo replaced · fresh turn';priceAwaitingPass=pricePhysical&&s instanceof PEngine.PredictionSession;
    priceProductsReset();priceReadyInput();priceRender(true);
   }
   return;
  }
 }finally{gate.recovering=false;if(valid()){gate.retryAt=performance.now()+4000;if(bonus)priceText('priceBonusStatus','Photos unavailable · retrying without using your time.');else{priceClockNotice='Photos unavailable · retrying without using your time.';priceText('priceTurnNotice',priceClockNotice);$('priceTurnNotice').hidden=false;}}}
}
function priceProductsReset(){$('priceProducts').dataset.key='';$('priceProducts').dataset.roundKey='';priceRenderKey='';}
function priceClockKey(){const s=priceSession;return s?priceRunId+':'+s.index+':'+s.turn+':'+s.state:'';}
function priceDisplayClock(){
 const timer=$('priceTimer');timer.hidden=!priceClock.duration||priceAwaitingPass;
 if(timer.hidden)return;
 const secs=Math.ceil(priceClock.remaining/1000),running=priceClock.last!==null;
 timer.dataset.tone=secs<=1?'red':secs<=2?'amber':'green';
 timer.dataset.running=String(running);timer.style.setProperty('--remaining',String(priceClock.remaining/priceClock.duration));
 priceText('priceTimerSeconds',secs);priceText('priceTimerLabel',pricePaused||priceMenuMode||document.hidden?'Paused':running?'Seconds left':'Get ready');
 timer.setAttribute('aria-label',secs+' seconds '+(running?'remaining':'ready'));
}
function priceSuspendClock(){if(priceMediaGate)priceMediaGate.painted=false;priceClock.pause(performance.now());priceDisplayClock();priceButtons();}
function pricePrepareClock(){
 const s=priceSession,duration=PGame.turnDuration(s.state,s.current?.type,priceMode),key=priceClockKey();
 if(priceClock.key!==key){priceClock.configure(key,duration);priceClockReadyAt=performance.now()+100;priceClockSecond=null;}
 priceDisplayClock();
}
function priceClockCanStart(now){
 if(now<priceClockReadyAt||pricePhysical&&now<priceCooldown)return false;
 return true;
}
function priceTickClock(now){
 if(!priceClock.duration||priceClock.key!==priceClockKey()||!priceAllowed())return false;
 if(priceWaitForMedia(priceMediaGate,priceClock,false,now))return false;
 if(priceClock.last===null&&!priceClockCanStart(now))return false;
 const wasRunning=priceClock.last!==null,expired=priceClock.step(now),secs=Math.ceil(priceClock.remaining/1000);
 priceDisplayClock();if(!wasRunning&&!expired)priceButtons();
 if(!expired&&secs!==priceClockSecond){if(secs===2||secs===1)priceAudio.tone({freq:secs===1?890:660,endFreq:secs===1?740:550,duration:.085,amp:.045,attack:.003});priceClockSecond=secs;}
 if(expired){priceTimeout();return true;}return false;
}
function priceCanAnswer(){if(!priceAllowed()||!priceClock.duration)return false;const key=priceClockKey();if(priceTickClock(performance.now())||key!==priceClockKey())return false;return priceClock.last!==null;}
function priceTimeout(){
 const s=priceSession;if(!s||!priceAllowed())return;
 priceEventsLog('time-expired',s.state==='predict'?'prediction':s.current.type);
 if(s.state==='estimate'||s.state==='answer'&&s.current.type!=='duel'){priceClockNotice='Time’s up · price auto-locked';priceGuessAction('timeout');}
 else if(s.state==='predict'||s.state==='answer'&&s.current.type==='duel'){priceClockNotice='Time’s up · no answer';priceChoose(null,'timeout');}
}
function priceHandoff(actor){priceHandoffFrom=actor;priceAwaitingPass=pricePhysical&&priceSession instanceof PEngine.PredictionSession&&['estimate','predict'].includes(priceSession.state)&&actor!==priceSession.turn;}
// Only undo the most recent submission while the answer is still secret.
function priceCanRetry(){const s=priceSession;return !!s&&s instanceof PEngine.PredictionSession&&s.state==='predict';}
function priceRetryPrevious(){
 const s=priceSession;if(!priceCanRetry()||pricePaused||priceMenuMode||document.hidden||page!=='price')return;
 const retry=s.retryPrevious();if(!retry)return;
 // Discard the undone timeout marker so the result describes the replacement answer.
 priceEvents=priceEvents.filter(e=>!(e.round===s.index&&e.player===retry.player&&e.action==='time-expired'));
 priceEventsLog('retry-turn',retry.role,retry.player);
 priceClock.reset();priceClockNotice='';priceHandoffFrom=-1;priceAwaitingPass=pricePhysical;
 if(retry.role==='estimate')priceResetDial();
 if(pricePhysical){priceInput.start();priceLastSample=performance.now();}
 priceCooldown=performance.now()+650;priceRender(true);priceAudio.cue('next');
}
function pricePassReady(){if(!priceAwaitingPass||!priceSession||pricePaused||priceMenuMode||page!=='price'||document.hidden)return;priceAwaitingPass=false;priceClockReadyAt=performance.now()+100;priceCooldown=performance.now()+650;priceClockNotice='';if(pricePhysical){priceInput.start();priceLastSample=performance.now();}priceRender(true);priceAudio.cue('next');}
function priceRender(force=false){
 if(!priceSession)return;const s=priceSession,r=s.current,state=s.state,party=s instanceof PEngine.PredictionSession;
 if(state==='finished'){priceFinish();return;}priceAudio.setScene(state==='reveal'?'reveal':'play');
 if(priceMarkedRound!==s.index){priceMarkedRound=s.index;const key=priceSeenKey(priceFeed.provider),seen=PEngine.safeGet(key)||[];PEngine.safeSet(key,PGame.markSeen(priceFeed.items,seen,r.items.map(p=>p.id)));}const key=s.index+':'+s.turn+':'+state;
 if(!force&&key===priceRenderKey)return;priceRenderKey=key;
 priceText('priceRound','Round '+(s.index+1)+' / '+s.rounds.length);$('pricePlay').dataset.player=String((state==='reveal'?(party?s.estimator:0):s.turn)+1);$('pricePlay').dataset.state=priceAwaitingPass?'pass':state;$('priceRoundBody').dataset.state=state;$('priceRoundBody').dataset.items=String(r.items.length);$('priceRoundBody').dataset.roundType=r.type;const track=$('priceRoundTrack');track.replaceChildren();for(let i=0;i<s.rounds.length;i++){const mark=document.createElement('i');mark.className=i<s.index?'complete':i===s.index?'current':'';track.append(mark);}
 priceText('priceRoundTitle',party?'Pass & Predict':r.type==='dial'?'Price dial':r.type==='duel'?'Price duel':'Basket total');
 priceScoreList('priceScores');priceText('priceTurn',state==='reveal'?'The reveal':party?s.player.name+(state==='estimate'?' · your guess':' · your prediction'):s.player.name);
 $('pricePass').hidden=!priceAwaitingPass;$('priceRoundBody').hidden=priceAwaitingPass;
 if(priceAwaitingPass){priceText('pricePassTitle','Pass to '+s.player.name);priceText('pricePassWho',s.player.name);priceText('pricePassRole',state==='estimate'?'Guess the price':'Higher or lower?');priceText('pricePassTime',(PGame.turnDuration(state,r.type,priceMode)/1000)+' seconds');priceText('pricePassHint',(PGame.turnDuration(state,r.type,priceMode)/1000)+'-second timer starts when you choose Ready.');priceText('pricePassNotice',priceClockNotice);$('pricePassNotice').hidden=!priceClockNotice;}
 const retry=priceCanRetry(),retryLabel=s.answers.length?'Retry previous prediction':'Retry guess';
 $('priceRetryPass').hidden=!retry;priceText('priceRetryPass',pricePhysical&&!priceDirect?'Tap red · '+retryLabel:retryLabel);$('priceRetryPrediction').hidden=!retry;priceText('priceRetryPrediction',retryLabel);
 priceText('priceTurnNotice',priceClockNotice);$('priceTurnNotice').hidden=!priceClockNotice;
 $('priceDialPanel').hidden=!(state==='answer'&&r.type!=='duel'||state==='estimate');
 $('priceDuelPanel').hidden=!(state==='answer'&&r.type==='duel');
 $('pricePrediction').hidden=state!=='predict';
 $('priceResult').hidden=state!=='reveal';
 priceText('priceQuestion',state==='reveal'?'And the price is…':state==='predict'?'Higher or lower?':r.type==='duel'?'Which item costs more?':r.type==='basket'?'What is the combined price?':'How much does it cost?');
 const products=$('priceProducts');products.className='price-products'+(r.items.length===1?' single':'');const roundKey=priceRunId+':'+s.index,productKey=roundKey+':'+(state==='reveal'?'reveal':'hidden');if(products.dataset.key!==productKey){const existing=products.dataset.roundKey===roundKey?[...products.querySelectorAll('.price-object')]:[];products.dataset.roundKey=roundKey;products.dataset.key=productKey;products.replaceChildren(...r.items.map((p,i)=>priceProductCard(p,i,r,state==='reveal',existing[i])));}
 if(state!=='reveal')priceMediaGate=priceNewMediaGate(products,r.items);else priceMediaGate=null;
 if(state==='predict'){
  priceText('pricePredictionWho',s.players[s.estimator].name+' says');$('pricePrediction').dataset.estimator=String(s.estimator+1);priceText('pricePredictionGuess',priceMoney(s.estimate));priceText('pricePredictionPrompt','Is the actual price higher or lower?');
 }
 if(state==='reveal')priceReveal();
 priceContextHint();pricePrepareClock();priceButtons();priceCheckpoint();
}
// The reveal is a moment: the real price rolls up, then the stamp, the
// closeness meter and each player's line land together with the scoreboard.
let priceRollToken=0,priceRevealPending=false;
function priceRevealName(i){return priceSession.players[i]?.name||'';}
function priceReveal(){
 const s=priceSession,r=s.current,entry=s.history.at(-1),answers=entry.answers,party=s instanceof PEngine.PredictionSession;
 const actual=party?entry.actual:r.type==='duel'?null:r.items.reduce((acc,p)=>acc+p.cents,0);
 const guessAnswer=answers.find(a=>a.role==='estimate')||(r.type!=='duel'?answers[0]:null);
 const guessValue=guessAnswer?(party?entry.estimate:guessAnswer.answer):null,tier=guessAnswer?PGame.guessTier(guessValue,actual):null;
 let title='',summary='';
 if(party){title=priceMoney(entry.actual);summary=entry.correct==='exact'?'Exact price!':'It was '+entry.correct+' than '+priceMoney(entry.estimate)+'.';}
 else if(r.type==='duel'){const a=r.items[0],b=r.items[1];title=a.cents===b.cents?'It’s a tie':a.cents>b.cents?'Red was higher':'Blue was higher';summary=priceMoney(a.cents)+' vs. '+priceMoney(b.cents);}
 else {title=priceMoney(actual);summary='You guessed '+priceMoney(guessValue)+(guessAnswer.difference===0?' · exact!':'');}
 const duelWin=r.type==='duel'&&answers[0].points===1000;
 const celebration=tier?.id==='bullseye'?'bullseye':tier?.id==='close'?'close':duelWin?'correct':'';
 const stamp=tier?tier.label:r.type==='duel'?(answers[0].timeout?'Time’s up':answers[0].correct==='tie'?'It’s a tie':duelWin?'Correct!':'Not this time'):'The real price';
 $('priceRoundBody').dataset.celebration=celebration;$('priceResult').dataset.tier=tier?.id||(duelWin?'correct':r.type==='duel'?'miss':'');
 priceText('priceResultLabel',stamp);priceText('priceResultSummary',summary);
 const root=$('priceResultScores');root.replaceChildren();
 for(const a of answers){
  const line=document.createElement('div');line.className='price-result-line';line.dataset.player=String(a.player+1);
  const label=document.createElement('span'),pts=document.createElement('strong');
  const timedOut=priceEvents.some(e=>e.round===s.index&&e.player===a.player&&e.action==='time-expired');
  const call=a.direction==='higher'?'▲ Higher':a.direction==='lower'?'▼ Lower':'';
  const val=a.direction==='timeout'||a.timeout?'Time’s up':a.role==='prediction'?call:typeof a.answer==='number'&&r.type!=='duel'?priceMoney(a.answer):a.answer===0?'Red':'Blue';
  label.textContent=priceRevealName(a.player)+' · '+val+(timedOut&&!a.timeout&&a.direction!=='timeout'?' · Auto-locked':'');
  pts.textContent='+'+Math.round(a.points).toLocaleString();line.append(label);
  const chip=document.createElement('em');chip.className='price-result-tier';
  if(a.role==='estimate'||(!party&&r.type!=='duel')){const t=PGame.guessTier(a.answer,actual);chip.textContent=t.label;chip.dataset.tier=t.id;line.append(chip);}
  else if(a.role==='prediction'&&a.direction!=='timeout'){chip.textContent=a.points>0?'Right!':'Missed';chip.dataset.tier=a.points>0?'right':'wrong';line.append(chip);}
  line.append(pts);root.append(line);
 }
 priceMeter(actual,guessAnswer?[{player:guessAnswer.player,value:guessValue}]:[]);
 priceText('priceNext',pricePhysical?(s.index===s.rounds.length-1?'Tap green for results':'Tap green for next round'):(s.index===s.rounds.length-1?'See results':'Next round'));
 let cue='neutral';
 const tierCue=t=>t.id==='bullseye'?'perfect':t.id==='close'||t.id==='great'?'success':t.id==='try'?'miss':'neutral';
 if(party){if(entry.correct==='exact'||tier.id==='bullseye')cue='perfect';else if(tier.id==='close')cue='success';else{const predictions=answers.filter(a=>a.role==='prediction'),correct=predictions.filter(a=>a.points>0).length;cue=correct===predictions.length?'success':correct===0?tierCue(tier):'neutral';}}
 else if(r.type==='duel')cue=answers[0].timeout?'miss':answers[0].correct==='tie'?'neutral':answers[0].points>0?'success':'miss';
 else cue=tierCue(tier);
 priceRollAnswer(title,actual,cue);
}
function priceMeter(actual,guesses){
 const root=$('priceResultMeter');root.replaceChildren();
 if(!Number.isFinite(actual)||!guesses.length){root.hidden=true;return;}root.hidden=false;
 const values=[actual,...guesses.map(g=>g.value)].filter(v=>v>0),lo=Math.min(100,...values),hi=Math.max(50000,...values);
 const pos=v=>PEngine.clamp((Math.log(Math.max(lo,v||lo))-Math.log(lo))/(Math.log(hi)-Math.log(lo)),0,1).toFixed(4);
 const whole=v=>'$'+Math.round(v/100).toLocaleString();
 const track=document.createElement('div');track.className='price-meter-track';
 const band=document.createElement('i');band.className='price-meter-band';band.style.setProperty('--from',pos(actual/1.15));band.style.setProperty('--to',pos(actual*1.15));
 const real=document.createElement('b');real.className='price-meter-real';real.style.setProperty('--at',pos(actual));real.textContent=priceMoney(actual);
 track.append(band,real);
 for(const g of guesses){const pin=document.createElement('span');pin.className='price-meter-pin';pin.dataset.player=String(g.player+1);pin.style.setProperty('--at',pos(g.value));pin.textContent=priceMoney(g.value);track.append(pin);}
 const ends=document.createElement('div');ends.className='price-meter-ends';const a=document.createElement('small'),b=document.createElement('small');a.textContent=whole(lo);b.textContent=whole(hi);ends.append(a,b);
 root.append(track,ends);
}
function priceRollAnswer(title,cents,cue){
 const token=++priceRollToken,result=$('priceResult'),raf=typeof window!=='undefined'&&typeof window.requestAnimationFrame==='function'?window.requestAnimationFrame.bind(window):null;
 const land=()=>{if(token!==priceRollToken)return;priceRevealPending=false;priceText('priceAnswer',title);result.dataset.landed='true';priceScoreList('priceScores',false,true);priceAudio.cue(cue);};
 if(!Number.isFinite(cents)||!raf||pricePaused){land();return;}
 priceRevealPending=true;result.dataset.landed='false';priceScoreList('priceScores');
 const start=performance.now(),dur=1500,from=Math.log(100),to=Math.log(Math.max(100,cents));let lastTick=-Infinity;
 const step=now=>{
  if(token!==priceRollToken||priceSession?.state!=='reveal'){priceRevealPending=false;return;}
  const t=PEngine.clamp((now-start)/dur,0,1),e=1-Math.pow(1-t,3);
  if(t>=1){land();return;}
  priceText('priceAnswer',priceMoney(Math.round(Math.exp(from+(to-from)*e))));
  if(now-lastTick>90){lastTick=now;priceAudio.tone({freq:380+e*560,endFreq:360+e*540,duration:.04,amp:.028,attack:.002});}
  raf(step);
 };
 priceText('priceAnswer',priceMoney(100));raf(step);
}
function priceAllowed(){return priceSession&&priceSession.state!=='finished'&&!pricePaused&&!priceMenuMode&&!priceAwaitingPass&&!document.hidden&&page==='price'}
function priceSetGuess(amount){if(!priceDialActive()||!priceCanAnswer())return;const before=priceGuess;priceGuess=PEngine.clamp(amount,0,100000);priceAudio.tick(before,priceGuess,priceFine);priceText('priceGuess',priceMoney(priceGuess));priceTagRender(Math.sign(priceGuess-before));}
function priceStepGuess(steps){if(!steps)return;priceSetGuess(priceFine?PGame.fineStep(priceGuess,steps):PGame.ladderStep(priceGuess,steps));}
function priceGuessAction(src){
 if(!priceAllowed()||!['answer','estimate'].includes(priceSession.state)||priceSession.current.type==='duel'||src!=='timeout'&&!priceCanAnswer())return;
 const guess=Math.round(priceGuess),actor=priceSession.turn;if(src!=='timeout')priceClockNotice='';if(priceSession instanceof PEngine.PredictionSession){if(!priceSession.submitEstimate(guess))return;priceEventsLog('estimate-locked',src,actor);priceCooldown=performance.now()+900;priceHandoff(actor);priceRender(true);priceAudio.cue(src==='timeout'?'miss':'lock');}
 else{const result=priceSession.submit(guess,PGame.evaluate);if(!result)return;priceEventsLog('guess-locked',src,actor);priceCooldown=performance.now()+850;priceRender(true);if(result.state!=='reveal')priceAudio.cue('lock');}
}
function priceChoose(i,src){
 if(!priceAllowed()||src!=='timeout'&&!priceCanAnswer())return;const s=priceSession,actor=s.turn;if(src!=='timeout')priceClockNotice='';
 if(s.state==='predict'){if(!(src==='timeout'?s.skipPrediction():s.predict(i===1?'higher':'lower')))return;priceEventsLog('prediction-locked',src,actor);priceCooldown=performance.now()+900;priceHandoff(actor);priceRender(true);if(s.state!=='reveal')priceAudio.cue(src==='timeout'?'miss':'lock');}
 else if(s.state==='answer'&&s.current.type==='duel'){if(!s.submit(src==='timeout'?null:i,src==='timeout'?PGame.missedDuel:PGame.evaluate))return;priceEventsLog('duel-locked',src,actor);priceCooldown=performance.now()+850;priceRender(true);}
}
function priceNextRound(){if(!priceAllowed()||priceSession.state!=='reveal')return;const actor=priceSession.turn;priceSession.next();priceClockNotice='';priceHandoff(actor);try{window.scrollTo(0,0)}catch{}priceCooldown=performance.now()+800;priceResetDial();priceRender(true);if(priceSession.state!=='finished')priceAudio.cue('next');}
function priceToggleFine(){if(!priceDialActive()||!priceCanAnswer())return;priceFine=!priceFine;priceDialAccum=0;priceAudio.cue('fine');priceText('priceFine',priceFineLabel());priceTagRender();priceContextHint();}
function priceFinish(){
 priceStore?.clear();priceClock.reset();priceAwaitingPass=false;pricePaused=false;priceDisplayClock();priceAudio.setScene('finish');priceInput.stop();document.body.classList.remove('price-active');$('pricePlay').hidden=true;$('priceFinish').hidden=false;$('priceLobby').hidden=true;const s=priceSession,sorted=[...s.players].sort((a,b)=>b.score-a.score),top=sorted.filter(p=>p.score===sorted[0].score);
 priceText('priceFinishLabel',priceEndedEarly?'GAME ENDED · '+s.history.length+(s.history.length===1?' ROUND COMPLETE':' ROUNDS COMPLETE'):'FINAL SCORE');priceText('priceWinner',priceEndedEarly&&!s.history.length?'Game ended':s.players.length===1?'You scored '+sorted[0].score.toLocaleString():top.length>1?'It’s a tie!':top[0].name+(priceEndedEarly?' leads!':' wins!'));priceScoreList('priceFinalScores',true);
 const recordKey='ballz-price-records-v1',history=PEngine.safeGet(recordKey)||[];
 const matching=x=>(x.scoring||1)===PGame.SCORING_VERSION&&x.scores?.length===s.players.length&&x.physical===pricePhysical&&x.mode===priceMode&&x.provider===priceFeed.provider&&(x.length||'quick')===priceLength&&!x.endedEarly&&!x.alternate;
 const previous=history.filter(matching).filter(x=>x.id!==priceRunId).flatMap(x=>x.scores.map(y=>y.score));
 const current=sorted[0].score,margin=sorted.length>1?current-sorted[1].score:0;
 if(!priceFinishedSaved){
  const eligible=!priceEndedEarly&&!priceDailyAlternate,isBest=eligible&&previous.length>0&&current>Math.max(...previous);
  priceFinishCelebration=isBest?'record':top.length>1&&s.players.length>1?'tie':margin>0&&margin<=200?'close':'win';
  priceFinishMessage=(priceDailyAlternate?'Alternate Daily · not counted toward your best.':priceEndedEarly?'':isBest?'New personal best · '+current.toLocaleString()+' points!':!previous.length?'First completed score for this format.':'Best for this format: '+Math.max(...previous,current).toLocaleString()+' points.')+(margin>0&&!priceEndedEarly?' · Won by '+margin.toLocaleString()+' points.':'');
  history.push({id:priceRunId,scoring:PGame.SCORING_VERSION,day:PEngine.dayKey(),provider:priceFeed.provider,kind:priceFeed.kind,mode:priceMode,physical:pricePhysical,scores:s.players,rounds:s.history.length,length:priceLength,endedEarly:priceEndedEarly,alternate:priceDailyAlternate});
  PEngine.safeSet(recordKey,history.slice(-60));priceFinishedSaved=true;priceEventsLog('finished');priceAudio.cue(isBest?'perfect':'finish');
 }
 $('priceFinish').dataset.celebration=priceFinishCelebration;priceText('priceBest',priceFinishMessage);
 pricePrepareBonus(top);priceUpdateFinishBonus();if(pricePhysical&&pricePhaseValue==='ready'){pricePaused=false;priceReadyInput();priceCooldown=performance.now()+1100;}
}
function priceReset(){priceStore?.clear();priceQuickDemoActive=false;priceClearBonus();priceClock.reset();priceAwaitingPass=false;priceClockNotice='';priceDisplayClock();priceCloseMenu(false);priceAudio.setScene('off');document.body.classList.remove('price-active','price-physical');priceInput.stop();priceToken++;priceSession=null;priceMediaGate=null;pricePaused=false;priceLoading=false;$('priceLobby').hidden=false;$('pricePlay').hidden=true;$('priceFinish').hidden=true;$('priceResume').hidden=true;priceText('priceEditionStatus',priceModeLabel(priceModeChoice()));priceText('priceLobbyStatus','Choose a game type and play again.');priceLobbyInfo();priceButtons();}
function priceReplayReady(){return !priceBonusScreen&&pricePhysical&&priceSession?.state==='finished'&&page==='price'&&pricePhaseValue==='ready'&&!pricePaused&&priceInput.enabled;}
function priceReplayNew(){const physical=pricePhysical,quickDemo=priceQuickDemoActive;priceReset();return priceStart(physical,quickDemo);}
let priceMenuFocus=0,priceMenuBridge=null;
function priceMenuKeys(){return priceMenuMode==='menu'?['priceContinue','priceMenuArcade',...($('priceRetryMenu')&&priceCanRetry()&&!pricePhysical?['priceRetryMenu']:[]),'priceRestart','priceEnd']:['priceConfirm','priceCancel'];}
function priceMenuFocusAt(index){const keys=priceMenuKeys();priceMenuFocus=(index+keys.length)%keys.length;for(const id of ['priceContinue','priceRetryMenu','priceRestart','priceEnd','priceMenuArcade','priceConfirm','priceCancel'])$(id)?.classList.toggle('bz-motion-focus',id===keys[priceMenuFocus]);try{$(keys[priceMenuFocus]).focus({preventScroll:true});}catch{}}
function priceOpenMenu(){priceMenuBridge?.stop();if(!priceSession||priceSession.state==='finished'||page!=='price')return;priceMenuMode='menu';if($('priceRetryMenu'))$('priceRetryMenu').hidden=pricePhysical||!priceCanRetry();priceSuspendClock();$('priceMenu').hidden=false;$('priceMenuOptions').hidden=false;$('priceMenuConfirm').hidden=true;priceText('priceMenuTitle','Paused');priceText('priceMenuMessage','');if($('priceMenuHelp')){$('priceMenuHelp').hidden=false;priceText('priceMenuHelp',pricePhysical?'Twist to set your guess · Green to lock · Red or blue to choose a product.':'Use − / + or arrow keys to set your guess · Enter to lock · R / B to choose.');}priceAudio.setScene('off');priceCooldown=performance.now()+700;priceEventsLog('menu-open');priceMenuFocusAt(0)}
function priceCloseMenu(resume=true){priceMenuBridge?.stop();const was=priceMenuMode;priceMenuMode='';$('priceMenu').hidden=true;if(was&&resume&&priceSession&&!pricePaused&&page==='price'){priceCooldown=performance.now()+700;priceDisplayClock();priceAudio.setScene(priceSession.state==='reveal'?'reveal':'play');}}
function priceAskMenu(mode){if(!priceMenuMode||!['restart','end'].includes(mode))return;priceMenuMode=mode;if($('priceMenuHelp'))$('priceMenuHelp').hidden=true;$('priceMenuOptions').hidden=true;$('priceMenuConfirm').hidden=false;priceText('priceMenuTitle',mode==='restart'?'Restart game?':'End game?');priceText('priceMenuMessage',pricePhysical?'Tap red to confirm · Blue, shake or toss to go back.':mode==='restart'?priceMode==='daily'?'Restart today’s challenge and reset every score.':'Start with new products and reset every score.':'Finish now and keep the scores from completed rounds.');priceCooldown=performance.now()+700;priceMenuFocusAt(1)}
function priceConfirmMenu(){const mode=priceMenuMode;if(mode==='restart'){priceEventsLog('restart-confirmed');priceCloseMenu(false);return priceReplayNew();}if(mode==='end'){priceEventsLog('end-game-confirmed');priceCloseMenu(false);priceEndedEarly=true;priceSession.state='finished';priceFinish();}}
function priceMenuInput(){return pricePhysical&&!!priceMenuMode&&!!priceSession&&!pricePaused&&pricePhaseValue==='ready'&&page==='price';}
const priceDirect=globalThis.BallZDirectMenu;
priceDirect?.register('price-native',()=>{
 if(page!=='price'||!pricePhysical||pricePhaseValue!=='ready'||globalThis.BallZBallOnly?.priceOwns())return null;
 if(priceAwaitingPass&&!pricePaused&&!priceMenuMode)return {key:'pass:'+priceSession?.turn,kind:'short',items:priceDirect.build(priceDirect.byIds(['pricePassGo','priceRetryPass'])).map(x=>({...x,color:x.id==='pricePassGo'?'green':'red'}))};
 if(priceMenuInput())return {key:priceMenuMode,kind:priceMenuMode==='menu'?'pause':'confirm',items:priceDirect.build(priceDirect.byIds(priceMenuKeys())).map(x=>({...x,nativeConfirm:['priceRestart','priceEnd'].includes(x.id)}))};
 if(priceBonusPauseMode==='manual')return {key:'bonus-pause',kind:'pause',items:priceDirect.build(priceDirect.byIds(['priceBonusResume']))};
 if(!priceBonusScreen&&priceSession?.state==='finished')return {key:'results',kind:'results',items:priceDirect.build(priceDirect.byIds(['priceBonusEnter','priceReplay','priceFinishLobby']))};
 if(priceBonusScreen==='ready')return {key:'bonus-ready',kind:'short',items:priceDirect.build(priceDirect.byIds(['priceBonusStart','priceBonusBack'])).map(x=>({...x,color:x.id==='priceBonusStart'?'green':'red'}))};
 return null;
});
function priceMenuBall(now){if(now-priceLastSample>1200){priceCloseMenu(false);pricePause('No recent sensor data. Resume when the ball is connected.');return;}const d=priceInput.drain();if(d.events.some(e=>e.type==='flight'||e.type==='signalLost')){priceCloseMenu(false);pricePause('Ball left your hand or signal became invalid. Hold it securely, then resume.');return;}if(now<priceCooldown&&!d.events.some(e=>e.gesture==='toss'))return;if(d.events.some(e=>e.type==='shake')){if(priceDirect?.cancel('price-native'))return;if(priceMenuMode==='menu')priceCloseMenu();else priceOpenMenu();return;}const tap=d.events.find(e=>e.type==='tap');if(!tap)return;if(priceDirect?.dispatch('price-native',tap.color))return;if(tap.color==='groove'){const b=$(priceMenuKeys()[priceMenuFocus]);priceDirect?.select?.(b,undefined,'price-native')??b.click();}else if(tap.color==='blue'||tap.color==='red'){globalThis.BallZConsoleTone?.(tap.color==='red'?'right':'left');priceMenuFocusAt(priceMenuFocus+(tap.color==='red'?1:-1));}}
function priceSample(a,g,dt){if(globalThis.BallZBallOnly?.priceOwns())return;if(!pricePhysical||(!priceAllowed()&&!priceAwaitingPass&&!priceReplayReady()&&!priceMenuInput()&&!priceBonusMotionReady())||pricePaused||document.hidden||page!=='price')return;const now=performance.now(),gap=now-priceLastSample;priceLastSample=now;priceInput.setGameplayPause(!priceMenuMode&&!priceBonusPauseMode&&(priceBonusScreen==='playing'||!priceBonusScreen&&(priceAllowed()||priceAwaitingPass)));
 const key=priceMenuInput()?'menu:'+priceMenuMode:priceBonusMotionReady()&&(priceBonusScreen!=='playing'||priceBonusPauseMode==='manual')?'bonus:'+priceBonusScreen+':'+priceBonusPauseMode:priceReplayReady()?'results':'';
 if(key&&globalThis.BallZMenuMotion?.MenuChoiceBridge){
  priceMenuBridge??=new BallZMenuMotion.MenuChoiceBridge(priceInput,PEngine.MotionInput,ImpactDetector,ShakeDetector);
  if(gap>250)priceMenuBridge.stop();
  const up=typeof invRotate==='function'?invRotate([0,1,0]):[0,1,0];
  priceMenuBridge.push(key,a,g,dt,up);return;
 }
 priceMenuBridge?.stop();const dial=priceAllowed()&&(priceSession.state==='estimate'||priceSession.state==='answer'&&priceSession.current.type!=='duel');priceInput.push(a,g,dt,!!dial);}
// The dial rotates with the guess. Keep the live ball in camera coordinates.
let pricePaintAt=-Infinity,priceOrbs;
function pricePaintBall(now){
 if(now-pricePaintAt<32)return;
 pricePaintAt=now;
 const model=globalThis.BallZLivingBall,axis=model?.liveAxis?.();
 if(!axis&&!priceOrbs)return;
 priceOrbs??=Array.from(document.querySelectorAll('#price .price-ball-art'),orb=>({orb,dial:!!orb.closest('#priceDialRing')}));
 for(const slot of priceOrbs){
  const {orb,dial}=slot;
  if(!axis){
   if(slot.ctx){slot.ctx.canvas.hidden=true;orb.style.removeProperty('transform');orb.style.removeProperty('background');}
   continue;
  }
  if(!orb.getClientRects().length)continue;
  if(!slot.ctx){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=144;
   canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;border-radius:50%';
   slot.ctx=canvas.getContext('2d');if(!slot.ctx)continue;
   orb.append(canvas);
  }
  orb.style.background='transparent';
  orb.style.transform=dial?'rotate('+(-priceDialAngle)+'deg)':'none';
  slot.ctx.canvas.hidden=false;slot.ctx.clearRect(0,0,144,144);
  model.draw(slot.ctx,72,72,72,axis);
 }
}
// Ladder clicks follow the ball's real rotation, never its speed, so one
// wrist twist always covers the same number of prices.
function priceDialTurns(signals){return Number.isFinite(signals.rawTwist)?signals.rawTwist:0;}
function priceFrame(now){
 if(page==='price'&&!document.hidden){pricePaintBall(now);if(priceSession&&!pricePaused&&!priceMenuMode&&priceSession.state!=='finished'&&now-priceSavedAt>=2000){priceSavedAt=now;priceCheckpoint();}}
 if(globalThis.BallZBallOnly?.priceOwns())return;
 if(priceBonusScreen){priceBonusFrame(now);return;}
 if(priceMenuInput()){priceMenuBall(now);return;}
 if(priceReplayReady()){if(now-priceLastSample>1200){priceInput.stop();return;}const d=priceInput.drain();if(now<priceCooldown&&!d.events.some(e=>e.gesture==='toss'))return;if(d.events.some(e=>e.type==='shake')){priceReset();return;}const e=d.events.find(e=>e.type==='tap');if(e){if(priceDirect?.dispatch('price-native',e.color))return;if(e.color==='blue')priceReplayNew();else if(e.color==='groove'){if(priceCanBonus())priceBonusEnter();}else priceReset();}return;}
 if(!pricePhysical){if(priceAllowed())priceTickClock(now);return;}
 if(!priceAllowed()&&!(priceAwaitingPass&&!pricePaused&&!document.hidden&&page==='price'))return;
 if(now-priceLastSample>1200){pricePause('No recent sensor data. Resume when the ball is connected.');return;}
 const signals=priceInput.drain(),s=priceSession;
 if(signals.events.some(e=>e.type==='flight'||e.type==='signalLost')){pricePause('Ball left your hand or signal became invalid. Hold it securely, then resume.');return;}
 if(now>=priceCooldown&&signals.events.some(e=>e.type==='pause')){if(priceDirect?.cancelSelection?.())return;priceOpenMenu();return;}
 if(priceAwaitingPass){if(now>=priceCooldown){const tap=signals.events.find(e=>e.type==='tap');if(tap&&priceDirect?.dispatch('price-native',tap.color))return;if(tap?.color==='red'&&priceCanRetry()){priceRetryPrevious();return;}if(tap?.color==='groove'){const b=$('pricePassGo');priceDirect?.select?.(b,pricePassReady,'price-pass')??pricePassReady();}}return;}
 if(priceTickClock(now))return;
 if(now<priceCooldown||priceClock.duration&&priceClock.last===null)return;
 if(s.state==='estimate'||s.state==='answer'&&s.current.type!=='duel'){
  const direction=$('priceReverse').checked?-1:1,turns=priceDialTurns(signals)*direction;
  if(Math.abs(turns)>1e-6){
   priceDialAccum+=turns;let steps=0;const unit=PGame.DIAL_STEP_TURNS;
   while(priceDialAccum>=unit){steps++;priceDialAccum-=unit;}while(priceDialAccum<=-unit){steps--;priceDialAccum+=unit;}
   const key=priceClockKey();if(steps)priceStepGuess(steps);if(key!==priceClockKey())return;
   priceDialAngle+=turns*360;$('priceDialRing').style.transform='rotate('+priceDialAngle+'deg)';
  }
 }
 for(const e of signals.events){
  if(e.type!=='tap')continue;
  if(e.color==='groove'){if(s.state==='reveal'){const b=$('priceNext');priceDirect?.select?.(b,priceNextRound,'price-reveal')??priceNextRound();}else if(['estimate','answer'].includes(s.state)&&s.current.type!=='duel')priceGuessAction('ball');break;}
  if(s.state==='reveal'&&e.color==='blue'){const b=$('priceNext');priceDirect?.select?.(b,priceNextRound,'price-reveal','blue')??priceNextRound();break;}
  if(s.state==='predict'){priceChoose(e.color==='blue'?1:0,'ball');break;}
  if(s.state==='answer'&&s.current.type==='duel'){priceChoose(e.color==='blue'?1:0,'ball');break;}
  if(['answer','estimate'].includes(s.state)){if(e.color==='blue'){priceGuessAction('ball');break;}if(e.color==='red'){priceToggleFine();priceCooldown=now+500;break;}}
 }
}

// The winner gets one optional bonus attempt. The 15-second clock belongs to
// the entire five-pair sequence, never to an individual comparison.
function priceBonusActive(){return priceBonusScreen==='ready'||priceBonusScreen==='playing';}
function priceCanBonus(){return !!priceSession&&priceSession.state==='finished'&&!priceEndedEarly&&!priceBonusUsed&&priceBonusRounds.length===5;}
function priceClearBonus(){
 priceBonusClock.reset();priceBonusMediaGate=null;priceBonus=null;priceBonusRounds=[];priceBonusCards=[];priceBonusScreen='';priceBonusUsed=false;priceBonusPauseMode='';priceBonusPauseMessage='';priceBonusOwner='';priceBonusSource='';priceBonusSecond=null;
 $('priceBonus').hidden=true;$('priceBonusOffer').hidden=true;$('priceBonusComplete').hidden=true;
}
function pricePrepareBonus(top){
 if(priceEndedEarly||priceBonusUsed||priceBonusRounds.length!==5)return;
 priceBonusSource='US retail prices';
 priceBonusOwner=priceSession.players.length===1?'Your bonus':top.length===1?top[0].name+'’s bonus':top.map(p=>p.name).join(' & ')+' · shared bonus';
}
function priceUpdateFinishBonus(){
 $('priceBonusOffer').hidden=!priceCanBonus();$('priceBonusComplete').hidden=!priceBonusUsed||priceBonus?.state!=='finished';
 if(!$('priceBonusComplete').hidden)priceText('priceBonusComplete','Bonus speed round · '+priceBonus.correct+' / 5 correct');
 $('priceFinishHint').hidden=!pricePhysical||!!priceDirect;
}
function priceBonusButtons(){
 const active=!!priceBonusScreen,blocked=!!priceBonusPauseMode||document.hidden||page!=='price'||pricePhysical&&pricePhaseValue!=='ready';
 $('priceBonusStart').disabled=!active||blocked;
 $('priceBonusPause').disabled=blocked;
 for(const id of ['priceBonusRed','priceBonusBlue'])$(id).disabled=!active||blocked||priceBonusClock.last===null||priceBonusScreen!=='playing';
 $('priceBonusResume').hidden=!active||!priceBonusPauseMode;
 $('priceBonusResume').disabled=pricePhysical&&pricePhaseValue!=='ready';
 priceText('priceBonusResume',pricePhysical?(pricePhaseValue==='ready'?'Tap blue to resume':'Reconnect ball to resume'):'Resume bonus');if($('priceBonusResume').dataset)$('priceBonusResume').dataset.bzNativeBlue=String(pricePhysical&&pricePhaseValue==='ready');
 const recovery=$('priceBonusReconnect');
 if(recovery){
  recovery.hidden=!active||!priceBonusPauseMode||!pricePhysical||pricePhaseValue==='ready'||pricePhaseValue==='calibrating'||!globalThis.navigator?.bluetooth;
  if(!recovery.hidden){$('priceBonusResume').hidden=true;if(globalThis.BallZPlatform?.bindRecovery)globalThis.BallZPlatform.bindRecovery(recovery);else recovery.onclick=()=>$('connect')?.click();}
 }
 $('priceBonusPauseMessage').hidden=!active||!priceBonusPauseMode;
 if(priceBonusPauseMode)priceText('priceBonusPauseMessage',priceBonusPauseMessage==='Ball disconnected. Connect and resume.'&&pricePhaseValue==='ready'?'Ball reconnected. Hold still, then tap blue to resume.':priceBonusPauseMessage);
}
function priceBonusDisplayClock(){
 const timer=$('priceBonusTimer'),secs=Math.ceil(priceBonusClock.remaining/1000),running=priceBonusClock.last!==null;
 timer.dataset.tone=secs<=1?'red':secs<=2?'amber':'green';timer.dataset.running=String(running);timer.style.setProperty('--remaining',String(priceBonusClock.duration?priceBonusClock.remaining/priceBonusClock.duration:1));
 priceText('priceBonusSeconds',secs);priceText('priceBonusTimerLabel',priceBonusPauseMode?'Paused':running?'Seconds left':'Get ready');timer.setAttribute('aria-label',secs+' seconds '+(running?'remaining':'ready'));
}
function priceBonusShow(screen){
 priceBonusScreen=screen;$('priceFinish').hidden=!!screen;$('priceBonus').hidden=!screen;
 $('priceBonusReady').hidden=screen!=='ready';$('priceBonusPlay').hidden=screen!=='playing';$('priceBonusResult').hidden=screen!=='result';
 document.body.classList.toggle('price-active',screen==='ready'||screen==='playing');priceBonusButtons();
}
function priceBonusEnter(){
 if(!priceCanBonus()||page!=='price'||document.hidden)return;
 priceBonus=new PGame.BonusSession(priceBonusRounds);priceBonusCards=priceBonusRounds.map(r=>r.items.map((p,i)=>priceProductCard(p,i,r,false)));priceBonusPauseMode='';priceBonusPauseMessage='';priceBonusClock.reset('bonus:'+priceRunId,PGame.BONUS_MS);priceBonusSecond=null;
 priceText('priceBonusChampion',priceBonusOwner);priceText('priceBonusSource',priceBonusSource);priceBonusShow('ready');priceAudio.unlock();priceAudio.setScene('finish');
 if(pricePhysical){if(pricePhaseValue==='ready'){priceReadyInput();priceCooldown=performance.now()+650;}else priceBonusPause('Connect the ball to start your bonus.','signal');}
 try{$('priceBonusStart').focus({preventScroll:true});window.scrollTo(0,0);}catch{}
}
function priceBonusStart(){
 if(priceBonusScreen!=='ready'||!priceBonus||priceBonusUsed||priceBonusPauseMode||document.hidden||page!=='price'||pricePhysical&&pricePhaseValue!=='ready')return;
 if(!priceBonus.start())return;
 priceBonusUsed=true;priceBonusReadyAt=Math.max(performance.now()+150,pricePhysical?priceCooldown:0);priceBonusChoiceAt=0;priceBonusSecond=null;
 priceText('priceBonusStatus','Choose the more expensive item.');$('priceBonusStatus').dataset.result='';priceBonusShow('playing');priceBonusRenderPair();priceBonusDisplayClock();priceAudio.setScene('play');priceAudio.cue('start');priceEventsLog('bonus-start',priceBonusOwner);
 try{$('priceBonusPlay').focus({preventScroll:true});window.scrollTo(0,0);}catch{}
}
function priceBonusRenderPair(){
 const b=priceBonus,r=b.current;if(!r)return;
 priceText('priceBonusTurn','Which costs more?');priceText('priceBonusProgress','Pair '+(b.index+1)+' / '+b.rounds.length+' · '+b.correct+' correct');
 const track=$('priceBonusTrack');track.replaceChildren();for(let i=0;i<b.rounds.length;i++){const mark=document.createElement('i');mark.className=i===b.index?'current':i<b.index?(b.answers[i]?.correct?'complete correct':'complete wrong'):'';track.append(mark);}
 $('priceBonusProducts').replaceChildren(...priceBonusCards[b.index]);priceBonusMediaGate=priceNewMediaGate($('priceBonusProducts'),r.items);
 // A fast already-decoded pair remains continuous in offline fixtures. The
 // browser pauses only until its newly mounted pair has actually painted.
 if(priceMediaStatus(priceBonusMediaGate)!=='ready'){priceBonusClock.pause(performance.now());priceBonusDisplayClock();priceBonusButtons();}
}
function priceBonusTick(now){
 if(priceBonusScreen!=='playing'||priceBonus?.state!=='playing'||priceBonusPauseMode||document.hidden||page!=='price'||pricePhysical&&pricePhaseValue!=='ready')return false;
 if(priceWaitForMedia(priceBonusMediaGate,priceBonusClock,true,now))return false;
 if(priceBonusClock.last===null&&now<priceBonusReadyAt)return false;
 const running=priceBonusClock.last!==null,expired=priceBonusClock.step(now),secs=Math.ceil(priceBonusClock.remaining/1000);
 priceBonusDisplayClock();if(!running&&!expired)priceBonusButtons();
 if(!expired&&secs!==priceBonusSecond){if(secs<=3)priceAudio.tone({freq:secs===1?930:secs===2?760:620,endFreq:secs===1?790:550,duration:.085,amp:.05,attack:.003});priceBonusSecond=secs;}
 if(expired){priceBonus.expire();priceBonusFinish(true);return true;}return false;
}
function priceBonusChoose(i,src){
 if(priceBonusScreen!=='playing'||!priceBonus||priceBonus.state!=='playing'||priceBonusPauseMode||page!=='price'||document.hidden||pricePhysical&&pricePhaseValue!=='ready')return;
 const now=performance.now();if(priceBonusTick(now)||priceBonusClock.last===null||now-priceBonusChoiceAt<140)return;
 const answer=priceBonus.choose(i);if(!answer)return;priceBonusChoiceAt=now;
 priceEventsLog('bonus-choice',src+':'+(i===0?'red':'blue')+':'+(answer.correct?'correct':'wrong'));
 if(priceBonus.state==='finished'){priceBonusFinish(false);return;}
 priceAudio.cue(answer.correct?'success':'miss');priceText('priceBonusStatus',answer.correct?'Correct! Next pair.':'Not quite! Next pair.');$('priceBonusStatus').dataset.result=answer.correct?'correct':'wrong';priceBonusRenderPair();
}
function priceBonusFinish(expired){
 priceBonusClock.pause(performance.now());priceBonusPauseMode='';priceBonusPauseMessage='';priceBonusShow('result');priceAudio.setScene('finish');priceAudio.cue(priceBonus.correct===5?'perfect':priceBonus.correct>=3?'success':'miss');
 priceText('priceBonusScore',priceBonus.correct+' / 5 correct');priceText('priceBonusSummary',priceBonus.correct===5?'Perfect speed round!':(expired?'Time’s up! ':'Bonus complete! ')+'Check the real prices below.');
 const review=$('priceBonusReview');review.replaceChildren();for(const a of priceBonus.answers){const row=document.createElement('div');row.className='price-bonus-review-row';row.dataset.correct=String(a.correct);
  a.round.items.forEach((item,i)=>{const card=document.createElement('div');card.className='price-bonus-review-item '+(i===0?'red':'blue');const label=document.createElement('span'),link=document.createElement('a');label.textContent=item.name+' · '+item.detail;link.textContent=priceMoney(item.cents);link.href=item.sourceUrl;link.target='_blank';link.rel='noopener noreferrer';link.title=item.source+' · '+item.observed+' · '+item.kind;card.append(label,link);if(item.imageUrl&&item.imageCredit){const photo=document.createElement(item.imageSourceUrl?'a':'span');photo.className='price-photo-credit';photo.textContent='Photo: '+item.imageCredit;if(item.imageSourceUrl){photo.href=item.imageSourceUrl;photo.target='_blank';photo.rel='noopener noreferrer';}card.append(photo);}row.append(card);});
  const verdict=document.createElement('strong');verdict.className='price-bonus-verdict';verdict.textContent=(a.correct?'Correct':a.timeout?'Time’s up':'You chose '+(a.choice===0?'red':'blue'))+' · '+(a.correctIndex===0?'Red':'Blue')+' higher';row.append(verdict);review.append(row);
 }
 priceEventsLog('bonus-finished',priceBonus.correct+'/5');priceCooldown=performance.now()+600;priceUpdateFinishBonus();try{$('priceBonusScore').focus({preventScroll:true});window.scrollTo(0,0);}catch{}
}
function priceBonusBack(){
 if(!priceBonusScreen||priceBonusScreen==='playing')return;
 priceBonusPauseMode='';priceBonusPauseMessage='';priceBonusShow('');priceUpdateFinishBonus();priceAudio.setScene('finish');if(pricePhysical&&pricePhaseValue==='ready'){priceReadyInput();priceCooldown=performance.now()+600;}
 try{$('priceReplay').focus({preventScroll:true});}catch{}
}
function priceBonusPause(message,mode='manual'){
 if(priceBonusScreen!=='ready'&&priceBonusScreen!=='playing')return;
 if(priceBonusMediaGate)priceBonusMediaGate.painted=false;priceBonusClock.pause(performance.now());priceBonusPauseMode=mode;priceBonusPauseMessage=message;priceAudio.setScene('off');if(mode!=='manual')priceInput.stop();else priceCooldown=performance.now()+450;
 priceBonusDisplayClock();priceBonusButtons();
}
function priceBonusResume(){
 if(!priceBonusPauseMode||page!=='price'||document.hidden||pricePhysical&&pricePhaseValue!=='ready')return;
 priceBonusPauseMode='';priceBonusPauseMessage='';priceBonusReadyAt=performance.now()+150;priceAudio.unlock();priceAudio.setScene(priceBonusScreen==='playing'?'play':'finish');
 if(pricePhysical){priceReadyInput();priceCooldown=performance.now()+500;priceBonusReadyAt=priceCooldown;}
 priceBonusDisplayClock();priceBonusButtons();try{$('priceBonusPlay').focus({preventScroll:true});}catch{}
}
function priceBonusMotionReady(){return !!priceBonusScreen&&pricePhysical&&pricePhaseValue==='ready'&&(!priceBonusPauseMode||priceBonusPauseMode==='manual')&&page==='price'&&!document.hidden;}
function priceBonusFrame(now){
 if(page!=='price'||document.hidden)return;
 if(!pricePhysical){priceBonusTick(now);return;}
 if(!priceBonusMotionReady())return;
 if(now-priceLastSample>1200){if(priceBonusScreen==='ready'||priceBonusScreen==='playing')priceBonusPause('No recent sensor data. Resume when the ball is ready.','signal');else priceInput.stop();return;}
 const signals=priceInput.drain();if(!priceInput.enabled||signals.events.some(e=>e.type==='flight'||e.type==='signalLost')){if(priceBonusScreen==='ready'||priceBonusScreen==='playing')priceBonusPause('Ball left your hand or signal became invalid. Hold it securely, then resume.','signal');else priceInput.stop();return;}
 if(priceBonusTick(now))return;
 if(now<priceCooldown&&!signals.events.some(e=>e.gesture==='toss'))return;
 if(signals.events.some(e=>e.type==='pause')&&priceBonusScreen==='playing'&&!priceBonusPauseMode){priceBonusPause('Bonus paused · tap blue to resume.');return;}
 if(signals.events.some(e=>e.type==='shake')&&(priceBonusScreen!=='playing'||priceBonusPauseMode==='manual')){if(priceDirect?.cancel('price-native'))return;if(priceBonusPauseMode==='manual')priceBonusResume();else priceBonusBack();return;}
 const tap=signals.events.find(e=>e.type==='tap');if(!tap)return;
 if(priceDirect?.dispatch('price-native',tap.color))return;
 if(priceBonusPauseMode==='manual'){if(tap.color==='groove'||tap.color==='blue')priceBonusResume();return;}
 if(priceBonusScreen==='ready'){if(tap.color==='blue'||tap.color==='groove')priceBonusStart();else if(tap.color==='red')priceBonusBack();return;}
 if(priceBonusScreen==='result'){if(tap.color==='blue'||tap.color==='groove')priceBonusBack();else if(tap.color==='red')priceReset();return;}
 if(tap.color==='red'||tap.color==='blue')priceBonusChoose(tap.color==='blue'?1:0,'ball');
}
function priceBonusKey(e){
 const key=e.key.toLowerCase();if(e.repeat||['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;
 if(key==='escape'&&priceBonusScreen==='playing'){e.preventDefault();if(priceBonusPauseMode)priceBonusResume();else priceBonusPause('Bonus paused. Resume to continue.');return;}
 if(pricePhysical)return;
 if(priceBonusScreen==='playing'&&(key==='r'||key==='b'||key==='arrowleft'||key==='arrowright')){e.preventDefault();priceBonusChoose(key==='b'||key==='arrowright'?1:0,'keyboard');}
 else if(priceBonusScreen==='ready'&&key==='enter'&&e.target?.tagName!=='BUTTON'){e.preventDefault();priceBonusStart();}
 else if(priceBonusScreen==='result'&&key==='enter'&&e.target?.tagName!=='BUTTON'){e.preventDefault();priceBonusBack();}
}
$('priceBonusEnter').onclick=priceBonusEnter;$('priceBonusStart').onclick=priceBonusStart;$('priceBonusBack').onclick=priceBonusBack;$('priceBonusDone').onclick=priceBonusBack;
$('priceBonusRed').onclick=()=>priceBonusChoose(0,'button');$('priceBonusBlue').onclick=()=>priceBonusChoose(1,'button');$('priceBonusPause').onclick=()=>priceBonusPause('Bonus paused. Resume to continue.');$('priceBonusResume').onclick=priceBonusResume;

function priceExport(){if(!priceSession)return;const a=document.createElement('a'),blob=new Blob([JSON.stringify({format:'BallZ connected Price This test v1',provider:priceFeed.provider,sourceKind:priceFeed.kind,sourceAsOf:priceFeed.asOf,physical:pricePhysical,mode:priceMode,length:priceLength,endedEarly:priceEndedEarly,players:priceSession.players,rounds:priceSession.history,bonus:priceBonus?.state==='finished'?{owner:priceBonusOwner,source:priceBonusSource,correct:priceBonus.correct,answers:priceBonus.answers}:null,events:priceEvents},null,2)],{type:'application/json'});a.href=URL.createObjectURL(blob);a.download='BallZ-price-this-'+priceRunId+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('priceStartBall').onclick=()=>priceStart(true);$('priceStartDemo').onclick=()=>{if(pricePhaseValue!=='ready'&&!$('priceStartDemo').hidden)priceStart(false)};
function priceAdjust(dir,steps=1){if(priceDialActive())priceStepGuess(dir*steps);}
function priceBindHold(id,dir){
 const btn=$(id);let timer=null,start=0,held=false,pointer=null,key='';
 const stop=()=>{if(timer!==null){clearTimeout(timer);timer=null;}pointer=null;key='';};
 const step=()=>{if(!priceDialActive()||!priceAllowed()||btn.disabled){stop();return;}held=true;const elapsed=performance.now()-start;priceAdjust(dir,1);timer=setTimeout(step,elapsed>1500?90:160);};
 function begin(){if(btn.disabled||!priceDialActive())return;stop();held=false;start=performance.now();timer=setTimeout(step,350);}
 btn.onclick=e=>{if(held){held=false;return;}priceAdjust(dir,e?.shiftKey?5:1);};
 btn.addEventListener('pointerdown',e=>{if(e.button!==0)return;begin();pointer=e.pointerId;try{btn.setPointerCapture(e.pointerId)}catch{};});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(name,stop);
 btn.addEventListener('keydown',e=>{if(e.key!==' '&&e.key!=='Enter')return;if(!e.repeat){begin();key=e.key;}else if(key===e.key)e.preventDefault();});
 btn.addEventListener('keyup',e=>{if(key===e.key)stop();});btn.addEventListener('blur',stop);
}
priceBindHold('priceMinus',-1);priceBindHold('pricePlus',1);$('priceFine').onclick=()=>priceAllowed()&&priceToggleFine();$('priceLock').onclick=()=>priceGuessAction('button');
$('priceChooseRed').onclick=()=>priceChoose(0,'button');$('priceChooseBlue').onclick=()=>priceChoose(1,'button');$('pricePredictLower').onclick=()=>priceChoose(0,'button');$('pricePredictHigher').onclick=()=>priceChoose(1,'button');
if($('priceRetryMenu'))$('priceRetryMenu').onclick=()=>{priceCloseMenu(false);priceRetryPrevious();};
$('pricePassGo').onclick=pricePassReady;$('priceRetryPass').onclick=$('priceRetryPrediction').onclick=priceRetryPrevious;$('priceNext').onclick=priceNextRound;$('priceExit').onclick=priceOpenMenu;if($('priceMenuArcade'))$('priceMenuArcade').onclick=()=>showPage('home');$('priceContinue').onclick=()=>priceCloseMenu();$('priceRestart').onclick=()=>priceAskMenu('restart');$('priceEnd').onclick=()=>priceAskMenu('end');$('priceCancel').onclick=priceOpenMenu;$('priceConfirm').onclick=priceConfirmMenu;$('priceReplay').onclick=priceReplayNew;$('priceFinishLobby').onclick=priceReset;$('priceExport').onclick=priceExport;
$('priceResume').onclick=()=>{if((!pricePhysical||pricePhaseValue==='ready')&&priceSession&&!document.hidden){pricePaused=false;$('priceResume').hidden=true;priceContextHint();priceReadyInput();priceAudio.unlock();priceAudio.setScene(priceSession.state==='reveal'?'reveal':'play');priceButtons();}};
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&page==='price'&&priceSession&&priceSession.state!=='finished'&&!document.fullscreenElement){e.preventDefault();if(priceMenuMode)priceCloseMenu();else priceOpenMenu();return;}
 if(priceBonusScreen&&page==='price'){priceBonusKey(e);return;}
 if(!priceAllowed()||pricePhysical||['INPUT','SELECT','TEXTAREA','SUMMARY'].includes(e.target?.tagName))return;const s=priceSession,key=e.key.toLowerCase();if(e.target?.tagName==='BUTTON'&&key==='enter')return;
 if(e.repeat&&key!=='arrowleft'&&key!=='arrowright')return;
 if(key==='enter'){e.preventDefault();if(s.state==='reveal')priceNextRound();else priceGuessAction('keyboard');}
 else if(['arrowleft','arrowright'].includes(key)&&['answer','estimate'].includes(s.state)&&s.current.type!=='duel'){e.preventDefault();priceStepGuess((key==='arrowright'?1:-1)*(e.shiftKey&&!priceFine?5:1));}
 else if(key==='r'||key==='b'){if(s.state==='predict'||s.state==='answer'&&s.current.type==='duel')priceChoose(key==='b'?1:0,'keyboard');else if(key==='b')priceGuessAction('keyboard');else priceToggleFine();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){priceSuspendClock();priceAudio.setScene('off');if(priceBonusScreen==='ready'||priceBonusScreen==='playing')priceBonusPause('Bonus paused. Resume when you return.','hidden');else if(priceSession){if(priceSession.state==='finished')priceInput.stop();else pricePause('Game paused. Continue when ready.');}priceCheckpoint();}else if(page==='price'&&priceSession&&!pricePaused&&!priceMenuMode&&!priceBonusPauseMode){priceAudio.setScene(priceBonusScreen==='playing'?'play':priceSession.state==='finished'?'finish':priceSession.state==='reveal'?'reveal':'play');if(pricePhysical&&priceSession.state==='finished'&&pricePhaseValue==='ready')priceReadyInput();}});
