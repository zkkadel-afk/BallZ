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
 const nav=()=>new BallZMenuMotion.ButtonNavigation(new BallZInternet.MotionInput({Impact:ImpactDetector,Shake:ShakeDetector}),ShakeDetector,{tossChoice:true});
 const players=[nav(),nav()];
 let route=false,multiplayer=false,mode='kids',match=null,loading=false,loadEpoch=0,pausedWhy='',focus=0,lastState='',renderedQuestion=-1,frame=0,lastRender='',imageReady=false,revealedRound=-1,wrongUntil=0;
 // Separate checkpoints: a solo game can never replace a 2-Ball match.
 const game=BallZTriviaGame;
 const storeFor=multi=>window.BallZPlatform?.createStore(multi?'trivia-duel':'trivia',{validate:v=>['kids','adults'].includes(v?.mode)&&!!game.Duel.restore(v.match,0)&&v.match.players.length===(multi?2:1)});
 const soloSave=storeFor(false),duelSave=storeFor(true),store=()=>multiplayer?duelSave:soloSave;
 function checkpoint(){if(!match)return;const data=match.checkpoint(now());if(data)store()?.write({mode,match:data});else if(match.phase==='finished')store()?.clear()}
 for(const id of ['trivia','trivia-duel'])window.BallZPlatform?.register(id,{checkpoint,
  resumeLabel:()=>((id==='trivia-duel'?duelSave:soloSave)?.has()?'Continue game':null),
  newGame:()=>(id==='trivia-duel'?duelSave:soloSave)?.clear(),continueGame:resume});
 function recover(){
  const saved=store()?.read();if(!saved)return false;
  const restored=game.Duel.restore(saved.match,now());if(!restored){store()?.clear();return false;}
  selectMode(saved.mode);match=restored;pausedWhy='Your game is saved. Reconnect to continue.';renderedQuestion=-1;revealedRound=-1;lastRender='';resetInputs();
  $('triviaLobby').hidden=true;$('triviaFinish').hidden=true;$('triviaPlay').hidden=false;$('triviaMenu').hidden=false;renderPause();render(true);return true;
 }
 const link=BallZMultiLink.create({bluetooth:navigator.bluetooth,primary,Decoder:Ball2Decoder,calibration:BallZCalibration,activated:()=>!!navigator.userActivation?.isActive,
  onChange:()=>refreshConnections(true),onSample:(a,g,dt,up)=>{if(remoteSeat()===1)window.BallZMenuGuest?.(a,g,dt,up);sample(1,a,g,dt,up);}});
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
  if($('triviaLobbyStatus'))text($('triviaLobbyStatus'),loading?'Getting questions ready…':!p.supported?'Use Chrome with Bluetooth.':requiredReady()?(multiplayer?'Both players ready. Let’s play!':'Ready to play.') :!p.ready?multiplayer?'1. Connect Player 1’s ball.':'Connect and align Ball2.':s.phase==='calibrating'?'2. Rest Player 2’s ball on a table.':s.busy?'2. Getting Player 2’s ball ready…':s.phase==='error'||s.phase==='stale'||s.id?'2. Try Player 2’s ball again.':'2. Connect Player 2’s ball.');
 }
 function refreshConnections(force=false){
  const p=primary(),s=link.snapshot(),key=JSON.stringify([p.id,p.phase,p.ready,p.supported,s.id,s.phase,s.ready,s.detail,s.progress]);
  if(!force&&key===lastState)return;lastState=key;refreshCards();
  document.dispatchEvent(new Event('ballz:multiplayer'));
  if(route&&match&&match.phase!=='finished'&&(!requiredReady()||!samePlayers()))pause(!samePlayers()&&requiredReady()?'A different ball is connected.':multiplayer?'A ball needs to reconnect.':'Your ball needs to reconnect.');
  if(route&&match?.pausedAt!==null&&match)renderPause();
 }
 window.BallZMultiplayer={snapshot:()=>({primary:primary(),secondary:link.snapshot(),ready:bothReady()}),mountGuest:guestCard,releaseForPrimary:id=>link.releaseForPrimary(id),disconnectGuest:()=>link.disconnect(),remoteSeat,setRemote,
  disconnectPrimary:()=>{const d=link.handoff();return typeof adoptBall==='function'&&adoptBall(d);},diagnostics:()=>link.diagnostics()};
 function selectMode(next){if(!['kids','adults'].includes(next))return;mode=next;for(const b of root.querySelectorAll('[data-trivia-mode]'))b.setAttribute('aria-pressed',String(b.dataset.triviaMode===mode));sound('move');}
 function visibleButtons(){
  const panel=match?.pausedAt!==null&&match?$('triviaPause'):match?.phase==='finished'?$('triviaFinish'):$('triviaLobby');
  return [...panel.querySelectorAll('button')].filter(b=>!b.hidden&&!b.disabled&&!b.closest('[hidden]')&&b.getClientRects().length);
 }
 function focusMenu(next,moveFocus=true){const list=visibleButtons();if(!list.length)return;focus=(next+list.length)%list.length;for(const b of root.querySelectorAll('.trivia-focus'))b.classList.remove('trivia-focus');const el=list[focus];el.classList.add('trivia-focus');if(moveFocus)el.focus({preventScroll:true});}
 const directMenu=window.BallZDirectMenu;
 directMenu?.register('trivia',()=>{
  if(!route||!primary().ready||!match||(match.pausedAt===null&&match.phase!=='finished'))return null;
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
  if(!match||match.phase==='finished'||match.pausedAt!==null){if(i===remoteSeat())menuAction(action);return;}
  if(!requiredReady()||!samePlayers()){pause(multiplayer?'Reconnect both original balls.':'Reconnect your original ball.');return;}
  if(action==='menu'){pause('Game paused.');sound('back');return;}
  const answer=BallZTriviaGame.answerForAction(action);
  if(answer!==null)submitAnswer(i,answer);
 }
 function submitAnswer(i,answer){
  const time=now();
  if(!match||!requiredReady()||!samePlayers()||!match.guess(i,answer,time))return false;
  // A wrong guess in a 2-Ball race locks only that player. Keep the clue
  // running and briefly acknowledge the mistake without revealing the answer.
  if(match.phase==='question'){wrongUntil=time+750;sound('trivia-wrong');}
  render(true);checkpoint();return true;
 }
 function imageLoad(q){
  if(q.kind!=='photo')return Promise.resolve(true);
  return new Promise(resolve=>{const img=new Image();let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(t);resolve(ok);};const t=setTimeout(()=>finish(false),4000);img.onload=()=>finish(true);img.onerror=()=>finish(false);img.src='trivia/photos/'+q.image+'.webp';if(img.complete&&img.naturalWidth)finish(true);});
 }
 async function start(){
  if(!route||loading||!requiredReady())return;
  const original=activeIds(),run=++loadEpoch;loading=true;refreshCards();
  const questions=BallZTriviaGame.deck(BallZTriviaData,mode);
  const loaded=await Promise.all(questions.map(imageLoad));
  if(run!==loadEpoch)return;
  loading=false;
  if(!route||!requiredReady()||activeIds().some((v,i)=>v!==original[i])){refreshCards();return;}
  const fallback=BallZTriviaGame.mix(BallZTriviaData[mode].filter(q=>q.kind==='fact'&&!questions.some(x=>x.prompt===q.prompt)),Math.random);
  loaded.forEach((ok,i)=>{if(!ok){const q=fallback.pop(),options=BallZTriviaGame.mix(q.options,Math.random);questions[i]={...q,options,correct:options.indexOf(q.answer)};}});
  match=new BallZTriviaGame.Duel(questions,original,now());match.advance(now());renderedQuestion=-1;revealedRound=-1;lastRender='';resetInputs();
  $('triviaLobby').hidden=true;$('triviaFinish').hidden=true;$('triviaPause').hidden=true;$('triviaPlay').hidden=false;$('triviaMenu').hidden=false;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;
  sound('confirm');render(true);checkpoint();
 }
 function lobby(clear=true){
  if(clear)store()?.clear();++loadEpoch;loading=false;match=null;renderedQuestion=-1;revealedRound=-1;lastRender='';wrongUntil=0;delete root.dataset.result;$('triviaResult').hidden=true;$('triviaConfetti').hidden=true;$('triviaPlay').hidden=true;$('triviaPause').hidden=true;$('triviaFinish').hidden=true;$('triviaLobby').hidden=false;$('triviaMenu').hidden=true;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;resetInputs();refreshCards();if(primary().ready)focusMenu(0,false);
 }
 function pause(why){
  if(!match||!match.pause(now()))return;
  pausedWhy=why;resetInputs();renderPause();render(true);checkpoint();focusMenu(0,true);
 }
 function renderPause(){
  if(!match||match.pausedAt===null)return;
  $('triviaPause').hidden=false;$('triviaPlay').inert=true;root.querySelector('.trivia-header').inert=true;
  const changed=requiredReady()&&!samePlayers(),canResume=requiredReady()&&samePlayers()&&!document.hidden;
  text($('triviaPauseStatus'),changed?'Different ball connected. Start a new game.':canResume?(multiplayer?'Both balls are ready.':'Your ball is ready.'):pausedWhy);
  $('triviaNewGame').textContent=canResume?'Restart':'New game';$('triviaResume').disabled=!canResume;$('triviaReconnect1').hidden=primary().ready||!primary().supported||['connecting','reconnecting','calibrating'].includes(primary().phase);
  $('triviaPauseGuest').hidden=!multiplayer||!primary().ready||link.snapshot().ready;
 }
 function resume(){
  if(!match||!requiredReady()||document.hidden||!match.resume(now(),activeIds()))return;
  $('triviaPause').hidden=true;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;resetInputs();sound('confirm');render(true);
 }
 function render(force=false){
  if(!route||!match)return;
  if(match.phase==='finished'){
   if(!$('triviaFinish').hidden)return;
   $('triviaPlay').hidden=true;$('triviaPause').hidden=true;$('triviaFinish').hidden=false;$('triviaMenu').hidden=true;$('triviaPlay').inert=false;root.querySelector('.trivia-header').inert=false;
   const [a,b]=match.scores,perfect=!multiplayer&&a===match.questions.length;
   text($('triviaWinner'),!multiplayer?(perfect?'Perfect round!':a>0?'Nice work!':'Nice try!'):a===b?'It’s a tie!':a>b?'Player 1 wins!':'Player 2 wins!');
   text($('triviaFinalScore1'),multiplayer?String(a):a+' / '+match.questions.length);text($('triviaFinalScore2'),String(b??0));
   root.dataset.result=perfect?'correct':'';resetInputs();focusMenu(0,false);sound(perfect?'trivia-correct':'confirm');return;
  }
  const q=match.question,t=now(),reveal=match.phase==='reveal',memory=q.kind==='memory',observe=memory&&!reveal&&match.elapsed(t)<3000;
  if(renderedQuestion!==match.index){
   renderedQuestion=match.index;imageReady=q.kind==='photo';wrongUntil=0;root.dataset.result='';$('triviaResult').hidden=true;$('triviaConfetti').hidden=true;
   const img=$('triviaPhoto');if(imageReady)img.src='trivia/photos/'+q.image+'.webp';else img.removeAttribute('src');
   $('triviaClue').dataset.kind=q.kind; text($('triviaQuestion'),q.prompt);
   for(let i=0;i<4;i++)text($('triviaOptions').children[i].querySelector('.trivia-option-text'),q.options[i]);
   resetInputs();sound('open');
  }
  const gameKey=JSON.stringify([match.index,match.phase,match.guesses,match.locked,match.scores,match.winner,observe,match.pausedAt!==null]);
  if(force||gameKey!==lastRender){
   lastRender=gameKey;
   text($('triviaRound'),'Round '+(match.index+1)+' / '+match.questions.length);
   text($('triviaScore1'),String(match.scores[0]));text($('triviaScore2'),String(match.scores[1]??0));
   for(let p=0;p<match.players.length;p++){
    const status=reveal?(match.winner===p?'+1 POINT!':match.guesses[p]!==null?'Nice try!':'Round complete'):match.locked[p]?'Out this round':observe?'Watch first':'Ready to guess';
    text($('triviaStatus'+(p+1)),status);
    root.querySelector('.trivia-player[data-player="'+(p+1)+'"]').dataset.feedback=reveal&&match.winner===p?'correct':match.locked[p]&&match.guesses[p]!==q.correct?'wrong':'';
   }
   $('triviaPhoto').hidden=!imageReady;$('triviaMemory').hidden=!memory||!observe;
   text($('triviaMemory'),memory?q.clue:'');$('triviaOptions').hidden=observe;
   $('triviaQuestion').hidden=reveal;text($('triviaQuestion'),observe?'Remember what you see…':q.prompt);
   if(reveal&&revealedRound!==match.index){
    revealedRound=match.index;const correct=match.winner!==null,wrong=match.locked.some(Boolean);
    root.dataset.result=correct?'correct':wrong?'wrong':'timeout';
    text($('triviaResultMark'),correct?'✓':wrong?'×':'⌛');
    text($('triviaResultTitle'),correct?'CORRECT!':wrong?'NOT QUITE!':'TIME’S UP!');
    text($('triviaResultAnswer'),q.options[q.correct]);
    text($('triviaResultMeta'),correct?(multiplayer?'PLAYER '+(match.winner+1)+' · +1 POINT':'+1 POINT'):'ON TO THE NEXT ONE');
    $('triviaResult').hidden=false;$('triviaConfetti').hidden=!correct;
    sound(correct?'trivia-correct':'trivia-wrong');
   }
   $('triviaClue').dataset.reveal=String(reveal);$('triviaPlay').dataset.observe=String(observe);
   for(let i=0;i<4;i++){const el=$('triviaOptions').children[i];el.dataset.correct=String(reveal&&i===q.correct);el.dataset.wrong=String(reveal&&i!==q.correct);
    for(let p=0;p<2;p++){const badge=el.querySelector('[data-guess="'+p+'"]');badge.hidden=p>=match.players.length||match.guesses[p]!==i;badge.dataset.locked=String(match.guesses[p]!==q.correct);}
   }
  }
  if(!reveal){const feedback=t<wrongUntil?'wrong':'';if(root.dataset.result!==feedback)root.dataset.result=feedback;}
  const elapsed=match.elapsed(t),remaining=match.remaining(t),progress=reveal?1:Math.min(1,elapsed/match.duration);
  $('triviaClockFill').style.transform='scaleX('+Math.max(0,1-progress)+')';
  text($('triviaClock'),reveal?'Answer':observe?'Watch':Math.ceil(remaining/1000)+'s');
  if(imageReady){const reduced=window.BallZConsolePresentation?.reduced||window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   let fraction=Math.min(1,elapsed/14000);if(reduced)fraction=Math.floor(fraction*4)/4;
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
  if(match&&match.phase!=='finished'){
   if(!requiredReady()||!samePlayers()||document.hidden)pause(multiplayer?'Reconnect both balls to continue.':'Reconnect your ball to continue.');
   if(match.tick(now())){render(true);checkpoint();}else render();
  }
  frame=requestAnimationFrame(loop);
 }
 function pageChange(previous,next){
  const active=next==='trivia'||next==='trivia-duel';
  if(previous===next&&route===active)return;
  if(route&&previous!==next){if(match&&match.phase!=='finished')match.pause(now());checkpoint();}
  route=active;multiplayer=next==='trivia-duel';cancelAnimationFrame(frame);
  if(route){
   root.dataset.mode=multiplayer?'duel':'solo';
   root.dataset.reduced=String(!!window.BallZConsolePresentation?.reduced||window.matchMedia('(prefers-reduced-motion: reduce)').matches);
   text($('triviaHeroLine'),multiplayer?'Guess first.':'Make your guess.');
   text($('triviaHeroCopy'),(multiplayer?'2 players · ':'')+game.QUESTION_COUNT+' questions');
   text($('triviaFirstLabel'),multiplayer?'Player 1':'Ball2');
   text($('triviaPlayerLabel'),multiplayer?'Player 1':'Your score');
   text($('triviaPlayerChip'),multiplayer?'P1':'You');
   text($('triviaFinalLabel'),multiplayer?'Player 1':'Correct answers');
   text($('triviaNote'),multiplayer?'First correct guess wins.':'One guess per question.');
   text($('triviaReconnect1'),multiplayer?'Reconnect ball 1':'Reconnect your ball');
   for(const el of root.querySelectorAll('[data-player="2"]'))el.hidden=!multiplayer;
   for(const el of root.querySelectorAll('[data-guess="0"]'))text(el,multiplayer?'P1':'You');
   lobby(false);recover();refreshConnections(true);frame=requestAnimationFrame(loop);}
  else{++loadEpoch;loading=false;match=null;wrongUntil=0;delete root.dataset.result;for(const n of players)n.stop();}
 }
 function connectPrimary(){const p=primary();if(p.ready)return;if(navigator.userActivation?.isActive===false)return;$('connect')?.click();}
 $('triviaConnect1').addEventListener('click',connectPrimary);$('triviaReconnect1').addEventListener('click',connectPrimary);
 $('triviaStart').addEventListener('click',start);$('triviaReplay').addEventListener('click',()=>{lobby();start();});$('triviaNewGame').addEventListener('click',()=>{const again=requiredReady()&&samePlayers();lobby();if(again)start();});
 $('triviaResume').addEventListener('click',resume);$('triviaChangeMode').addEventListener('click',()=>lobby());$('triviaMenu').addEventListener('click',()=>pause('Game paused.'));
 for(const b of root.querySelectorAll('[data-trivia-mode]'))b.addEventListener('click',()=>selectMode(b.dataset.triviaMode));
 root.addEventListener('click',e=>{const b=e.target.closest('button'),list=visibleButtons();if(b&&list.includes(b))focusMenu(list.indexOf(b),false);});
 document.addEventListener('visibilitychange',()=>{if(route&&document.hidden)pause('Game paused while away.');refreshConnections(true);});
 document.addEventListener('ballz:connection-ui',()=>refreshConnections(true));
 window.addEventListener('pagehide',()=>{checkpoint();link.disconnect();});
 guestCard($('triviaGuestSlot'));guestCard($('triviaPauseGuest'));
 window.BallZTrivia={page:pageChange,primarySample:(a,g,dt,up)=>sample(0,a,g,dt,up)};
 refreshConnections(true);setInterval(()=>refreshConnections(),250);
 if(typeof page!=='undefined'&&['trivia','trivia-duel'].includes(page))pageChange('',page);
})();
