/* One decision per screen. Native controls remain authoritative; the guide
   only selects existing options and calls their original launch actions. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZGuidedSetup=api.mount(root,document);
})(globalThis,function(){
 'use strict';
 const titles={golf:'Putt Club',price:'Price This!',color:'Color Rush',spin:'Spin Vault',twin:'Ball Twin'};
 const courseImages={meadow:'forest',lagoon:'lagoon',desert:'desert',sunset:'sunset',night:'night'};
 const courseImage=(button,thumb=true)=>courseImages[button?.dataset?.world]?(thumb?'console-shell/art/courses/':'golf-textures/')+courseImages[button.dataset.world]+'.webp':null;
 function plan(route,{saved=false,practice=false,players=1,ready=false,repeat=false,learn=true,guest=false}={}){
  const quick=repeat&&!saved?['repeat']:[];
  if(route==='golf')return [...(saved?['resume']:quick),'course','round',...(practice?['hole']:[]),'launch'];
  if(route==='price')return [...quick,'players',...(learn?['price-aim','price-lock','price-duel',...(players>1?[...(!guest?['price-pass']:[]),'price-predict']:[])]:[]),'launch'];
  if(route==='color')return [...(learn&&!guest?['color-tap']:[]),'launch'];
  if(route==='spin')return [...(learn&&!guest?['spin-turn']:[]),'launch'];
  if(route==='twin')return [...(learn&&!guest?['twin-place']:[]),'launch'];
  return [];
 }
 const lessons={
  'price-aim':['Twist to choose','Blue up','twist'],
  'price-lock':['Tap green','10 seconds','green'],
  'price-duel':['Which costs more?','Tap its color.','duel'],
  'price-pass':['Pass the ball','Tap green to start','pass'],
  'price-predict':['Guess higher','Tap blue','predict'],
  'color-tap':['Match blue','Tap blue.','match'],
  'spin-turn':['Twist the ball','Both hands','spin'],
  'twin-place':['Red up','On the floor','red']
 };
 // Practice is read-only: calibrated angular rate/pose, no detector changes.
 // Report success only from a deliberate motion, never a timer or random demo.
 function createPractice(){
  let turn=0,steady=0;
  return {push(kind,a,g,up,dt){
   if(!Array.isArray(a)||!Array.isArray(g)||!Array.isArray(up)||!Number.isFinite(dt)||dt<=0||dt>.15||![...a,...g,...up].every(Number.isFinite))return false;
   const rate=Math.hypot(...g),grav=Math.hypot(...a)/9.81;
   if(grav<.65||grav>1.4){steady=0;return false;}
   if(kind==='red'){steady=up[1]<-.88&&rate<.65?steady+dt:0;return steady>=.45;}
   if(kind==='twist'){if(up[1]>.62&&Math.abs(g[1])>.38&&Math.abs(g[1])/Math.max(.01,rate)>.62)turn+=Math.abs(g[1])*dt;return turn>.42;}
   if(kind==='spin'){if(rate>.7)turn+=rate*dt;return turn>.85;}
   return false;
  }};
 }
 function createProgress(storage){
  const cache=new Set(),key=(profile,route)=>'ballz-guided-lessons-v1:'+profile+':'+route;
  return {seen(profile,route){if(!profile)return false;const k=key(profile,route);if(cache.has(k))return true;try{return storage?.getItem(k)==='yes';}catch{return false;}},
   mark(profile,route){if(!profile)return;const k=key(profile,route);cache.add(k);try{storage?.setItem(k,'yes');}catch{}}};
 }
 function mount(win,doc){
  const get=id=>doc.getElementById(id),d=doc.createElement('dialog');
  d.id='bzGuidedSetup';d.setAttribute('aria-labelledby','bzGuideTitle');d.innerHTML='<header class="bz-guide-head"><button type="button" class="bz-guide-back">Back</button><strong id="bzGuideGame"></strong><div class="bz-guide-tools"><button type="button" id="bzGuideOptions" hidden>Options</button><span id="bzGuideProgress"></span></div></header><main class="bz-guide-main"><h1 id="bzGuideTitle"></h1><p id="bzGuideCopy"></p><div id="bzGuideVisual" hidden></div><div id="bzGuideFeedback" role="status" aria-live="polite" hidden></div><div id="bzGuideChoices"></div></main><footer class="bz-guide-footer"><div class="bz-guide-legend"><span>Red / blue: browse · Green: choose</span></div><p id="bzGuideFooter"></p></footer>';
  doc.body.append(d);
  let holePreviewNode=null;
  const choices=get('bzGuideChoices'),visual=get('bzGuideVisual'),heading=get('bzGuideTitle'),copy=get('bzGuideCopy'),back=d.querySelector('.bz-guide-back');
  let covered=false,route='',step='',ready=false,focus=0,buttons=[],actions=[],advanced=false,waiting=false,quickPriceEntry=false,rememberedSave=false,repeat=false,review=false,profile=null,known=false,lessonSucceeded=false,practiceMotion=null,lessonGesture='',lessonStarted=0;
  let storage;try{storage=win.localStorage;}catch{}const progress=createProgress(storage);
  const readGate=win.BallZInstructionGate?.create();
  const feedback=get('bzGuideFeedback'),options=get('bzGuideOptions'),footer=d.querySelector('.bz-guide-legend');
  const select=(id,value)=>{const n=get(id);if(!n)return;n.value=value;n.dispatchEvent(new Event('change',{bubbles:true}));};
  const routePage=()=>typeof page!=='undefined'?page:'';
    function advancedOptions(){advanced=true;close();const section=get(route);const details=section?.querySelector(route==='golf'?'.bz-golf-details':'.bz-price-details');if(details)details.open=true;}
  options.onclick=()=>lessons[step]?skipLessons():advancedOptions();
  function tutorialDone(){progress.mark(profile,route);}
  function rememberLabel(){
   if(route==='golf'){const course=get('golfCourses')?.querySelector('button[aria-pressed="true"] span')?.textContent||'Last course',round={9:'Front 9',back:'Back 9',18:'All 18'}[get('golfLength')?.value]||'';return [course,round].filter(Boolean).join(' · ');}
   const players=get('pricePeople')?.value||'1',len=get('priceLength')?.selectedOptions?.[0]?.textContent||'',mode=({daily:'Daily',family:'Family',party:'Quick'})[get('priceEdition')?.value]||'';return [players==='1'?'Solo':players+' players',mode,len].filter(Boolean).join(' · ');
  }
  const saved=()=>route==='golf'&&get('golfResumeRound')&&!get('golfResumeRound').hidden;
  function steps(){return plan(route,{saved:rememberedSave,practice:get('golfLength')?.value==='1',players:Number(get('pricePeople')?.value)||1,ready,repeat,learn:review||!known,guest:!ready});}
  function show(){if(!d.open&&!doc.querySelector('dialog[open]:not(#bzGuidedSetup)')){try{d.showModal();}catch{}}}
  function close(){win.BallZLiveCoach?.hide(visual.querySelector('.bz-lesson-motion'));if(d.open)d.close();}
  function choose(index,move=true){if(!buttons.length)return;focus=(index+buttons.length)%buttons.length;buttons.forEach((b,i)=>{b.classList.toggle('bz-guide-focus',i===focus);b.setAttribute('aria-current',i===focus?'true':'false');b.tabIndex=i===focus?0:-1;});if(step==='hole')holePreview(buttons[focus]);if(move){try{buttons[focus].focus({preventScroll:true});buttons[focus].scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});}catch{}}}
  function holePreview(b){
   const preview=holePreviewNode;if(!preview||!b?.dataset.hole)return;
   const i=Number(b.dataset.hole),region=typeof golfRegion==='number'?golfRegion:0;
   const course=win.BallZTour?.hole(region,i,get('golfDifficulty')?.value||'club');
   if(!course||preview.dataset.hole===b.dataset.hole)return;
   preview.dataset.hole=b.dataset.hole;
   preview.querySelector('strong').textContent='Hole '+(i+1)+' · '+course.name+' · Par '+course.par;
   if(win.BallZGolfWorld?.mini&&win.BallZGolf?.newBall)win.BallZGolfWorld.mini(preview.querySelector('canvas'),course,win.BallZGolf.newBall(course),0,{});
  }
  function add(label,detail,action,opts={}){
   const b=doc.createElement('button');b.type='button';if(opts.hole!==undefined){b.dataset.hole=opts.hole;b.addEventListener('pointerenter',()=>holePreview(b));b.addEventListener('focus',()=>holePreview(b));}if(opts.players)b.dataset.kidPlayers=String(opts.players);b.className='bz-guide-choice'+(opts.art?' bz-guide-art-choice':'');if(opts.art){const art=doc.createElement('img');art.className='bz-guide-art';art.alt='';art.draggable=false;art.decoding='async';art.loading='eager';art.src=opts.art;b.append(art);}
   const name=doc.createElement('strong');name.textContent=label;b.append(name);
   if(detail){const small=doc.createElement('small');small.textContent=detail;b.append(small);}
   b.addEventListener('click',()=>{if(!d.open||waiting)return;if(lessonSucceeded){next();return;}choose(buttons.indexOf(b),false);action();});
   buttons.push(b);actions.push(action);choices.append(b);if(opts.selected)focus=buttons.length-1;
  }
  function skipLessons(){if(!lessons[step])return;tutorialDone();step='launch';render();}
  function finishSelection(){step='launch';if((ready||!supported())&&start())return;render();}
  function next(){
   const seq=steps(),i=seq.indexOf(step);if(i<0||i+1>=seq.length)return;
   if(seq[i+1]==='launch'){if(lessons[step])tutorialDone();finishSelection();return;}
   step=seq[i+1];render();
  }
  function previous(){if(waiting||quickPriceEntry){close();showPage('home');return;}const seq=steps(),i=seq.indexOf(step);if(i>0){step=seq[i-1];render();}else{close();showPage('home');}}
  function instruction(symbol){
   visual.hidden=false;visual.dataset.gesture=symbol;win.BallZLiveCoach?.hide(visual.querySelector('.bz-lesson-motion'));visual.replaceChildren();
   const ball=doc.createElement('div');ball.className='bz-guide-ball';ball.setAttribute('aria-hidden','true');visual.append(ball);
   const cue=doc.createElement('span');cue.className='bz-guide-symbol';cue.setAttribute('aria-hidden','true');cue.textContent={twist:'↻',spin:'↻',green:'●',red:'●',duel:'←    →',predict:'↑',match:'●',pass:'→'}[symbol]||'';visual.append(cue);
   const gesture={twist:'twist-only',spin:'twist-only',pass:'pass',green:'tap-green-up',red:'red-floor',predict:'tap-blue'}[symbol];
   if(gesture&&win.BallZLiveCoach){const host=doc.createElement('div');host.className='bz-lesson-motion';visual.append(host);win.BallZLiveCoach.show(host,gesture,{session:step,valid:()=>d.open&&lessonGesture===symbol&&!visual.hidden});}

  }
  function lessonColorPractice(){return ['match','duel','predict'].includes(lessonGesture);}
  function lessonBack(){return steps().indexOf(step)>0;}
  function success(skipped=false,deliberate=false){
   if(!d.open||!lessons[step]||lessonSucceeded)return;
   if(deliberate&&steps().at(-2)!==step){win.BallZConsoleTone?.('confirm');next();return;}
   lessonSucceeded=true;feedback.hidden=false;feedback.textContent=skipped?'Ready to continue?':ready?(steps().at(-2)===step?'Tap green to play':'Tap green'):'Nice!';d.dataset.lessonSuccess='true';
   readGate?.confirm();win.BallZConsoleTone?.('confirm');
   choices.replaceChildren();buttons=[];actions=[];focus=0;add(ready&&steps().at(-2)===step?'Play':'Next',ready?'Tap green':'',next,true);choose(0);
   footer.textContent='';if(ready)back.textContent='Back · Shake';
  }
  function practiceLesson(){
   const [title,description,symbol]=lessons[step];lessonGesture=symbol;if(ready){footer.textContent='';if(lessonBack())back.textContent='Back · Shake';}
   heading.textContent=title;copy.textContent=description;
   practiceMotion=createPractice();lessonStarted=win.performance.now();readGate?.reset();
   if(ready){
    instruction(symbol);
    if(symbol==='duel'){visual.replaceChildren();visual.innerHTML='<div class="bz-lesson-pair"><div class="bz-lesson-red"><span class="bz-product-icon bz-product-apple" aria-hidden="true"></span>Apple</div><div class="bz-lesson-blue"><span class="bz-product-icon bz-product-bike" aria-hidden="true"><i></i></span>Bike</div></div>';}
    if(symbol==='match'){visual.replaceChildren();const mark=doc.createElement('div');mark.className='bz-lesson-target';mark.textContent='BLUE';visual.append(mark);}
    add('Next','Tap green',next);
   }else{
    if(step==='price-aim'){heading.textContent='Change your guess';copy.textContent='Tap + or −.';visual.hidden=false;visual.dataset.gesture='guess';visual.innerHTML='<strong class="bz-lesson-guess">$20.00</strong>';const demo=amount=>()=>{visual.querySelector('strong').textContent=amount;success();};add('−','',demo('$19.20'));add('+','',demo('$20.80'),{selected:true});}
    else if(step==='price-lock'){heading.textContent='Lock your guess';copy.textContent='';add('Lock in','',success);}
    else if(step==='price-duel'){heading.textContent='Which costs more?';copy.textContent='';add('Apple','',()=>{feedback.hidden=false;feedback.textContent='Try the bike.';});add('Bike','',success,{selected:true});}
    else if(step==='price-predict'){heading.textContent='Guess higher';copy.textContent='';add('Lower','',()=>{feedback.hidden=false;feedback.textContent='Try higher.';});add('Higher','',success,{selected:true});}
    else add('Next','',next);
   }
  }
  function start(){
   const startId=route==='golf'?(ready?'golfStartBall':'golfStartDemo'):route==='price'?(ready?'priceStartBall':'priceStartDemo'):route==='color'?'colorStart':route==='spin'?'spinStart':'bzTwinStart';
   const native=get(startId);if(!native||native.disabled||native.hidden||(!ready&&win.BallZDevDemo===false))return false;
   close();
   if(route==='twin'&&!ready){win.BallZTwinEntry?.start({demo:true});return true;}
   native.click();return true; // Original game and connection gates own launch.
  }
  const supported=()=>win.BallZConnectionUX?.snapshot?.().supported??!!win.navigator?.bluetooth;
  function render(){
   if(!route||advanced)return;
   readGate?.reset(lessons[step]?2200:500);
   const seq=steps();if(!seq.includes(step))step=seq[0];
   get('bzGuideGame').textContent=titles[route];get('bzGuideProgress').textContent=lessons[step]?(seq.indexOf(step)+1)+' / '+seq.length:'';
   const entering=d.dataset.step!==step||d.dataset.route!==route;d.dataset.route=route;d.dataset.step=step;d.dataset.ready=String(ready);
   const courseArt=route==='golf'&&step!=='course'?courseImage(get('golfCourses')?.querySelector('button[aria-pressed="true"]'),false):null;
   if(courseArt){try{d.style.setProperty('--bz-stage-art','url("'+new URL(courseArt,doc.baseURI).href+'")');}catch{d.style.removeProperty('--bz-stage-art');}}else d.style.removeProperty('--bz-stage-art');
   d.dataset.lesson=String(!!lessons[step]);delete d.dataset.lessonSuccess;lessonSucceeded=false;lessonGesture='';practiceMotion=null;feedback.hidden=true;feedback.textContent='';
   options.hidden=waiting||(!lessons[step]&&!['golf','price'].includes(route));
   footer.innerHTML=ready?'<span><i class="blue"></i>Tap blue · Left</span><span><i class="red"></i>Tap red · Right</span><span><i class="green"></i>Tap green · Choose</span><span>'+(options.hidden?'Toss · Back':'Shake · Options</span><span>Toss · Back')+'</span>':'<span>Click · Choose</span><span>Esc · Back</span>';
   win.BallZMenuKey?.decorate(footer);

   back.textContent=(step===seq[0]?'Home':'Back')+(ready&&!lessons[step]?' · Toss':'');options.textContent=lessons[step]?(ready?'Toss · Skip':'Skip tutorial'):route==='price'?(ready?'Advanced options · Shake':'Advanced options'):ready?'Options · Shake':'Options';win.BallZLiveCoach?.hide(visual.querySelector('.bz-lesson-motion'));visual.hidden=true;holePreviewNode?.remove?.();holePreviewNode=null;choices.replaceChildren();buttons=[];actions=[];focus=0;
   get('bzGuideFooter').textContent='';
   if(waiting){heading.textContent='Getting your game ready…';copy.textContent=get('priceLobbyStatus')?.textContent||'Please wait';get('bzGuideProgress').textContent='';footer.textContent='Back to cancel';d.dataset.loading='true';return;}delete d.dataset.loading;
   if(quickPriceEntry&&step==='launch'){
    back.textContent='Home';heading.textContent='Couldn’t start the demo';copy.textContent=get('priceLobbyStatus')?.textContent||'Please try again.';
    if(win.BallZQuickPriceDemo?.available())add('Try again','Solo · 5 rounds',()=>{if(!win.BallZQuickPriceDemo.start())render();},{selected:true});
    add('Game setup','',()=>{quickPriceEntry=false;step=steps()[0];render();});
   }else if(step==='repeat'){
    heading.textContent='Play again?';copy.textContent='';
    add('Play',rememberLabel(),()=>{step='launch';if(!start())render();},{selected:true});
    add('New setup','',next);
    if(known&&route==='price')add('Learn controls','',()=>{review=true;step='price-aim';render();});
   }else if(step==='resume'){
    heading.textContent='Play a round';copy.textContent='';
    const b=get('golfResumeRound');if(b&&!b.disabled&&!b.hidden)add('Continue',get('golfResumeDetail')?.textContent||'',()=>{close();b.click();},{selected:true});
    else if(supported()&&!ready)add('Connect your ball','Use the original ball to continue.',()=>get('connect')?.click());
    add('New round','',()=>{step='course';render();});
   }else if(step==='course'){
    heading.textContent='Pick a course';copy.textContent='';
    const list=[...get('golfCourses')?.querySelectorAll('button')||[]];
    for(const b of list)add(b.querySelector('span')?.textContent||b.textContent,'',()=>{b.click();next();},{art:courseImage(b),selected:b.getAttribute('aria-pressed')==='true'});
   }else if(step==='round'){
    heading.textContent='Holes';copy.textContent='';
    for(const [v,name,detail] of [['9','Front 9',''],['back','Back 9',''],['18','All 18',''],['1','Practice','1 hole']])add(name,detail,()=>{select('golfLength',v);next();},{selected:get('golfLength').value===v});
   }else if(step==='hole'){
    heading.textContent='Pick a hole';copy.textContent='';
    const preview=doc.createElement('div');preview.id='bzHolePreview';preview.className='bz-hole-preview';preview.innerHTML='<canvas width="256" height="168" aria-hidden="true"></canvas><strong></strong>';holePreviewNode=preview;choices.before?.(preview);
    const n=get('golfPractice');for(const o of n.options){const match=o.textContent.match(/^\s*(\d+)\s*·\s*(.*)$/);add(match?match[1]:o.textContent,match?match[2]:'',()=>{select('golfPractice',o.value);next();},{selected:n.value===o.value,hole:o.value});}
   }else if(['players','mode','length'].includes(step)){
    const id={players:'pricePeople',mode:'priceEdition',length:'priceLength'}[step],n=get(id);
    heading.textContent={players:'Players',mode:'Pick a game',length:'Rounds'}[step];copy.textContent={players:'',mode:'',length:''}[step];
    for(const o of n.options)if(!o.disabled&&!o.hidden)add(o.textContent,'',()=>{select(id,o.value);if(step==='players'&&route==='price'){select('priceEdition','party');select('priceLength','quick');}next();},{selected:n.value===o.value,players:step==='players'?Number(o.value):0});
   }else if(lessons[step]){
    practiceLesson();
   }else if(step==='launch'){
    heading.textContent='Ready to play?';copy.textContent='';
    if(ready)add('Play','',()=>{if(!start())render();},{selected:true});
    else{
     if(supported())add('Connect your ball','',()=>get('connect')?.click(),{selected:true});
     if(win.BallZDevDemo!==false&&['golf','price','twin'].includes(route))add(route==='twin'?'Explore demo':'Try demo','',()=>{if(!start())render();},{selected:!supported()});
     else if(!supported())copy.textContent='Open BallZ in a Bluetooth-enabled browser to connect your ball.';
    }
   }
   choices.dataset.count=String(buttons.length);
   if(buttons.length)choose(focus);
   if(entering&&!win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches&&!get('bzConsole')?.classList?.contains?.('bz-reduce')){
    heading.animate?.([{opacity:.78,transform:'translateY(5px)'},{opacity:1,transform:'translateY(0)'}],{duration:170,easing:'ease-out'});
    choices.animate?.([{opacity:.7,transform:'translateY(9px)'},{opacity:1,transform:'translateY(0)'}],{duration:200,easing:'ease-out'});
   }
  }
  back.onclick=previous;d.addEventListener('cancel',e=>{e.preventDefault();previous();});
  d.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)&&!waiting&&!lessonSucceeded){e.preventDefault();choose(focus+(e.key==='ArrowRight'?1:-1));}});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&practiceMotion&&!lessonSucceeded)practiceMotion=createPractice();});
  function observe(nextRoute,isReady,meta={}){
   const actual=routePage(),quickLoading=actual==='price'&&!!win.BallZQuickPriceDemo?.pending,
    gameLoading=actual==='price'&&typeof priceLoading!=='undefined'&&priceLoading&&(route==='price'||quickLoading);
   if(gameLoading){
    if(quickLoading&&!waiting){route='price';step='launch';ready=!!isReady;advanced=false;quickPriceEntry=true;rememberedSave=false;repeat=false;review=false;profile=meta.profile??'guest';known=progress.seen(profile,route);}
    if(!waiting){waiting=true;render();show();}else{const status=get('priceLobbyStatus')?.textContent||'Please wait';if(copy.textContent!==status)copy.textContent=status;}return;
   }
   if(waiting){waiting=false;if(nextRoute==='price')render();}
   if(!Object.hasOwn(titles,nextRoute)){
    close();route='';step='';advanced=false;quickPriceEntry=false;rememberedSave=false;repeat=false;review=false;profile=null;known=false;return;
   }
   const changed=route!==nextRoute,connectionChanged=ready!==!!isReady;
   const resolved=meta.profile??(isReady?null:'guest'),identityChanged=profile!==resolved;
   ready=!!isReady;
   if(changed){route=nextRoute;advanced=false;quickPriceEntry=false;rememberedSave=!!saved();repeat=!!meta.preferred&&!rememberedSave;review=false;profile=resolved;known=progress.seen(profile,route);step=steps()[0];}
   else if(identityChanged){profile=resolved;known=progress.seen(profile,route);if(connectionChanged&&ready&&step==='launch'&&!known&&route!=='golf'){const first=steps().find(x=>lessons[x]);if(first)step=first;}if(step===steps()[0]&&meta.preferred&&!rememberedSave){repeat=true;step='repeat';}if(!steps().includes(step))step='launch';}
   if(advanced)return;
   if(win.BallZPuttSpacePrompt?.open){close();return;}
   if(doc.querySelector('dialog[open]:not(#bzGuidedSetup)')){covered=true;return;}
   if(covered){covered=false;readGate?.reset(lessonSucceeded?900:lessons[step]?2200:500);if(practiceMotion&&!lessonSucceeded)practiceMotion=createPractice();}
   if(changed||connectionChanged||identityChanged||!d.open){render();show();if(d.open){readGate?.reset(lessons[step]?2200:500);choose(focus);}}
  }
  function action(action){
   if(!d.open||doc.hidden)return false;
   const confirm=win.BallZDirectMenu;
   if(action==='menu'&&options.hidden&&!lessons[step])return true;
   if(action==='back'&&ready&&lessons[step]){confirm?.cancelSelection?.('guided-setup');skipLessons();return true;}
   if((action==='back'||action==='menu')&&confirm?.cancelSelection?.('guided-setup'))return true;
   if(readGate&&!readGate.ready())return true;
   if(ready&&lessons[step]){
    if(action==='menu'){if(lessonBack())previous();return true;}
    if(lessonBack()&&(lessonSucceeded?action==='right':!lessonColorPractice()&&action==='left')){previous();return true;}
   }
   if(lessonSucceeded){if(action==='select')next();return true;}
   if(action==='back'){previous();return true;}
   if(action==='menu'){if(options.hidden)previous();else advancedOptions();return true;}
   if(waiting||lessonSucceeded)return true;
   if(ready&&lessons[step]){
    if(['green','pass'].includes(lessonGesture)&&action==='select'){success(false,true);return true;}
    if(['match','duel','predict'].includes(lessonGesture)&&action==='left'){success(false,true);return true;}
    if(['match','duel','predict'].includes(lessonGesture)&&action==='right'){feedback.hidden=false;feedback.textContent='Try blue.';return true;}
    if(action==='select')next(); // the displayed Next action is already intentional
    return true;
   }
   if(action==='left'||action==='right'){confirm?.cancelSelection?.('guided-setup');choose(focus+(action==='right'?1:-1));}
   else if(action==='select'&&actions[focus]){const b=buttons[focus],run=actions[focus];confirm?.select?.(b,run,'guided-setup')??run();}
   return true;
  }
  function sample(a,g,up,dt){
   if(!d.open||!ready||doc.hidden||covered||lessonSucceeded||!practiceMotion||readGate&&!readGate.ready()||win.performance.now()-lessonStarted<250)return;
   if(practiceMotion.push(lessonGesture,a,g,up,dt))success();
  }
  // Small pre-sized covers are warmed only on course-selection intent.
  let warmed=false;
  function warmCourseImages(){
   if(warmed||!win.Image)return;
   warmed=true;
   for(const theme of Object.keys(courseImages)){const image=new win.Image();image.fetchPriority='low';image.src=courseImage({dataset:{world:theme}});}
  }
  return {observe,action,sample,inputReady:()=>readGate?.ready()??true,warmCourseImages,get open(){return d.open},get route(){return route}};
 }
 return {mount,plan,lessons,createPractice,createProgress,courseImage};
});
