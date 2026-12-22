/* BallZ Price This: original product-pricing party and solo modes.
   Ball modes are scoped to this page and never control other pages. */
const PEngine=BallZInternet,PGame=PriceGame;
const priceInput=new PEngine.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector});
let priceSession=null,priceFeed=null,pricePhysical=false,pricePaused=false,priceLoading=false,pricePhaseValue='disconnected',priceToken=0,priceLastSample=0,priceCooldown=0,priceGuess=500,priceFine=false,priceRunId='',priceEvents=[],priceDialAngle=0,priceRenderKey='',priceFinishedSaved=false,priceMode='party',priceLength='quick',priceMenuMode='',priceEndedEarly=false,priceMarkedRound=-1,priceTVActive=false,priceEnteredFullscreen=false;
const priceText=(id,t)=>{const e=$(id);if(e.textContent!==String(t))e.textContent=String(t)};
const priceMoney=v=>PGame.dollars(Math.round(v));
const pricePrefs=PEngine.safeGet('ballz-price-prefs-v1')||{};
$('priceReverse').checked=!!pricePrefs.reverse;
const priceAudio=new BallZAudio.ShowAudio({volume:Number.isFinite(pricePrefs.volume)?pricePrefs.volume:.42,muted:!!pricePrefs.muted,music:pricePrefs.music!==false});
$('priceMusic').checked=priceAudio.musicEnabled;$('priceVolume').value=String(Math.round(priceAudio.volume*100));
function priceSoundUI(){const silent=priceAudio.muted||priceAudio.volume===0;priceText('priceMute',silent?'Sound off':'Sound on');$('priceMute').setAttribute('aria-pressed',String(silent));priceText('priceVolumeLabel',Math.round(priceAudio.volume*100)+'%');}
function priceSavePrefs(){PEngine.safeSet('ballz-price-prefs-v1',{reverse:$('priceReverse').checked,volume:priceAudio.volume,muted:priceAudio.muted,music:priceAudio.musicEnabled});priceSoundUI();}
$('priceReverse').onchange=priceSavePrefs;
$('priceMusic').onchange=()=>{priceAudio.configure({music:$('priceMusic').checked});priceSavePrefs();};
$('priceVolume').oninput=()=>{priceAudio.configure({volume:Number($('priceVolume').value)/100,muted:false});priceSavePrefs();};
$('priceMute').onclick=()=>{priceAudio.unlock();const silent=priceAudio.muted||priceAudio.volume===0;const volume=silent&&priceAudio.volume===0?.42:priceAudio.volume;priceAudio.configure({muted:!silent,volume});$('priceVolume').value=String(Math.round(volume*100));priceSavePrefs();};
priceSoundUI();
const priceSeenKey=provider=>'ballz-price-seen-v2:'+provider;
function priceLobbyInfo(){const count=Number($('pricePeople').value)||2;for(const option of $('priceLength').options){const label={quick:'Quick',standard:'Standard',long:'Long'}[option.value];option.textContent=label+' · '+PGame.roundCount(count,option.value)+' rounds';}const choice=$('priceEdition').value,total=PriceData.seed.length;const seen=new Set((PEngine.safeGet(priceSeenKey('retail'))||[]).filter(id=>PriceData.seed.some(p=>p.id===id))).size;priceText('pricePackStatus',choice==='online'?'Recent grocery observations. Shorter games may be needed.':choice==='daily'?total+' products · same challenge for everyone today':total+' real-priced products · '+(seen===total?total:total-seen)+' not yet seen in this cycle');}
$('pricePeople').onchange=$('priceEdition').onchange=priceLobbyInfo;priceLobbyInfo();
function priceEventsLog(action,detail='',actor=priceSession?.turn??0){priceEvents.push({time:new Date().toISOString(),action,detail,round:priceSession?.index??0,player:actor});if(priceEvents.length>300)priceEvents.shift()}
function priceResetDial(){priceGuess=500;priceFine=false;priceDialAngle=0;priceText('priceFine','Fine: off');priceText('priceGuess',priceMoney(priceGuess));$('priceDialRing').style.transform='rotate(0deg)';}
function priceReadyInput(){if(pricePhysical&&!pricePaused&&pricePhaseValue==='ready'&&page==='price'){priceInput.start();priceLastSample=performance.now();priceCooldown=performance.now()+650;}}
function pricePause(message){if(!priceSession||priceSession.state==='finished'||!pricePhysical)return;if(priceMenuMode)priceCloseMenu(false);pricePaused=true;priceInput.stop();priceAudio.setScene('off');priceText('priceMotionState',message);$('priceResume').hidden=false; $('priceResume').disabled=pricePhaseValue!=='ready';priceButtons();}
function priceButtons(){
 $('priceTVConnect').hidden=pricePhaseValue!=='disconnected';
 $('priceStartBall').disabled=priceLoading||pricePhaseValue!=='ready';
 $('priceStartDemo').disabled=priceLoading;
 $('priceStartBall').hidden=pricePhaseValue!=='ready';
 $('priceStartDemo').hidden=['ready','connecting','reconnecting','calibrating'].includes(pricePhaseValue);
 priceText('priceLobbyIntro',pricePhaseValue==='ready'?'Your ball is ready. Let’s play.':'Connect the ball to play, or try without a ball.');
 $('priceResume').disabled=pricePhaseValue!=='ready';
 const blocked=pricePaused&&pricePhysical;
 for(const id of ['priceLock','priceChooseRed','priceChooseBlue','pricePredictHigher','pricePredictLower','priceNext','priceMinus','pricePlus','priceFine','pricePassGo'])$(id).disabled=blocked;
 priceText('priceConnection',pricePhaseValue==='ready'?'Ball connected':pricePhaseValue==='connecting'||pricePhaseValue==='reconnecting'?'Connecting ball…':'Ball disconnected');
}
function pricePhase(p){pricePhaseValue=p;if(p!=='ready'&&pricePhysical&&priceSession?.state==='finished'){priceInput.stop();priceAudio.setScene('off');}if(p!=='ready'&&pricePhysical&&priceSession)pricePause('Ball connection paused. Reconnect, then resume this round.');priceButtons()}
function pricePage(old,p){
 if(old==='price'&&p!=='price'){priceCloseMenu(false);document.body.classList.remove('price-active','price-physical','price-route');if(priceTVActive)priceToggleTV();priceToken++;priceLoading=false;priceInput.stop();priceAudio.setScene('off');if(priceSession&&priceSession.state!=='finished'&&pricePhysical)pricePause('Game paused. Resume when you return.');}
 if(p==='price'){priceLobbyInfo();document.body.classList.add('price-route');document.body.classList.toggle('price-active',!!priceSession&&priceSession.state!=='finished');document.body.classList.toggle('price-physical',pricePhysical);priceLobbyPhotos();if(priceSession&&!pricePaused)priceAudio.setScene(priceSession.state==='finished'?'finish':priceSession.state==='reveal'?'reveal':'play');if(typeof remoteOn!=='undefined'&&remoteOn)remoteStop('Remote mode turned off for Price This.');priceButtons();}
}
function priceSourceText(feed){
 if(!feed)return 'US retail edition';
 if(feed.kind==='live')return 'Online observations · loaded '+new Date(feed.asOf).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
 if(feed.kind==='cached'||feed.kind==='stale')return 'Cached Open Prices · '+new Date(feed.asOf).toLocaleDateString();
 return 'US retail edition · checked Dec 20, 2026';
}
async function priceStart(physical){
 if(priceLoading||physical&&pricePhaseValue!=='ready')return;priceAudio.unlock();
 const choice=$('priceEdition').value,players=Number($('pricePeople').value)||1,length=$('priceLength').value||'quick',token=++priceToken;priceLoading=true;priceButtons();
 priceText('priceLobbyStatus',choice==='online'?'Requesting recent USD product observations…':'Preparing the game…');let feed;
 try{
  feed=choice==='online'?await PriceData.registry.load('open-prices',{refresh:true}):PriceData.registry.snapshot('retail');
  if(token!==priceToken||page!=='price')return;
  if(physical&&pricePhaseValue!=='ready')throw Error('Connect your ball again before starting.');
  const key=choice==='daily'?'retail-daily:'+PEngine.dayKey()+':'+players:choice+':'+Date.now()+':'+Math.random();
  const seen=choice==='daily'?[]:PEngine.safeGet(priceSeenKey(feed.provider))||[],opts={length,seen};const rr=players>1?PGame.partyRounds(feed.items,key,players,opts):PGame.rounds(feed.items,key,opts);
  priceSession=players>1?new PEngine.PredictionSession(rr,Array.from({length:players},(_,i)=>'Player '+(i+1)),{answerValue:r=>r.items[0].cents,scorePrediction:600}):new PEngine.ConnectedSession(rr,['You']);
  priceMode=choice;priceLength=length;priceMarkedRound=-1;priceEndedEarly=false;priceFeed=feed;pricePhysical=physical;document.body.classList.add('price-active');document.body.classList.toggle('price-physical',physical);pricePaused=false;priceEvents=[];priceRunId=Date.now().toString(36);priceFinishedSaved=false;priceRenderKey='';priceResetDial();
  $('priceLobby').hidden=true;$('priceFinish').hidden=true;$('pricePlay').hidden=false;$('priceResume').hidden=true;$('priceMenuHint').hidden=!physical;
  priceText('priceEditionStatus',priceSourceText(feed));priceText('priceMotionState',physical?'Blue side up for the dial. Pass the ball when prompted.':'Keyboard mode: left/right adjusts the guess; Enter locks; R/B chooses red/blue.');
  priceEventsLog('start',feed.kind);priceReadyInput();priceRender(true);priceAudio.cue('start');
 }catch(err){if(token===priceToken)priceText('priceLobbyStatus',choice==='online'?'Online pack unavailable: '+err.message+'. Choose the verified US retail edition to play now.':err.message);}
 finally{if(token===priceToken){priceLoading=false;priceButtons()}}
}
function priceScoreList(target,final=false){
 const root=$(target);root.replaceChildren();if(!priceSession)return;
 priceSession.players.forEach((p,i)=>{
  const node=document.createElement('div');node.className=final?'price-result-line':'price-score-person'+(i===priceSession.turn&&priceSession.state!=='reveal'?' active':'');
  const name=document.createElement('span'),points=document.createElement('strong');name.textContent=p.name;
  // Solo engine scores immediately; hide any mid-round points until reveal.
  const hidden=priceSession.state!=='reveal'&&priceSession.state!=='finished'&&!(priceSession instanceof PEngine.PredictionSession)?priceSession.answers.filter(a=>a.player===i).reduce((t,a)=>t+a.points,0):0;
  points.textContent=(p.score-hidden).toLocaleString();node.append(name,points);root.append(node);
 });
}
function priceProductImage(item){const object=document.createElement('div');object.className='price-object';const fallback=()=>{object.replaceChildren();object.classList.remove('photo-loading');object.classList.add('photo-unavailable');const icon=document.createElement('span');icon.textContent=item.icon||'🛒';object.append(icon);};if(item.imageUrl){const img=document.createElement('img');object.classList.add('photo-loading');img.alt=item.name;img.referrerPolicy='no-referrer';img.decoding='async';img.onload=()=>object.classList.remove('photo-loading');img.onerror=fallback;object.append(img);img.src=item.imageUrl;}else fallback();return object;}
function priceProductCard(item,i,round,reveal){
 const box=document.createElement('div');box.className='price-product'+(round.type==='duel'?(i===0?' red':' blue'):'');
 const object=priceProductImage(item),details=document.createElement('div');details.className='price-product-info';
 const category=document.createElement('small');category.textContent=round.type==='duel'?(i===0?'RED · ITEM A':'BLUE · ITEM B'):item.category;
 const h=document.createElement('h3');h.textContent=item.name;const p=document.createElement('p');p.textContent=item.detail;details.append(category,h,p);
 if(reveal){const a=document.createElement('a');a.className='price-source-link';a.target='_blank';a.rel='noopener noreferrer';a.href=item.sourceUrl;a.textContent=item.source+' · '+item.observed+' · '+item.kind;details.append(a);if(round.items.length>1){const v=document.createElement('div');v.className='price-product-price';v.textContent=priceMoney(item.cents);details.append(v);}
 if(item.imageUrl){const credit=document.createElement(item.imageSourceUrl?'a':'span');credit.className='price-photo-credit';credit.textContent='Photo: '+item.imageCredit;if(item.imageSourceUrl){credit.href=item.imageSourceUrl;credit.target='_blank';credit.rel='noopener noreferrer';}details.append(credit);}}
 box.append(object,details);return box;
}
function priceLobbyPhotos(){const root=$('priceLobbyProducts');if(root.children.length)return;const ids=['target-91025668','target-14151826','target-10291925'];for(const id of ids){const item=PriceData.seed.find(p=>p.id===id);if(item)root.append(priceProductImage(item));}}
function priceSetTV(active){priceTVActive=active;document.body.classList.toggle('price-tv',active&&page==='price');$('priceTV').setAttribute('aria-pressed',String(active));$('priceTV').replaceChildren();const icon=document.createElement('span');icon.className='price-tv-icon';icon.setAttribute('aria-hidden','true');$('priceTV').append(icon,document.createTextNode(active?' Exit TV mode':' TV mode'));}
async function priceToggleTV(){if(priceTVActive){priceSetTV(false);if(document.fullscreenElement&&priceEnteredFullscreen){try{await document.exitFullscreen()}catch{}}priceEnteredFullscreen=false;return;}priceSetTV(true);try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen){await document.documentElement.requestFullscreen();priceEnteredFullscreen=true;}}catch{priceEnteredFullscreen=false;}try{window.scrollTo(0,0)}catch{}}
$('priceTV').onclick=priceToggleTV;
$('priceTVConnect').onclick=()=>$('connect').click();
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&priceEnteredFullscreen){priceEnteredFullscreen=false;priceSetTV(false)}});
function priceRender(force=false){
 if(!priceSession)return;const s=priceSession,r=s.current,state=s.state,party=s instanceof PEngine.PredictionSession;
 if(state==='finished'){priceFinish();return;}priceAudio.setScene(state==='reveal'?'reveal':'play');
 if(priceMarkedRound!==s.index){priceMarkedRound=s.index;const key=priceSeenKey(priceFeed.provider),seen=PEngine.safeGet(key)||[];PEngine.safeSet(key,PGame.markSeen(priceFeed.items,seen,r.items.map(p=>p.id)));}const key=s.index+':'+s.turn+':'+state;
 if(!force&&key===priceRenderKey)return;priceRenderKey=key;
 priceText('priceRound','Round '+(s.index+1)+' / '+s.rounds.length);$('priceRoundBody').dataset.state=state;$('priceRoundBody').dataset.items=String(r.items.length);const track=$('priceRoundTrack');track.replaceChildren();for(let i=0;i<s.rounds.length;i++){const mark=document.createElement('i');mark.className=i<s.index?'complete':i===s.index?'current':'';track.append(mark);}
 priceText('priceRoundTitle',party?'Pass & Predict':r.type==='dial'?'Price dial':r.type==='duel'?'Price duel':'Basket total');
 priceScoreList('priceScores');priceText('priceTurn',state==='reveal'?'The reveal':party?s.player.name+(state==='estimate'?' · your guess':' · your prediction'):s.player.name);
 $('pricePass').hidden=true;$('priceRoundBody').hidden=false;
 $('priceDialPanel').hidden=!(state==='answer'&&r.type!=='duel'||state==='estimate');
 $('priceDuelPanel').hidden=!(state==='answer'&&r.type==='duel');
 $('pricePrediction').hidden=state!=='predict';
 $('priceResult').hidden=state!=='reveal';
 priceText('priceQuestion',state==='reveal'?'And the price is…':state==='predict'?'Higher or lower?':r.type==='duel'?'Which item costs more?':r.type==='basket'?'What is the combined price?':'How much does it cost?');
 const products=$('priceProducts');products.className='price-products'+(r.items.length===1?' single':'');const productKey=priceRunId+':'+s.index+':'+(state==='reveal'?'reveal':'hidden');if(products.dataset.key!==productKey){products.dataset.key=productKey;products.replaceChildren();r.items.forEach((p,i)=>products.append(priceProductCard(p,i,r,state==='reveal')));}
 if(state==='estimate'||state==='answer'){for(const p of s.rounds[s.index+1]?.items||[]){if(p.imageUrl&&typeof Image==='function'){const image=new Image();image.referrerPolicy='no-referrer';image.src=p.imageUrl;}}}
 if(state==='predict'){
  priceText('pricePredictionWho',s.players[s.estimator].name+' guessed');priceText('pricePredictionGuess',priceMoney(s.estimate));priceText('pricePredictionPrompt','Is the actual price higher or lower?');
 }
 if(state==='reveal')priceReveal();
 priceButtons();
}
function priceReveal(){
 const s=priceSession,r=s.current,entry=s.history.at(-1),answers=entry.answers;
 let title='',summary='';
 if(s instanceof PEngine.PredictionSession){title=priceMoney(entry.actual);summary=entry.correct==='exact'?'A bullseye! Exact price. Predictors receive half points.':'The actual price was '+entry.correct+' than the guess of '+priceMoney(entry.estimate)+'.';}
 else if(r.type==='duel'){const a=r.items[0],b=r.items[1];title=a.cents===b.cents?'It’s a tie':a.cents>b.cents?'Red was higher':'Blue was higher';summary=priceMoney(a.cents)+' vs. '+priceMoney(b.cents);}
 else {const actual=r.items.reduce((acc,p)=>acc+p.cents,0);title=priceMoney(actual);const first=answers[0];summary='You guessed '+priceMoney(first.answer)+' · '+(first.difference===0?'Exact price!':priceMoney(Math.abs(first.difference))+' away');}
 priceText('priceAnswer',title);priceText('priceResultSummary',summary);const root=$('priceResultScores');root.replaceChildren();
 for(const a of answers){const line=document.createElement('div');line.className='price-result-line';const label=document.createElement('span'),pts=document.createElement('strong');const val=a.role==='prediction'?a.direction:typeof a.answer==='number'&&r.type!=='duel'?priceMoney(a.answer):a.answer===0?'Red':'Blue';label.textContent=s.players[a.player].name+' · '+val;pts.textContent='+'+Math.round(a.points).toLocaleString();line.append(label,pts);root.append(line)}
 priceText('priceNext',s.index===s.rounds.length-1?'See results · blue tap':'Next round · blue tap');
 let cue='neutral';
 if(s instanceof PEngine.PredictionSession){if(entry.correct==='exact')cue='perfect';else{const predictions=answers.filter(a=>a.role==='prediction'),correct=predictions.filter(a=>a.points>0).length;cue=correct===predictions.length?'success':correct===0?'miss':'neutral';}}
 else if(r.type==='duel')cue=answers[0].correct==='tie'?'neutral':answers[0].points>0?'success':'miss';
 else cue=answers[0].difference===0?'perfect':answers[0].points>=800?'success':answers[0].points<450?'miss':'neutral';
 priceAudio.cue(cue);
}
function priceAllowed(){return priceSession&&priceSession.state!=='finished'&&!pricePaused&&!priceMenuMode&&page==='price'}
function priceSetGuess(amount){const before=priceGuess;priceGuess=PEngine.clamp(amount,0,100000);priceAudio.tick(before,priceGuess,priceFine);priceText('priceGuess',priceMoney(priceGuess))}
function priceGuessAction(src){
 if(!priceAllowed()||!['answer','estimate'].includes(priceSession.state)||priceSession.current.type==='duel')return;
 const guess=Math.round(priceGuess),actor=priceSession.turn;if(priceSession instanceof PEngine.PredictionSession){if(!priceSession.submitEstimate(guess))return;priceEventsLog('estimate-locked',src,actor);priceCooldown=performance.now()+900;priceRender(true);priceAudio.cue('lock');}
 else{const result=priceSession.submit(guess,PGame.evaluate);if(!result)return;priceEventsLog('guess-locked',src,actor);priceCooldown=performance.now()+850;priceRender(true);if(result.state!=='reveal')priceAudio.cue('lock');}
}
function priceChoose(i,src){
 if(!priceAllowed())return;const s=priceSession,actor=s.turn;
 if(s.state==='predict'){if(!s.predict(i===1?'higher':'lower'))return;priceEventsLog('prediction-locked',src,actor);priceCooldown=performance.now()+900;priceRender(true);if(s.state!=='reveal')priceAudio.cue('lock');}
 else if(s.state==='answer'&&s.current.type==='duel'){if(!s.submit(i,PGame.evaluate))return;priceEventsLog('duel-locked',src,actor);priceCooldown=performance.now()+850;priceRender(true);}
}
function priceNextRound(){if(!priceAllowed()||priceSession.state!=='reveal')return;priceSession.next();try{window.scrollTo(0,0)}catch{}priceCooldown=performance.now()+800;priceResetDial();priceRender(true);if(priceSession.state!=='finished')priceAudio.cue('next');}
function priceToggleFine(){priceFine=!priceFine;priceAudio.cue('fine');priceText('priceFine',priceFine?'Fine: on':'Fine: off');priceText('priceMotionState',priceFine?'Fine dial: slow, precise cents.':'Normal dial: twist faster for larger price changes.')}
function priceFinish(){
 priceAudio.setScene('finish');priceInput.stop();document.body.classList.remove('price-active');$('pricePlay').hidden=true;$('priceFinish').hidden=false;$('priceLobby').hidden=true;const s=priceSession,sorted=[...s.players].sort((a,b)=>b.score-a.score),top=sorted.filter(p=>p.score===sorted[0].score);
 priceText('priceFinishLabel',priceEndedEarly?'GAME ENDED · '+s.history.length+(s.history.length===1?' ROUND COMPLETE':' ROUNDS COMPLETE'):'FINAL SCORE');priceText('priceWinner',priceEndedEarly&&!s.history.length?'Game ended':s.players.length===1?'You scored '+sorted[0].score.toLocaleString():top.length>1?'It’s a tie!':top[0].name+(priceEndedEarly?' leads!':' wins!'));priceScoreList('priceFinalScores',true);
 if(!priceFinishedSaved){const key='ballz-price-records-v1',history=PEngine.safeGet(key)||[];history.push({id:priceRunId,day:PEngine.dayKey(),provider:priceFeed.provider,kind:priceFeed.kind,mode:priceMode,physical:pricePhysical,scores:s.players,rounds:s.history.length,length:priceLength,endedEarly:priceEndedEarly});PEngine.safeSet(key,history.slice(-60));priceFinishedSaved=true;priceEventsLog('finished');priceAudio.cue('finish');}
 const best=(PEngine.safeGet('ballz-price-records-v1')||[]).filter(x=>x.scores?.length===s.players.length&&x.physical===pricePhysical&&x.mode===priceMode&&x.provider===priceFeed.provider&&(x.length||'quick')===priceLength&&!x.endedEarly).flatMap(x=>x.scores.map(y=>y.score));priceText('priceBest',best.length?'Best completed score for this format: '+Math.max(...best).toLocaleString()+' points.':'No completed game record for this format yet.');priceText('priceFinishHint',pricePhysical?'Tap blue for another game · Tap red for setup':'');if(pricePhysical&&pricePhaseValue==='ready'){pricePaused=false;priceReadyInput();priceCooldown=performance.now()+1100;}
}
function priceReset(){priceCloseMenu(false);priceAudio.setScene('off');document.body.classList.remove('price-active','price-physical');priceInput.stop();priceToken++;priceSession=null;pricePaused=false;priceLoading=false;$('priceLobby').hidden=false;$('pricePlay').hidden=true;$('priceFinish').hidden=true;$('priceResume').hidden=true;priceText('priceEditionStatus','US retail edition');priceText('priceLobbyStatus','Choose an edition and play again.');priceLobbyInfo();priceButtons();}
function priceReplayReady(){return pricePhysical&&priceSession?.state==='finished'&&page==='price'&&pricePhaseValue==='ready'&&!pricePaused&&priceInput.enabled;}
function priceReplayNew(){const physical=pricePhysical;priceReset();if($('priceEdition').value==='daily')$('priceEdition').value='party';return priceStart(physical);}
function priceOpenMenu(){if(!priceSession||priceSession.state==='finished'||page!=='price')return;priceMenuMode='menu';$('priceMenu').hidden=false;$('priceMenuOptions').hidden=false;$('priceMenuConfirm').hidden=true;priceText('priceMenuTitle','Game paused');priceText('priceMenuMessage','Keep playing, start fresh, or see the current scores.');priceAudio.setScene('off');priceCooldown=performance.now()+700;priceEventsLog('menu-open');try{$('priceContinue').focus()}catch{}}
function priceCloseMenu(resume=true){const was=priceMenuMode;priceMenuMode='';$('priceMenu').hidden=true;if(was&&resume&&priceSession&&!pricePaused&&page==='price'){priceCooldown=performance.now()+700;priceAudio.setScene(priceSession.state==='reveal'?'reveal':'play');}}
function priceAskMenu(mode){if(!priceMenuMode||!['restart','end'].includes(mode))return;priceMenuMode=mode;$('priceMenuOptions').hidden=true;$('priceMenuConfirm').hidden=false;priceText('priceMenuTitle',mode==='restart'?'Restart game?':'End game?');priceText('priceMenuMessage',mode==='restart'?'Start with new products and reset every score.':'Finish now and keep the scores from completed rounds.');priceCooldown=performance.now()+700;try{$('priceCancel').focus()}catch{}}
function priceConfirmMenu(){const mode=priceMenuMode;if(mode==='restart'){priceEventsLog('restart-confirmed');priceCloseMenu(false);return priceReplayNew();}if(mode==='end'){priceEventsLog('end-game-confirmed');priceCloseMenu(false);priceEndedEarly=true;priceSession.state='finished';priceFinish();}}
function priceMenuInput(){return pricePhysical&&!!priceMenuMode&&!!priceSession&&!pricePaused&&pricePhaseValue==='ready'&&page==='price';}
function priceMenuBall(now){if(now-priceLastSample>1200){priceCloseMenu(false);pricePause('No recent sensor data. Resume when the ball is connected.');return;}const d=priceInput.drain();if(d.events.some(e=>e.type==='flight'||e.type==='signalLost')){priceCloseMenu(false);pricePause('Ball left your hand or signal became invalid. Hold it securely, then resume.');return;}if(now<priceCooldown)return;const tap=d.events.find(e=>e.type==='tap');if(!tap)return;if(priceMenuMode==='menu'){if(tap.color==='groove')priceCloseMenu();else if(tap.color==='blue')priceAskMenu('restart');else if(tap.color==='red')priceAskMenu('end');}else if(tap.color==='blue')priceConfirmMenu();else if(tap.color==='red'||tap.color==='groove')priceOpenMenu();}
function priceSample(a,g,dt){if(!pricePhysical||(!priceAllowed()&&!priceReplayReady()&&!priceMenuInput()))return;priceLastSample=performance.now();priceInput.push(a,g,dt);}
function priceFrame(now){
 if(priceMenuInput()){priceMenuBall(now);return;}
 if(priceReplayReady()){if(now-priceLastSample>1200){priceInput.stop();return;}const d=priceInput.drain();if(now<priceCooldown)return;const e=d.events.find(e=>e.type==='tap'&&(e.color==='blue'||e.color==='red'));if(e){if(e.color==='blue')priceReplayNew();else priceReset();}return;}
 if(!pricePhysical||!priceAllowed())return;
 if(now-priceLastSample>1200){pricePause('No recent sensor data. Resume when the ball is connected.');return;}
 const signals=priceInput.drain(),s=priceSession;
 if(signals.events.some(e=>e.type==='flight'||e.type==='signalLost')){pricePause('Ball left your hand or signal became invalid. Hold it securely, then resume.');return;}
 if(now<priceCooldown)return;
 if(s.state==='estimate'||s.state==='answer'&&s.current.type!=='duel'){
  const direction=$('priceReverse').checked?-1:1,delta=priceFine?signals.rawTwist*100:signals.twist*100;
  if(Math.abs(delta)>.001){priceSetGuess(priceGuess+direction*delta);priceDialAngle+=signals.rawTwist*360*direction;$('priceDialRing').style.transform='rotate('+priceDialAngle+'deg)';}
 }
 for(const e of signals.events){
  if(e.type!=='tap')continue;
  if(e.color==='groove'){priceOpenMenu();break;}
  if(s.state==='reveal'&&e.color==='blue'){priceNextRound();break;}
  if(s.state==='predict'){priceChoose(e.color==='blue'?1:0,'ball');break;}
  if(s.state==='answer'&&s.current.type==='duel'){priceChoose(e.color==='blue'?1:0,'ball');break;}
  if(['answer','estimate'].includes(s.state)){if(e.color==='blue'){priceGuessAction('ball');break;}if(e.color==='red'){priceToggleFine();priceCooldown=now+500;break;}}
 }
}
function priceExport(){if(!priceSession)return;const a=document.createElement('a'),blob=new Blob([JSON.stringify({format:'BallZ connected Price This test v1',provider:priceFeed.provider,sourceKind:priceFeed.kind,sourceAsOf:priceFeed.asOf,physical:pricePhysical,mode:priceMode,length:priceLength,endedEarly:priceEndedEarly,players:priceSession.players,rounds:priceSession.history,events:priceEvents},null,2)],{type:'application/json'});a.href=URL.createObjectURL(blob);a.download='BallZ-price-this-'+priceRunId+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('priceStartBall').onclick=()=>priceStart(true);$('priceStartDemo').onclick=()=>{if(pricePhaseValue!=='ready'&&!$('priceStartDemo').hidden)priceStart(false)};
$('priceMinus').onclick=()=>priceAllowed()&&priceSetGuess(priceGuess-(priceFine?1:25));$('pricePlus').onclick=()=>priceAllowed()&&priceSetGuess(priceGuess+(priceFine?1:25));$('priceFine').onclick=()=>priceAllowed()&&priceToggleFine();$('priceLock').onclick=()=>priceGuessAction('button');
$('priceChooseRed').onclick=()=>priceChoose(0,'button');$('priceChooseBlue').onclick=()=>priceChoose(1,'button');$('pricePredictLower').onclick=()=>priceChoose(0,'button');$('pricePredictHigher').onclick=()=>priceChoose(1,'button');
$('priceNext').onclick=priceNextRound;$('priceExit').onclick=priceOpenMenu;$('priceContinue').onclick=()=>priceCloseMenu();$('priceRestart').onclick=()=>priceAskMenu('restart');$('priceEnd').onclick=()=>priceAskMenu('end');$('priceCancel').onclick=priceOpenMenu;$('priceConfirm').onclick=priceConfirmMenu;$('priceReplay').onclick=priceReplayNew;$('priceFinishLobby').onclick=priceReset;$('priceExport').onclick=priceExport;
$('priceResume').onclick=()=>{if(pricePhaseValue==='ready'&&priceSession){pricePaused=false;$('priceResume').hidden=true;priceText('priceMotionState','Ball ready. Continue the round.');priceReadyInput();priceAudio.unlock();priceAudio.setScene(priceSession.state==='reveal'?'reveal':'play');priceButtons();}};
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&page==='price'&&priceSession&&priceSession.state!=='finished'&&!document.fullscreenElement){e.preventDefault();if(priceMenuMode)priceCloseMenu();else priceOpenMenu();return;}
 if(!priceAllowed()||pricePhysical||e.repeat||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(e.target?.tagName))return;const s=priceSession,key=e.key.toLowerCase();
 if(key==='enter'){e.preventDefault();if(s.state==='reveal')priceNextRound();else priceGuessAction('keyboard');}
 else if(['arrowleft','arrowright'].includes(key)&&['answer','estimate'].includes(s.state)&&s.current.type!=='duel'){e.preventDefault();priceSetGuess(priceGuess+(key==='arrowright'?1:-1)*(priceFine?1:25));}
 else if(key==='r'||key==='b'){if(s.state==='predict'||s.state==='answer'&&s.current.type==='duel')priceChoose(key==='b'?1:0,'keyboard');else if(key==='b')priceGuessAction('keyboard');else priceToggleFine();}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden){priceAudio.setScene('off');if(pricePhysical&&priceSession){if(priceSession.state==='finished')priceInput.stop();else pricePause('Tab hidden. Resume when you return.');}}else if(page==='price'&&priceSession&&!pricePaused&&!pricePhysical&&!priceMenuMode)priceAudio.setScene(priceSession.state==='finished'?'finish':priceSession.state==='reveal'?'reveal':'play');});
