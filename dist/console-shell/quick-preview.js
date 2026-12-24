/* Small, silent rule demonstrations and an offline gameplay clip. Not live rounds. No Bluetooth,
   audio, game lifecycle calls, external network requests or saved stats. At most one active
   5s preview, disposed immediately on navigation or hidden document. */
(()=>{
 'use strict';
 const home=document.getElementById('home'),shell=document.getElementById('bzConsole'),shelf=document.getElementById('bzShelf'),card=document.getElementById('bzQuickPreview'),button=document.getElementById('bzPreviewToggle'),panel=document.getElementById('bzPanel'),settings=window.BallZConsolePresentation;
 if(!home||!shell||!shelf||!card||!button||!settings)return;
 const names={golf:'Putt Club',price:'Price This!',color:'Color Rush',spin:'Spin Vault',racing:'Racing',basketball:'Basketball','court-games':'Basketball'};
 const compact=matchMedia('(max-width:800px), (max-height:550px)'),fine=matchMedia('(hover:hover) and (pointer:fine)'),eligible=()=>!home.hidden&&!document.hidden&&!panel?.open&&!document.getElementById('bzWelcome')?.open&&!document.getElementById('bzBallPractice')?.open;
 let timer=0,frame=0,revision=0,mode='',activeId='',hoverId='',scheduledType='',previewCleanup=null;
 function stop(){
   if(previewCleanup){try{previewCleanup();}catch{}previewCleanup=null;}
   ++revision;clearTimeout(timer);timer=0;cancelAnimationFrame(frame);frame=0;mode='';activeId='';hoverId='';scheduledType='';
   const video=card.querySelector('video');if(video){video.pause();video.removeAttribute('src');video.load();}
   card.hidden=true;card.replaceChildren();button.setAttribute('aria-expanded','false');shell.classList.remove('bz-preview-open');
 }
 function previewStage(id){
   const header=document.createElement('div');header.className='bz-preview-head';
   const title=document.createElement('strong');title.textContent=names[id];const label=document.createElement('span');label.textContent='Quick preview';
   const close=document.createElement('button');close.type='button';close.className='bz-preview-close';close.setAttribute('aria-label','Close preview');close.textContent='×';
   close.addEventListener('click',()=>{const explicit=mode==='manual';stop();if(explicit)button.focus({preventScroll:true});});
   const labelGroup=document.createElement('div');labelGroup.append(label,title);header.append(labelGroup,close);
   const stage=document.createElement('div');stage.className='bz-preview-stage';stage.dataset.game=id;
   const cue=document.createElement('div');cue.className='bz-preview-cue';stage.append(cue);
   card.replaceChildren(header,stage);
   return {stage,cue};
 }
 const markup=(stage,html)=>{const body=document.createElement('div');body.className='bz-preview-demo';body.innerHTML=html;stage.prepend(body);return body;};
 function golfDemo(stage,cue){
   const motion=document.createElement('i');motion.className='putt-preview-ball';motion.setAttribute('aria-hidden','true');cue.before(motion);
   const update=(t)=>{stage.dataset.puttMotion=t>=3.5?'putt':t>=1.75?'toss':'roll';if(t<3.5){cue.textContent=t>=1.75?'Twist • lock • gentle toss':'Tilt to aim • roll gently';}else cue.textContent='Near the cup: twist + green tap';};

   // Build-time capture from the actual Putt Club WebGL renderer. This
   // compressed clip is never fetched or decoded until a preview opens.
   const poster='console-shell/art/previews/putt-club.webp';
   if(settings.reduced){const img=document.createElement('img');img.className='bz-preview-video';img.src=poster;img.alt='Putt Club: Barefoot Bay course with the ball and aim arrow';stage.prepend(img);cue.textContent='Roll, toss or seated precision';stage.dataset.puttMotion='still';return ()=>{};}
   const video=document.createElement('video');video.className='bz-preview-video';video.muted=true;video.defaultMuted=true;video.playsInline=true;video.preload='none';video.poster=poster;video.setAttribute('aria-label','Putt Club course footage: a hole-in-one on Barefoot Bay; motion controls shown in captions');stage.prepend(video);
   let fallback=null;
   function useFallback(){if(!video.isConnected)return;video.pause();video.remove();fallback=golfMapDemo(stage,cue);}
   video.addEventListener('error',useFallback,{once:true});
   video.src='console-shell/art/previews/putt-club.mp4';
   video.play().catch(useFallback);
   video.addEventListener('ended',()=>{if(video.isConnected)stage.dataset.outcome='success';},{once:true});
   return seconds=>{if(fallback){fallback(seconds);update(seconds);return;}update(seconds);const t=video.currentTime;stage.dataset.outcome=t>=3.5?'success':'';};
 }
 function golfMapDemo(stage,cue){
   const canvas=document.createElement('canvas');canvas.width=480;canvas.height=315;canvas.setAttribute('aria-label','A demonstration of a putt on the Barefoot Bay course');stage.prepend(canvas);
   const g=window.BallZGolf,tour=window.BallZTour,world=window.BallZGolfWorld;
   if(!g||!tour||!world){canvas.remove();cue.textContent='Tilt & roll · or twist & toss';return ()=>{};}
   // This verified hole-in-one uses exactly the existing physics and the
   // original mini-map renderer, with a new ball and an independent course.
   const c=tour.hole(1,0,'club'),ball=g.newBall(c);const angle=7*Math.PI/180;let launched=false,elapsed=0,result='roll';
   return seconds=>{
     if(seconds>.9&&!launched){g.putt(ball,angle,83);launched=true;elapsed=.9;}
     if(launched&&result!=='hole'&&result!=='stop'&&result!=='water'){
       const until=Math.min(seconds,4.25);while(elapsed+1/60<=until){result=g.tick(ball,c,1/60);elapsed+=1/60;if(['hole','stop','water'].includes(result))break;}
     }
     world.mini(canvas,c,ball,angle,{aim:!launched,guide:85,holed:result==='hole'});
     cue.textContent=result==='hole'?'Hole in one!':launched?'Watch your putt…':'Tilt & roll · or twist & toss';
     stage.dataset.outcome=result==='hole'?'success':'';
   };
 }
 function priceDemo(stage,cue){
   const body=markup(stage,'<span class="bz-preview-question">Water bottle · sample round</span><div class="bz-preview-price-dial"><i></i><strong>$12.00</strong></div><span class="bz-preview-caption">Higher or lower?</span>');
   const value=body.querySelector('strong'),question=body.querySelector('.bz-preview-question'),dial=body.querySelector('.bz-preview-price-dial'),caption=body.querySelector('.bz-preview-caption');
   return seconds=>{
     const guess=Math.min(2899,1200+Math.floor(Math.max(0,seconds-.5)*9)*100);
     value.textContent=window.PriceGame?.dollars(guess)||'$'+(guess/100).toFixed(2);dial.style.setProperty('--turn',Math.min(1,seconds/2.5)*260+'deg');
     const locked=seconds>=2.5;question.textContent=locked?'Guess locked':'Water bottle · sample round';caption.textContent=locked?'Other player: Higher or lower?':'Twist the ball to adjust';cue.textContent=locked?'Blue: higher · Red: lower':'Tap green to lock your guess';stage.dataset.outcome=locked?'success':'';
   };
 }
 function colorDemo(stage,cue){
   const body=markup(stage,'<div class="bz-preview-stat"><span>SCORE</span><strong>0</strong></div><div class="bz-preview-rush-orb"></div><strong class="bz-preview-rush-label">Tap red</strong>');
   const score=body.querySelector('.bz-preview-stat strong'),label=body.querySelector('.bz-preview-rush-label');
   return seconds=>{
     const n=Math.min(4,Math.floor(seconds/.95)),color=['red','blue','red','red','blue'][n];body.dataset.color=color;score.textContent=String(n);label.textContent='Tap '+color;
     cue.textContent='Tap the matching side before time runs out';
   };
 }
 function spinDemo(stage,cue){
   const body=markup(stage,'<div class="bz-preview-vault"><div><strong>0.0</strong><span>ROTATIONS</span></div></div><strong class="bz-preview-vault-label">Locked</strong>');
   const ring=body.querySelector('.bz-preview-vault'),score=ring.querySelector('strong'),label=body.querySelector('.bz-preview-vault-label');
   return seconds=>{
     const rotations=Math.min(8,Math.max(0,(seconds-.45)*2.5));ring.style.setProperty('--fill',rotations/8*100+'%');score.textContent=rotations.toFixed(1);label.textContent=rotations>=8?'Unlocked!':'Spin the ball';cue.textContent=rotations>=8?'Vault cracked':'Complete 8 rotations to unlock';stage.dataset.outcome=rotations>=8?'success':'';
   };
 }
 function racingDemo(stage,cue){
   cue.textContent='Red faces you · Tilt to drive';
   const physics=window.BallZRacingPhysics,renderer=window.BallZRacingScene;
   if(!physics||!renderer||settings.reduced){const img=document.createElement('img');img.className='bz-preview-video';img.alt='Ball2-powered racer on Coral Coast';img.src='console-shell/art/thumb/racing.webp';stage.prepend(img);return ()=>{};}
   const canvas=document.createElement('canvas');canvas.width=480;canvas.height=270;canvas.setAttribute('aria-label','Preview of Coral Coast racing');stage.prepend(canvas);
   const race=new physics.Race({course:'coast',mode:'easy'});race.progress=90;race.speed=25;race.rivals.forEach((r,i)=>{r.progress=114+i*13;r.speed=25;});
   const scene=renderer.create(canvas);previewCleanup=()=>scene.destroy?.();
   let elapsed=0;
   return seconds=>{
     while(elapsed+1/60<=seconds&&!race.done){const gate=race.nextGate;const target=gate&&gate.distance-race.progress<80?gate.lane:0;
      race.step(1/60,Math.max(-1,Math.min(1,(target-race.lane)*2.2)));elapsed+=1/60;}
     scene.render(race.frame('race'));
     cue.textContent=race.boost>0?'Star collected — speed boost!':'Red faces you · Tilt to drive';
     stage.dataset.outcome=race.boost>0?'success':'';
   };
 }
 function basketballDemo(stage,cue){
   cue.textContent='Lean Ball2 · tap green to lock aim';
   const physics=window.BallZBasketballPhysics,renderer=window.BallZBasketballScene;
   if(!physics||!renderer?.Scene||settings.reduced){
     const img=document.createElement('img');img.className='bz-preview-video';img.alt='Ball2 over an illuminated basketball court';img.src='console-shell/art/thumb/basketball.webp';stage.prepend(img);return ()=>{};
   }
   const canvas=document.createElement('canvas');canvas.width=480;canvas.height=270;canvas.setAttribute('aria-label','Hoop Club free throw demonstration');stage.prepend(canvas);
   const scene=new renderer.Scene(canvas),distance=4.2,ideal=physics.idealPower(distance),shot=physics.shot(0,ideal,distance);
   return seconds=>{
     const flight=Math.max(0,seconds-2.6),aim=Math.max(0,.36*(1-seconds/1.25));
     const state=seconds<1.3?'aim':seconds<2.6?'power':flight<shot.duration?'flight':'result';
     scene.draw({state,distance,aim,power:state==='power'?Math.min(ideal,.15+(seconds-1.3)*.4):ideal,shot,axis:[.97,.12,.19],flightTime:Math.min(flight,shot.duration)});
     cue.textContent=state==='aim'?'Lean Ball2 · tap green to lock aim':state==='power'?'Tap green in the green zone':state==='flight'?'Watch your shot…':'Swish!';
     stage.dataset.outcome=state==='result'?'success':'';
   };
 }
 function courtGamesDemo(stage,cue){
   cue.textContent='Full Court 3v3 · Arcade Basketball';
   const renderer=window.BallZArcadeCourt,model=window.BallZCourtModel;
   if(!renderer?.Scene||!model?.ArcadeRound||settings.reduced){
     const img=document.createElement('img');img.className='bz-preview-video';img.alt='Basketball court';img.src='console-shell/art/thumb/basketball.webp';stage.prepend(img);return ()=>{};
   }
   const canvas=document.createElement('canvas');canvas.width=480;canvas.height=270;canvas.setAttribute('aria-label','Arcade basketball with ball return');stage.prepend(canvas);
   const scene=new renderer.Scene(canvas);let round=new model.ArcadeRound(),last=0,shotAt=.65;
   return seconds=>{
     if(seconds<last){round=new model.ArcadeRound();last=0;shotAt=.65}
     round.tick(Math.max(0,seconds-last));last=seconds;
     if(seconds>=shotAt){round.shoot(1,0);shotAt=seconds+1.2}
     scene.draw({round,gate:{phase:'ready'},axis:[1,0,0]});
     cue.textContent=round.last&&round.resultAge<.35?'Swish! Keep shooting.':'Toss + spin';
     stage.dataset.outcome=round.last&&round.resultAge<.35?'success':'';
   };
 }
 const demonstrations={golf:golfDemo,price:priceDemo,color:colorDemo,spin:spinDemo,racing:racingDemo,basketball:basketballDemo,'court-games':courtGamesDemo};
 function begin(id,type,afterLoad=false){
   if(!names[id]||!eligible()||(type!=='manual'&&(!settings.autoPreview||compact.matches)))return;
   // Racing and Basketball previews use the game's own renderer, loaded on demand.
   const lazy=window.BallZLazyGames;
   if(!afterLoad&&lazy?.needs(id)){stop();scheduledType=type;if(type==='hover')hoverId=id;const wait=revision,again=()=>{if(wait===revision)begin(id,type,true);};lazy.load(id).then(again,again);return;}
   stop();mode=type;activeId=id;
   const stamp=revision,{stage,cue}=previewStage(id);card.hidden=false;button.setAttribute('aria-expanded',String(id===settings.selected));shell.classList.add('bz-preview-open');card.dataset.mode=type;
   let render;try{render=demonstrations[id](stage,cue);render(0);}catch{stop();return;}
   if(settings.reduced)return; // Manual preview is a stable instruction in reduced-motion mode.
   const started=performance.now();let last=-Infinity;
   function tick(now){
      if(stamp!==revision)return;
      if(!eligible()){stop();return;}if(settings.reduced){if(mode!=='manual')stop();else{const id=activeId;begin(id,'manual');}return;}
      const elapsed=Math.min(5.2,(now-started)/1000);
      if(now-last>=42){last=now;try{render(elapsed);}catch{stop();return;}}
      if(elapsed<5.2){frame=requestAnimationFrame(tick);}
      else if(mode!=='manual')stop();else{render(5.2);frame=0;}
   }
   frame=requestAnimationFrame(tick);
 }
 function schedule(id,type){
   stop();
   if(type==='selected')return;
   if(!names[id]||!settings.autoPreview||compact.matches||!eligible())return;
   scheduledType=type;if(type==='hover')hoverId=id;
   timer=setTimeout(()=>{timer=0;begin(id,type);},type==='hover'?950:800);
 }
 button.addEventListener('click',()=>{if(!card.hidden&&mode==='manual'&&activeId===settings.selected){stop();return;}begin(settings.selected,'manual');});
 shelf.addEventListener('pointerover',e=>{
   if(!fine.matches||e.pointerType==='touch'||mode==='manual')return;
   const tile=e.target.closest('.bz-tile');if(!tile||tile.contains(e.relatedTarget))return;
   const id=tile.dataset.game;if(names[id])schedule(id,'hover');
 });
 shelf.addEventListener('pointerout',e=>{
   const tile=e.target.closest('.bz-tile');if(!tile||tile.contains(e.relatedTarget))return;
   if((scheduledType==='hover'&&hoverId===tile.dataset.game)||(mode==='hover'&&activeId===tile.dataset.game))stop();
 });
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!card.hidden){const explicit=mode==='manual';stop();if(explicit)button.focus({preventScroll:true});}});
 new MutationObserver(()=>{if(home.hidden)stop();}).observe(home,{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(()=>{if(panel.open)stop();}).observe(panel,{attributes:true,attributeFilter:['open']});
 compact.addEventListener?.('change',()=>{if(mode!=='manual')stop();});
 window.BallZQuickPreview={select(id){schedule(id,'selected');},stop};
})();
