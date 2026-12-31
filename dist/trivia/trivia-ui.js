/* Multiplayer wiring and Trivia presentation. The primary ball enters through
   the normal onMotion callback; the guest never enters other game callbacks. */
(()=>{
 'use strict';
 const $=id=>document.getElementById(id),root=$('trivia');
 if(!root||!window.BallZMultiLink||!window.BallZTriviaGame||!window.BallZTriviaData)return;
 const now=()=>performance.now(),primary=()=>{
  const id=typeof device!=='undefined'?device?.id||null:null;
  const linked=typeof device!=='undefined'&&!!device?.gatt.connected;
  const ready=linked&&typeof phase!=='undefined'&&phase==='ready'&&typeof calDone!=='undefined'&&calDone&&typeof lastAt!=='undefined'&&now()-lastAt<1500;
  return {id,ready:!!ready,phase:typeof phase!=='undefined'?phase:'disconnected',linked,supported:!!navigator.bluetooth};
 };
 const text=(el,copy)=>{if(el&&el.textContent!==copy)el.textContent=copy;};
 const sound=k=>window.BallZConsoleTone?.(k);
 // Ryan calls only recorded, game-neutral moments: the countdown, the final
 // question, five seconds left, time's up and the finish.
 const voice=(words,priority=2)=>window.BallZVoice?.speak(words,{channel:'trivia',priority,replace:true,volume:.62,maxAge:1200,valid:()=>route&&!document.hidden});
 const points=n=>Number(n||0).toLocaleString('en-US');
 const COUNTDOWN=[['3','Three.'],['2','Two.'],['1','One.'],['Go!','Go!']],COUNT_STEP=850;
 const BEST_KEY='ballz-trivia-best-v1';
 const readBest=()=>{try{const v=JSON.parse(localStorage.getItem(BEST_KEY));return v&&typeof v==='object'?v:{};}catch{return {};}};
 const saveBest=(level,score)=>{try{const v=readBest();v[level]=score;localStorage.setItem(BEST_KEY,JSON.stringify(v));}catch{}};
 function showBest(){const el=$('triviaBest');if(!el)return;const b=readBest()[mode];el.hidden=multiplayer||!(b>0);text(el,'Your best on '+(mode==='kids'?'Easy':'Challenging')+': '+points(b)+' points');}
 function flyPoints(p,total){const el=$('triviaFly'+(p+1));if(!el||!total)return;el.textContent='+'+points(total);el.classList.remove('trivia-fly-on');void el.offsetWidth;el.classList.add('trivia-fly-on');}
 const nav=()=>new BallZMenuMotion.ButtonNavigation(new BallZInternet.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true});
 const players=[nav(),nav()];
 let pauseMenu=null;
 let route=false,multiplayer=false,mode='kids',match=null,loading=false,loadEpoch=0,pausedWhy='',focus=0,lastState='',renderedQuestion=-1,frame=0,lastRender='',imageReady=false,revealedRound=-1,wrongUntil=0,countFrom=0,countStep=-1,lastSecs=-1,warnedRound=-1,finalCalled=-1;
 // Every visit starts a new game: nothing is saved to resume later.
 // Clear the retired save slots so an old saved game never shows.
 const game=BallZTriviaGame;
 for(const id of ['trivia','trivia-duel']){window.BallZPlatform?.createStore(id)?.clear();window.BallZPlatform?.register(id,{resumeLabel:()=>null});}
 const link=BallZMultiLink.create({bluetooth:navigator.bluetooth,primary,Decoder:Ball2Decoder,calibration:BallZCalibration,activated:()=>!!navigator.userActivation?.isActive,
  onChange:()=>refreshConnections(true),onSample:(a,g,dt,up)=>{if(remoteSeat()===1)window.BallZMenuGuest?.(a,g,dt,up);sample(1,a,g,dt,up);window.BallZSecondBall?.emit(a,g,dt,up);}});
 // Either player can hold the remote: the one ball that works the menus.
 // Player numbers, answers and scores never move with it.
 let remote=0;
 function remoteSeat(){return remote===1&&link.snapshot().ready?1:0;}
 function setRemote(seat){
  const next=seat===1?1:0;if(next===1&&!bothReady())return false;
  if(remote===next)return true;
  remote=next;players[next].start();window.BallZMenuGuest?.reset();refreshConnections(true);return true;
 }
 function ids(){return [primary().id,link.snapshot().id];}
 function bothReady(){const p=primary(),s=link.snapshot();return p.ready&&s.ready&&p.id!==s.id;}
 function activeIds(){return multiplayer?ids():[primary().id];}
 function requiredReady(){return multiplayer?bothReady():primary().ready;}
 function samePlayers(){const active=activeIds();return !!match&&active.length===match.players.length&&active.every((id,i)=>id===match.players[i]);}
 function guestCard(parent){
  if(!parent||parent.querySelector('.bz-trivia-guest'))return;
  const card=document.createElement('div');card.className='bz-pair-card bz-main-ball bz-trivia-guest';
  card.innerHTML='<i class="bz-pair-orb" aria-hidden="true"></i><div><strong data-guest-title>Player 2</strong><small data-guest-device></small><span data-guest-detail role="status"></span><progress data-guest-progress max="1" value="0" aria-label="Ball 2 alignment" hidden></progress></div><button type="button" class="bz-pair-action" data-guest-action data-remote-safe="true">Connect ball 2</button><button type="button" class="bz-guest-choose" data-guest-choose data-remote-safe="true" hidden>Choose a different ball</button>';
  card.querySelector('button').addEventListener('click',()=>{
   const s=link.snapshot();
   if(s.busy||s.connected&&s.phase!=='stale'){link.disconnect();return;}
   if(!primary().ready)return;
   if(navigator.userActivation?.isActive===false&&!s.id){text(card.querySelector('[data-guest-detail]'),'Click Connect to open Bluetooth.');return;}
   // Reconnect the same authorized ball if possible. An explicit disconnect
   // clears this handle, so the next Connect opens the chooser.
   if(s.phase==='stale'){link.connect({retry:true});return;}
   if(!s.id&&navigator.userActivation?.isActive===false)return;
   link.connect({retry:!!s.id});
  });
  card.querySelector('[data-guest-choose]').addEventListener('click',()=>{if(navigator.userActivation?.isActive===false||!primary().ready)return;link.disconnect();link.connect();});
  parent.append(card);refreshCards();
 }
 function refreshCards(){
  const p=primary(),s=link.snapshot();
  for(const card of document.querySelectorAll('.bz-trivia-guest')){
   card.dataset.state=s.phase;const btn=card.querySelector('button');
   const inTrivia=!!card.closest('#trivia');
   text(card.querySelector('[data-guest-title]'),inTrivia?'Player 2':s.ready?'Ball 2 ready!':'Ball 2');
   const deviceName=card.querySelector('[data-guest-device]');text(deviceName,s.id?(typeof ballLabel==='function'?ballLabel(s):s.name):'');deviceName.hidden=!s.id;
   text(card.querySelector('[data-guest-detail]'),!p.supported?'Use Chrome with Bluetooth.':!p.ready&&!s.connected&&!s.busy?'Next: connect a different ball.':s.ready?'Ready!':s.detail);
   text(btn,s.busy?'Cancel':s.connected&&s.phase!=='stale'?'Disconnect':s.id?'Try again':'Connect ball 2');
   btn.hidden=!s.supported||s.ready;btn.disabled=!s.busy&&!s.connected&&!p.ready;
   const progress=card.querySelector('[data-guest-progress]');progress.hidden=s.phase!=='calibrating';progress.value=s.progress||0;
   const choose=card.querySelector('[data-guest-choose]');choose.hidden=!(s.id&&!s.connected&&!s.busy&&p.ready&&s.supported);
  }
  const first=$('triviaP1Status'),firstBtn=$('triviaConnect1');
  if(first){first.dataset.state=p.ready?'ready':p.phase;text(first,p.ready?'Ready!':p.phase==='calibrating'?'Hold ball 1 still. Almost ready!':p.phase==='ready'?'Motion stopped. Reconnect ball 1.':p.phase==='connecting'||p.phase==='reconnecting'?'Connecting…':'Connect this ball first.');
   firstBtn.hidden=p.ready||!p.supported||['connecting','reconnecting','calibrating'].includes(p.phase);firstBtn.disabled=firstBtn.hidden;text(firstBtn,p.phase==='ready'?'Try again':multiplayer?'Connect ball 1':'Connect');}
  
  // Solo play needs no redundant card after the primary ball is ready.
  $('triviaPairing').hidden=!multiplayer&&p.ready;
  $('triviaGuestSlot').hidden=!multiplayer;
  const play=$('triviaStart');if(play){play.disabled=loading||!requiredReady();text(play,multiplayer?'Let’s play!':'Play');}
  if($('triviaLobbyStatus'))text($('triviaLobbyStatus'),loading?'Getting questions ready…':!p.supported?'Use Chrome with Bluetooth.':requiredReady()?(multiplayer?'Both players ready. Pick your questions!':'Tap green on Easy or Challenging to play.') :!p.ready?multiplayer?'1. Connect Player 1’s ball.':'Connect and align Ball2.':s.phase==='calibrating'?'2. Rest Player 2’s ball on a table.':s.busy?'2. Getting Player 2’s ball ready…':s.phase==='error'||s.phase==='stale'||s.id?'2. Try Player 2’s ball again.':'2. Connect Player 2’s ball.');
 }
 function refreshConnections(force=false){
  const p=primary(),s=link.snapshot(),key=JSON.stringify([p.id,p.phase,p.ready,p.supported,s.id,s.phase,s.ready,s.detail,s.progress]);
  if(!force&&key===lastState)return;lastState=key;refreshCards();
  if(route&&!match&&primary().ready&&!$('triviaLobby').querySelector('.trivia-focus'))focusMode();
  document.dispatchEvent(new Event('ballz:multiplayer'));
  if(route&&match&&match.phase!=='finished'&&(!requiredReady()||!samePlayers()))pause(!samePlayers()&&requiredReady()?'A different ball is connected.':multiplayer?'A ball needs to reconnect.':'Your ball needs to reconnect.');
  if(route&&match?.pausedAt!==null&&match)renderPause();
 }
 window.BallZMultiplayer={snapshot:()=>({primary:primary(),secondary:link.snapshot(),ready:bothReady()}),mountGuest:guestCard,releaseForPrimary:id=>link.releaseForPrimary(id),disconnectGuest:()=>link.disconnect(),remoteSeat,setRemote,
  disconnectPrimary:()=>{const d=link.handoff();return typeof adoptBall==='function'&&adoptBall(d);},diagnostics:()=>link.diagnostics()};
 function selectMode(next,quiet=false){if(!['kids','adults'].includes(next))return;mode=next;for(const b of root.querySelectorAll('[data-trivia-mode]'))b.setAttribute('aria-pressed',String(b.dataset.triviaMode===mode));if(!quiet)sound('move');showBest();}
 // One tap on a difficulty card starts the game, like Racing, Bowling and Putt Club.
 function playMode(next){const ready=requiredReady()&&!loading;selectMode(next,ready);if(ready)start();}
 function focusMode(){const list=visibleButtons(),i=list.findIndex(b=>b.dataset.triviaMode===mode);focusMenu(i<0?0:i,false);}
 function visibleButtons(){
  const panel=match?.pausedAt!==null&&match?$('triviaPause'):match?.phase==='finished'?$('triviaFinish'):$('triviaLobby');
  return [...panel.querySelectorAll('button')].filter(b=>!b.hidden&&!b.disabled&&!b.closest('[hidden]')&&b.getClientRects().length);
 }
 function focusMenu(next,moveFocus=true){const list=visibleButtons();if(!list.length)return;focus=(next+list.length)%list.length;for(const b of root.querySelectorAll('.trivia-focus'))b.classList.remove('trivia-focus');const el=list[focus];el.classList.add('trivia-focus');if(moveFocus)el.focus({preventScroll:true});}
 const directMenu=window.BallZDirectMenu;
 directMenu?.register('trivia',()=>{
  if(!route||!primary().ready||!match||pauseMenu?.open||(match.pausedAt===null&&match.phase!=='finished'))return null;
  const list=visibleButtons().filter(b=>!b.matches('[data-guest-action],[data-guest-choose],#triviaConnect1,#triviaReconnect1'));
  const kind=match.phase==='finished'?'results':'pause';
  return {key:kind,kind,items:directMenu.build(list).map(x=>({...x,confirmTwice:kind==='pause'&&x.id==='triviaNewGame'}))};
 });
 function menuAction(action){
  if(action==='menu')return;
  if((action==='back'||action==='menu')&&directMenu?.cancel('trivia'))return;
  if(directMenu?.dispatch('trivia',action))return;
  const list=visibleButtons();if(!list.length)return;
  if(action==='left'||action==='right'){directMenu?.cancelSelection?.('trivia');sound(action);focusMenu(focus+(action==='right'?1:-1));}
  else if(action==='select'){
   let b=list.find(el=>el.classList.contains('trivia-focus'))||list[Math.min(focus,list.length-1)];
   if(b?.matches('[data-guest-action],[data-guest-choose],#triviaConnect1,#triviaReconnect1')&&navigator.userActivation?.isActive===false){
    // Native Bluetooth permission must be activated by the browser user.
    if(b.matches('[data-guest-action]')&&(link.snapshot().id||link.snapshot().busy))b.click();else{sound('unavailable');if(match&&match.pausedAt!==null)text($('triviaPauseStatus'),'Click Connect to open Bluetooth.');else text($('triviaLobbyStatus'),'Click Connect to open Bluetooth.');}
    return;
   }
   if(b)directMenu?.select?.(b,undefined,'trivia')??b.click();
  }else if(action==='back'||action==='menu'){
   if(match&&match.pausedAt!==null){if(requiredReady()&&samePlayers())resume();}else showPage('home');
  }
 }
 function resetInputs(){for(const n of players)n.start();focus=0;}
 function sample(i,a,g,dt,up){
  if(!route||document.hidden||i===1&&!multiplayer)return;
  if(i===0&&!primary().ready)return;
  if(i===1&&!link.snapshot().ready)return;
  const n=players[i];const playing=!!match&&match.phase!=='finished'&&match.pausedAt===null;if(!!n.gameplayPause!==playing){n.setGameplayPause(playing);n.start();}if(!n.active)n.start();n.push(a,g,dt,up);const {action}=n.frame();if(!action)return;
  if(action==='fault'){n.start();if(match?.phase==='question'&&match.pausedAt===null)pause(multiplayer?'Hold both balls still, then continue.':'Hold your ball still, then continue.');return;}
  if(pauseMenu?.open){if(i===remoteSeat())pauseMenu.action(action,'ball');return;}
  if(!match||match.phase==='finished'||match.pausedAt!==null){if(i===remoteSeat())menuAction(action);return;}
  if(!requiredReady()||!samePlayers()){pause(multiplayer?'Reconnect both original balls.':'Reconnect your original ball.');return;}
  if(action==='menu'){pause('Game paused.');sound('back');return;}
  const answer=BallZTriviaGame.answerForAction(action);
  if(answer!==null)submitAnswer(i,answer);
 }
 function submitAnswer(i,answer){
  const time=now();
  if(!match||!requiredReady()||!samePlayers()||!match.guess(i,answer,time))return false;
  // In a 2-ball game the round stays open for the other player, so lock in
  // quietly without showing whether the answer was right.
  if(match.phase==='question')sound('move');
  render(true);return true;
 }
 function imageLoad(q){
  if(q.kind!=='photo')return Promise.resolve(true);
  return new Promise(resolve=>{const img=new Image();let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(t);resolve(ok);};const t=setTimeout(()=>finish(false),4000);img.onload=()=>finish(true);img.onerror=()=>finish(false);img.src='trivia/photos/'+q.image+'.webp';if(img.complete&&img.naturalWidth)finish(true);});
 }
 // Remember what this browser has played so new games bring new questions.
 const SEEN_KEY='ballz-trivia-seen';
 function readSeen(){try{const v=JSON.parse(localStorage.getItem(SEEN_KEY));return new Set(Array.isArray(v)?v.filter(x=>typeof x==='string'):[]);}catch{return new Set();}}
 function saveSeen(seen){try{localStorage.setItem(SEEN_KEY,JSON.stringify([...seen]));}catch{}}
 async function start(){
  if(!route||loading||!requiredReady())return;
  const original=activeIds(),run=++loadEpoch;loading=true;refreshCards();
  const seen=readSeen(),questions=BallZTriviaGame.deck(BallZTriviaData,mode,Math.random,seen);saveSeen(seen);
  const loaded=await Promise.all(questions.map(imageLoad));
  if(run!==loadEpoch)return;
  loading=false;
  if(!route||!requiredReady()||activeIds().some((v,i)=>v!==original[i])){refreshCards();return;}
  const fallback=BallZTriviaGame.mix(BallZTriviaData[mode].filter(q=>q.kind==='fact'&&!questions.some(x=>x.prompt===q.prompt)),Math.random);
  loaded.forEach((ok,i)=>{if(!ok){const q=fallback.pop(),options=BallZTriviaGame.mix(q.options,Math.random);questions[i]={...q,options,correct:options.indexOf(q.answer)};}});
  match=new BallZTriviaGame.Duel(questions,original,now(),mode);countFrom=now();countStep=-1;renderedQuestion=-1;revealedRound=-1;lastRender='';resetInputs();
  $('triviaLobby').hidden=true;$('triviaFinish').hidden=true;$('triviaPause').hidden=true;$('triviaPlay').hidden=false;$('triviaMenu').hidden=false;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;
  $('triviaCountdown').hidden=false;sound('confirm');render(true);
 }
 function lobby(){
  pauseMenu?.hide();++loadEpoch;loading=false;match=null;renderedQuestion=-1;revealedRound=-1;lastRender='';wrongUntil=0;countStep=-1;$('triviaCountdown').hidden=true;delete root.dataset.result;$('triviaResult').hidden=true;$('triviaConfetti').hidden=true;$('triviaPlay').hidden=true;$('triviaPause').hidden=true;$('triviaFinish').hidden=true;$('triviaLobby').hidden=false;$('triviaMenu').hidden=true;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;resetInputs();refreshCards();showBest();if(primary().ready)focusMode();
 }
 // A pause you ask for opens the site's own pause menu, the same one Bowling,
 // Racing and Putt Club use. Ball or link trouble keeps the reconnect panel.
 function showPauseMenu(){
  pauseMenu??=window.BallZPauseMenu?.create({owner:'trivia',game:'Trivia',host:root,ready:()=>primary().ready,onBack:()=>resume()});
  if(!pauseMenu)return false;
  pauseMenu.show({title:'Paused',actions:[
   {id:'resume',label:'Keep playing',sub:'Back to the question',primary:true,countdown:false,run:()=>resume()},
   {id:'restart',label:'Start over',sub:'New questions',run:()=>{pauseMenu.hide();$('triviaNewGame').click();}},
   {id:'leave',label:'Leave',sub:'Back to the arcade',run:()=>{pauseMenu.hide();showPage('home');}}
  ]});
  return true;
 }
 document.addEventListener('keydown',e=>{if(route&&pauseMenu?.open){pauseMenu.keydown(e);e.stopImmediatePropagation();}},true);
 function pause(why){
  if(!match||!match.pause(now()))return;
  pausedWhy=why;resetInputs();
  if(why==='Game paused.'&&requiredReady()&&samePlayers()&&showPauseMenu()){$('triviaPlay').inert=true;render(true);return;}
  renderPause();render(true);focusMenu(0,true);
 }
 function renderPause(){
  if(!match||match.pausedAt===null||pauseMenu?.open)return;
  $('triviaPause').hidden=false;$('triviaPlay').inert=true;root.querySelector('.trivia-header').inert=true;
  const changed=requiredReady()&&!samePlayers(),canResume=requiredReady()&&samePlayers()&&!document.hidden;
  text($('triviaPauseStatus'),changed?'Different ball connected. Start a new game.':canResume?(multiplayer?'Both balls are ready.':'Your ball is ready.'):pausedWhy);
  $('triviaNewGame').textContent=canResume?'Restart':'New game';$('triviaResume').disabled=!canResume;$('triviaReconnect1').hidden=primary().ready||!primary().supported||['connecting','reconnecting','calibrating'].includes(primary().phase);
  $('triviaPauseGuest').hidden=!multiplayer||!primary().ready||link.snapshot().ready;
 }
 function resume(){
  if(!match||!requiredReady()||document.hidden||!match.resume(now(),activeIds()))return;
  pauseMenu?.hide();
  $('triviaPause').hidden=true;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;resetInputs();sound('confirm');render(true);
 }
 function countdown(t){
  const step=Math.floor((t-countFrom-500)/COUNT_STEP);
  if(step>=COUNTDOWN.length){$('triviaCountdown').hidden=true;countStep=-1;match.advance(now());render(true);return;}
  $('triviaCountdown').hidden=false;
  if(step!==countStep&&step>=0){countStep=step;const el=$('triviaCountText');text(el,COUNTDOWN[step][0]);el.classList.remove('trivia-count-pop');void el.offsetWidth;el.classList.add('trivia-count-pop');voice(COUNTDOWN[step][1],3);sound(step===3?'confirm':'move');}
  if(step<0)text($('triviaCountLabel'),match.questions.length+' questions · '+(mode==='kids'?'Easy':'Challenging'));
 }
 function finishScreen(){
  $('triviaPlay').hidden=true;$('triviaPause').hidden=true;$('triviaFinish').hidden=false;$('triviaMenu').hidden=true;$('triviaCountdown').hidden=true;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;
  const [a,b]=match.scores,count=match.questions.length,right=match.correct[0],perfect=!multiplayer&&right===count,leader=match.leader();
  text($('triviaWinner'),!multiplayer?(perfect?'Perfect game!':right>=6?'Great game!':right>0?'Nice work!':'Nice try!'):leader===null?'It’s a tie!':leader===0?'Player 1 wins!':'Player 2 wins!');
  text($('triviaFinalScore1'),points(a));text($('triviaFinalScore2'),points(b??0));
  const starCount=game.stars(right,count);
  $('triviaStars').hidden=multiplayer;
  $('triviaStars').innerHTML=[0,1,2].map(i=>'<i class="'+(i<starCount?'on':'')+'"></i>').join('');
  const fast=ms=>ms===null||ms===undefined?'–':(ms/1000).toFixed(1)+'s',pair=f=>match.players.map((_,p)=>f(p)).join(' · ');
  const stats=[[pair(p=>match.correct[p]+' / '+count),'Right answers'],[pair(p=>String(match.bestStreak[p])),'Best streak'],[pair(p=>fast(match.fastest[p])),'Fastest answer']];
  const box=$('triviaStats');box.replaceChildren(...stats.map(([v,l])=>{const d=document.createElement('div'),bv=document.createElement('b'),sl=document.createElement('span');bv.textContent=v;sl.textContent=l;d.append(bv,sl);return d;}));
  let best=false;
  if(!multiplayer){const old=readBest()[match.level]||0;if(a>old){saveBest(match.level,a);best=old>0;}}
  $('triviaRibbon').hidden=!best;
  root.dataset.result=perfect||best?'correct':'';resetInputs();focusMenu(0,false);sound(perfect||best?'trivia-correct':'confirm');
  voice(best?'New high score!':'Well played.',3);
 }
 function render(force=false){
  if(!route||!match)return;
  if(match.phase==='ready'){countdown(now());return;}
  if(match.phase==='finished'){if($('triviaFinish').hidden)finishScreen();return;}
  const q=match.question,t=now(),reveal=match.phase==='reveal',memory=q.kind==='memory',observe=!reveal&&match.watching(t);
  if(renderedQuestion!==match.index){
   renderedQuestion=match.index;imageReady=q.kind==='photo';wrongUntil=0;lastSecs=-1;root.dataset.result='';$('triviaResult').hidden=true;$('triviaConfetti').hidden=true;
   const img=$('triviaPhoto');if(imageReady)img.src='trivia/photos/'+q.image+'.webp';else img.removeAttribute('src');
   $('triviaClue').dataset.kind=q.kind; text($('triviaQuestion'),q.prompt);
   const pictures=mode==='kids'?BallZTriviaData.pictures||{}:{};
   for(let i=0;i<4;i++){const el=$('triviaOptions').children[i],pic=el.querySelector('.trivia-option-pic');text(el.querySelector('.trivia-option-text'),q.options[i]);if(pic){text(pic,pictures[q.options[i]]||'');pic.hidden=!pic.textContent;}}
   $('triviaFinalTag').hidden=!match.isFinal;
   if(match.isFinal&&finalCalled!==match.index){finalCalled=match.index;voice('Final round.',3);}
   resetInputs();sound('open');
  }
  const gameKey=JSON.stringify([match.index,match.phase,match.guesses,match.locked,match.scores,match.winner,observe,match.pausedAt!==null]);
  if(force||gameKey!==lastRender){
   lastRender=gameKey;
   text($('triviaRound'),'Question '+(match.index+1)+' of '+match.questions.length);
   const dots=$('triviaDots');if(dots&&dots.children.length!==match.questions.length)dots.innerHTML='<i></i>'.repeat(match.questions.length);
   if(dots)[...dots.children].forEach((d,i)=>{d.dataset.state=i<match.index?(match.history?.[i]===undefined?'done':match.history[i]?'right':'miss'):i===match.index?(reveal?(match.awards[0]?.total?'right':'miss'):'now'):'';d.dataset.final=String(i===match.questions.length-1);});
   for(let p=0;p<match.players.length;p++){
    const award=match.awards[p],won=reveal&&award?.total>0;
    text($('triviaScore'+(p+1)),points(match.scores[p]));
    const status=reveal?(won?'+'+points(award.total):match.guesses[p]===null?'Time’s up':'No points'):match.locked[p]?'Locked in':observe?'Watch first':'Ready';
    text($('triviaStatus'+(p+1)),status);
    const streak=$('triviaStreak'+(p+1));if(streak){streak.hidden=match.streak[p]<2;text(streak,match.streak[p]+' in a row');}
    root.querySelector('.trivia-player[data-player="'+(p+1)+'"]').dataset.feedback=reveal?(won?'correct':match.guesses[p]!==null?'wrong':''):match.locked[p]?'locked':'';
   }
   $('triviaPhoto').hidden=!imageReady;$('triviaMemory').hidden=!memory||!observe;
   text($('triviaMemory'),memory?q.clue:'');$('triviaOptions').hidden=observe;
   // The result takes the question's place, so the two never overlap.
   $('triviaQuestion').hidden=reveal;text($('triviaQuestion'),observe?'Remember what you see…':q.prompt);
   if(reveal&&revealedRound!==match.index){
    revealedRound=match.index;match.history=match.history||[];match.history[match.index]=!!match.awards[0]?.total;
    const anyRight=match.awards.some(a=>a?.total>0),answered=match.locked.some(Boolean),solo=!multiplayer;
    root.dataset.result=anyRight?'correct':answered?'wrong':'timeout';
    text($('triviaResultMark'),anyRight?'✓':answered?'×':'⌛');
    text($('triviaResultTitle'),anyRight?(solo?game.speedWord(match.times[0],match.level).toUpperCase():'CORRECT!'):answered?'NOT QUITE!':'TIME’S UP!');
    text($('triviaResultAnswer'),q.options[q.correct]);
    text($('triviaResultMeta'),solo?(anyRight?'+'+points(match.awards[0].total)+' POINTS':'NO POINTS THIS TIME'):match.players.map((_,p)=>'P'+(p+1)+' +'+points(match.awards[p]?.total)).join(' · ')+(match.winner!==null?' · P'+(match.winner+1)+' FIRST':''));
    const box=$('triviaResultPoints'),a0=match.awards[0];
    box.replaceChildren();if(solo&&a0?.total){for(const [label,value] of [['Answer',points(a0.base)],['Speed','+'+points(a0.speed)],...(a0.streak?[['Streak','+'+points(a0.streak)]]:[])]){const sp=document.createElement('span');sp.append(label+' ');const bv=document.createElement('b');bv.textContent=value;sp.append(bv);box.append(sp);}}
    $('triviaResult').hidden=false;$('triviaConfetti').hidden=!anyRight;
    match.players.forEach((_,p)=>flyPoints(p,match.awards[p]?.total));
    sound(anyRight?'trivia-correct':'trivia-wrong');if(!answered)voice('Time\'s up.',3);
   }
   $('triviaClue').dataset.reveal=String(reveal);$('triviaPlay').dataset.observe=String(observe);
   for(let i=0;i<4;i++){const el=$('triviaOptions').children[i];el.dataset.correct=String(reveal&&i===q.correct);el.dataset.wrong=String(reveal&&i!==q.correct);
    // In a 2-ball game a locked guess shows who answered, not whether it was right.
    for(let p=0;p<2;p++){const badge=el.querySelector('[data-guess="'+p+'"]');badge.hidden=p>=match.players.length||match.guesses[p]!==i;badge.dataset.locked=String(reveal&&match.guesses[p]!==q.correct);}
   }
  }
  if(!reveal&&root.dataset.result)root.dataset.result='';
  const answerTime=match.answerTime(t),remaining=match.remaining(t),secs=Math.ceil(remaining/1000),progress=reveal?1:observe?0:Math.min(1,answerTime/match.duration);
  $('triviaClockFill').style.transform='scaleX('+Math.max(0,1-progress)+')';
  root.dataset.low=String(!reveal&&!observe&&secs<=5);
  text($('triviaClock'),reveal?'':observe?'Watch':secs+'s');
  const waiting=match.locked.some(l=>!l);
  if(!reveal&&!observe&&secs===5&&warnedRound!==match.index&&waiting){warnedRound=match.index;voice('Five seconds left.',2);}
  if(!reveal&&!observe&&secs!==lastSecs){lastSecs=secs;if(secs<=3&&secs>0&&waiting)sound('move');}
  const worth=$('triviaWorth');worth.hidden=reveal;
  if(!reveal){
   const soloLocked=!multiplayer&&match.locked[0];
   text($('triviaWorthLabel'),observe?'Get ready':soloLocked?'Locked in':'Worth now');
   text($('triviaWorthValue'),observe?'Watch':soloLocked?'':'+'+points(multiplayer?game.award(answerTime,match.level,1,match.isFinal).total:match.worth(0,t)));
  }
  if(imageReady){const reduced=window.BallZConsolePresentation?.reduced||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   let fraction=Math.min(1,answerTime/(match.duration*.7));if(reduced)fraction=Math.floor(fraction*4)/4;
   const scale=reveal?1:1+5*(1-fraction)**1.5;$('triviaPhoto').style.transform='scale('+scale.toFixed(3)+')';
  }
 }
 // The primary orientation belongs only to the first player.
 let orbCtx,orbPaintAt=-Infinity;
 function paintPrimary(){
  const t=now();if(t-orbPaintAt<40)return;orbPaintAt=t;
  const orb=root.querySelector('.trivia-first-card .bz-pair-orb');
  if(!orb||!orb.getClientRects().length)return;
  const model=window.BallZLivingBall,axis=model?.liveAxis?.();
  if(!axis){delete orb.dataset.living;return;}
  if(!orbCtx){
   const canvas=document.createElement('canvas');canvas.width=canvas.height=80;
   canvas.className='bz-living-ball';orbCtx=canvas.getContext('2d');if(!orbCtx)return;
   orb.append(canvas);
  }
  orb.dataset.living='true';orbCtx.clearRect(0,0,80,80);
  model.draw(orbCtx,40,40,40,axis);
 }
 function loop(){if(!route)return;
  if(!match)paintPrimary();
  if(match&&match.phase==='ready')render();
  else if(match&&match.phase!=='finished'){
   if(!requiredReady()||!samePlayers()||document.hidden)pause(multiplayer?'Reconnect both balls to continue.':'Reconnect your ball to continue.');
   if(match.tick(now()))render(true);else render();
  }
  frame=requestAnimationFrame(loop);
 }
 function pageChange(previous,next){
  const active=next==='trivia'||next==='trivia-duel';
  if(previous===next&&route===active)return;
    route=active;multiplayer=next==='trivia-duel';cancelAnimationFrame(frame);if(!active)pauseMenu?.hide();
  if(route){
   root.dataset.mode=multiplayer?'duel':'solo';
   root.dataset.reduced=String(!!window.BallZConsolePresentation?.reduced||window.matchMedia('(prefers-reduced-motion: reduce)').matches);
   text($('triviaHeroLine'),multiplayer?'Answer fast.':'Answer fast.');
   text($('triviaHeroCopy'),(multiplayer?'2 players · ':'')+game.QUESTION_COUNT+' questions');
   text($('triviaFirstLabel'),multiplayer?'Player 1':'Ball2');
   text($('triviaPlayerLabel'),multiplayer?'Player 1':'Your score');
   text($('triviaPlayerChip'),multiplayer?'P1':'You');
   text($('triviaFinalLabel'),multiplayer?'Player 1':'Your score');
   text($('triviaReconnect1'),multiplayer?'Reconnect ball 1':'Reconnect your ball');
   for(const el of root.querySelectorAll('[data-player="2"]'))el.hidden=!multiplayer;
   for(const el of root.querySelectorAll('[data-guess="0"]'))text(el,multiplayer?'P1':'You');
   lobby();refreshConnections(true);showBest();frame=requestAnimationFrame(loop);}
  else{++loadEpoch;loading=false;match=null;wrongUntil=0;countStep=-1;$('triviaCountdown').hidden=true;window.BallZVoice?.stop?.('trivia');delete root.dataset.result;for(const n of players)n.stop();}
 }
 function connectPrimary(){const p=primary();if(p.ready)return;if(navigator.userActivation?.isActive===false)return;$('connect')?.click();}
 $('triviaConnect1').addEventListener('click',connectPrimary);$('triviaReconnect1').addEventListener('click',connectPrimary);
 $('triviaStart').addEventListener('click',start);$('triviaReplay').addEventListener('click',()=>{lobby();start();});$('triviaNewGame').addEventListener('click',()=>{const again=requiredReady()&&samePlayers();lobby();if(again)start();});
 $('triviaResume').addEventListener('click',resume);$('triviaChangeMode').addEventListener('click',()=>lobby());$('triviaMenu').addEventListener('click',()=>pause('Game paused.'));
 for(const b of root.querySelectorAll('[data-trivia-mode]'))b.addEventListener('click',()=>playMode(b.dataset.triviaMode));
 root.addEventListener('click',e=>{const b=e.target.closest('button'),list=visibleButtons();if(b&&list.includes(b))focusMenu(list.indexOf(b),false);});
 document.addEventListener('visibilitychange',()=>{if(route&&document.hidden)pause('Game paused while away.');refreshConnections(true);});
 document.addEventListener('ballz:connection-ui',()=>refreshConnections(true));
 window.addEventListener('pagehide',()=>link.disconnect());
 guestCard($('triviaGuestSlot'));guestCard($('triviaPauseGuest'));
 window.BallZTrivia={page:pageChange,primarySample:(a,g,dt,up)=>sample(0,a,g,dt,up)};
 refreshConnections(true);setInterval(()=>refreshConnections(),250);
 if(typeof page!=='undefined'&&['trivia','trivia-duel'].includes(page))pageChange('',page);
})();
