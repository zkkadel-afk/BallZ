/* Menu-only adapter. Existing game buttons, settings and lifecycle stay authoritative. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZLobbyControls=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const names=['golf','price','color','spin','twin'];
 function menuRoute(route,state){
  if(route==='home')return 'home';
  if(!names.includes(route)||!state.visible)return '';
  if(route==='golf')return state.lobby&&state.golfState==='lobby'?'golf':'';
  if(route==='price')return state.lobby&&!state.priceLoading&&!state.priceSession?'price':'';
  if(route==='twin')return state.twinMenu?'twin':'';
  return !state.round?route:'';
 }
 const selectors={
  golf:['#golfCourses button','.putt-round-choices button','#golfPlaySpace','#golfRollOpt','#golfPractice','#golfResumeRound','#golfStartBall','#golfStartDemo','.bz-golf-details>summary','.putt-options summary','#golfSpaceLab','#golfWide','.putt-passport summary','.putt-passport-grid button','.putt-how summary'],
  price:['[data-bz-price-choice]','#pricePeople','#priceEdition','#priceLength','#priceStartBall','#priceStartDemo','.bz-price-details summary','#priceMusic','#priceReverse','#priceVolume','#priceTV'],
  color:['#colorStart'],
  spin:['#spinStart'],
  twin:['#bzTwinStart']
 };
 function available(el){
  if(!el||el.disabled||el.closest('[hidden],[inert]')||el.getAttribute('aria-disabled')==='true')return false;
  const details=el.closest('details');
  return !(details&&!details.open&&!el.matches('summary'))&&el.getClientRects().length>0;
 }
 // Mirror native options with large controller-friendly buttons. The original
 // select remains the sole source of truth and its existing listeners still run.
 function priceChoices(doc){
  const groups=[];let ballReady=false,partyCue=null,players=null;
  const labels={pricePeople:'Players',priceEdition:'Game type',priceLength:'Rounds'};
  const short={party:'Classic Game',family:'Family Pace',daily:'Daily Challenge'};
  for(const id of Object.keys(labels)){
   const select=doc.getElementById(id);if(!select?.parentElement||!select.options?.length)continue;
   const group=doc.createElement('div');group.className='bz-price-choices';group.setAttribute('role','group');group.setAttribute('aria-label',labels[id]);
   const buttons=[];
   for(const opt of select.options){
    const b=doc.createElement('button');b.type='button';b.dataset.bzPriceChoice=id;b.dataset.value=opt.value;
    b.addEventListener('click',()=>{if(opt.disabled||select.disabled)return;select.value=opt.value;select.dispatchEvent(new Event('change',{bubbles:true}));update();});
    group.append(b);buttons.push({b,opt});
   }
   select.after(group);select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');
   const label=select.parentElement.querySelector('label[for="'+id+'"]');if(label)label.textContent=labels[id];
   if(id==='pricePeople'&&label){
    players=select;
    partyCue=doc.createElement('span');partyCue.className='bz-party-cue';partyCue.hidden=true;
    label.append(partyCue);
   }
   groups.push({select,buttons});
  }
  function update(isReady=ballReady){
   ballReady=isReady;
   if(partyCue&&players){
    // Read the native select rather than manufacturing a second player model.
    const count=Number(players.value),option=[...players.options].find(o=>o.value===players.value&&!o.disabled&&!o.hidden);
    const shared=!!option&&count>1;
    if(partyCue.hidden===shared)partyCue.hidden=!shared;
    const copy=shared?(ballReady?'Pass the ball as turns change.':'Take turns at the screen.'):'';
    if(partyCue.textContent!==copy)partyCue.textContent=copy;
   }
   for(const {select,buttons} of groups)for(const {b,opt} of buttons){
    const label=short[opt.value]||opt.textContent;if(b.textContent!==label)b.textContent=label;
    const pressed=String(select.value===opt.value);if(b.getAttribute('aria-pressed')!==pressed)b.setAttribute('aria-pressed',pressed);
    const disabled=!!(select.disabled||opt.disabled),hidden=!!opt.hidden;if(b.disabled!==disabled)b.disabled=disabled;if(b.hidden!==hidden)b.hidden=hidden;
   }
  }
  update();return {update};
 }
 function create(doc,legend,onToggle,onCue,onTutorial,preferredStart=()=>false){
  const get=id=>doc.getElementById(id), docks=new Map();
  // Keep every original Price This control and listener; fold secondary
  // instructions/settings into one optional section.
  const choices=priceChoices(doc);
  const price=get('price'),how=price?.querySelector?.('.price-how'),priceStage=price?.querySelector?.('.price-stage');
  if(how?.parentElement&&priceStage?.parentElement){
   const detail=doc.createElement('details');detail.className='bz-price-details';
   const head=doc.createElement('summary');head.textContent='How to play, settings & sources';
   detail.append(head);priceStage.after(detail);detail.append(how);
   const sources=price.querySelector('.price-footer-note');if(sources){const copy=sources.cloneNode(true);copy.className='bz-price-source-note';detail.append(copy);}
  }
  // All existing golf setup options and records stay accessible, but one
  // disclosure keeps the main choice path free of secondary information.
  const golf=get('golf'),golfSetup=golf?.querySelector?.('.golf-setup');
  if(golfSetup?.parentElement){
   const extra=[...golfSetup.querySelectorAll('.golf-best,.putt-options,.putt-passport,.putt-how')];
   if(extra.length){const detail=doc.createElement('details');detail.className='bz-golf-details';
    const summary=doc.createElement('summary');summary.textContent='Options & records';detail.append(summary,...extra);golfSetup.append(detail);}
   // Keep the native controls and their events; only group them into one
   // course-first launch strip. No controls are copied or reimplemented.
   const config=doc.createElement('div'),launch=doc.createElement('div');
   config.className='bz-golf-round-config';launch.className='bz-golf-launch-actions';
   for(const selector of ['h2','#golfSetupIntro','label[for="golfLength"]','.putt-round-choices','.putt-space-wrap','#golfLength','#golfPractice','#golfDifficulty']){
    const el=golfSetup.querySelector(selector);if(el)config.append(el);
   }
   for(const id of ['golfResumeRound','golfSavedNotice','golfStartBall','golfConnect','golfStartDemo','golfConnection']){
    const el=get(id);if(el)launch.append(el);
   }
   golfSetup.prepend(config,launch);
  }
  // Ball Twin owns sensors once Start is pressed. Before that it is a real
  // console menu with a single, unmistakable action.
  const twin=get('twin');
  if(twin?.querySelector?.('.twin-stage')?.parentElement){
   const launch=doc.createElement('div');launch.className='bz-twin-lobby';
   launch.innerHTML='<div class="game-header"><button class="quiet" type="button" data-page="home">Arcade</button><h2>Ball Twin</h2><span>Motion sandbox</span></div><div class="bz-twin-feature"><div class="bz-lobby-feature-copy"><strong>Meet your twin.</strong><p>Watch your ball move on screen, just like the one in your hands.</p></div><div class="bz-twin-launch"><h2>Motion preview</h2><button class="primary" type="button" id="bzTwinStart">Start Ball Twin</button><p class="bz-twin-next">Place your ball on the floor, red side up.</p></div></div>';
   twin.prepend(launch);launch.querySelector('[data-page="home"]').addEventListener('click',()=>showPage('home'));
   launch.querySelector('#bzTwinStart').addEventListener('click',()=>{if(!ready&&globalThis.BallZDevDemo===false){get('connect')?.click();return;}window.BallZTwinEntry?.start();});
  }
  let route='',focus=null,owner=false,ready=false,inputState='';
  for(const id of names){
   const section=get(id);if(!section)continue;
   const dock=doc.createElement('div');dock.className='bz-lobby-dock';dock.hidden=true;
   const controls=legend.cloneNode(true);delete controls.dataset.pulse;controls.hidden=false;
   const prompt=doc.createElement('div');prompt.className='bz-lobby-prompt';prompt.setAttribute('role','status');prompt.setAttribute('aria-live','polite');
   const copy=controls.querySelector('[data-gesture="select"] .bz-gesture-copy b');
   const back=controls.querySelector('[data-gesture="back"] .bz-gesture-copy b'),backSmall=controls.querySelector('[data-gesture="back"] .bz-gesture-copy small');
   if(back)back.textContent='Back to arcade';if(backSmall)backSmall.textContent='Toss & catch';
   const button=doc.createElement('button');button.type='button';button.className='bz-lobby-mode';button.dataset.bzLobbyMode='true';button.hidden=true;
   button.innerHTML='<span class="bz-mode-icon" aria-hidden="true"></span><span><strong>Ball paused</strong><small>Resume controls</small></span>';
   button.addEventListener('click',onToggle);
   const row=doc.createElement('div');row.className='bz-lobby-command';row.append(prompt);if(onTutorial){const help=doc.createElement('button');help.type='button';help.className='bz-lobby-tutorial';help.textContent='Try controls';help.addEventListener('click',()=>onTutorial(id));row.append(help);}row.append(button);dock.append(row,controls);
   const header=id==='twin'?section.querySelector('.bz-twin-lobby .game-header'):section.querySelector('.golf-header,.price-header,.game-header');
   if(header?.parentElement)header.parentElement.append(dock);else section.append(dock);
   docks.set(id,{dock,controls,button,prompt,copy});
  }
  function clear(){if(focus)focus.classList.remove('bz-lobby-focus');focus=null;}
  function items(){const section=get(route);return section?(selectors[route]||[]).concat('.bz-lobby-tutorial').flatMap(s=>s==='#bzMasterMute'?[get('bzMasterMute')]:[...section.querySelectorAll(s)]).filter(available):[];}
  const initialCopy={golf:'Choose a course and round',price:'Choose players and game',color:'Connect your ball to play',spin:'Connect your ball to play',twin:'Meet your Ball Twin'};
  // These are labels for existing actions, not new demo routes. Only the
  // existing native guest actions can launch a demo, and their native hidden/
  // disabled gates stay authoritative.
  function connection(){return globalThis.BallZConnectionUX?.snapshot?.()||null;}
  function supported(){return connection()?.supported??(typeof navigator!=='undefined'&&!!navigator.bluetooth);}
  function setText(node,copy){if(node&&node.textContent!==copy)node.textContent=copy;}
  function refreshEntryCopy(){
   const capable=supported();
   for(const [id,buttonId] of [['golf','golfStartDemo'],['price','priceStartDemo']]){
    if(route!==id)continue;
    const demo=get(buttonId);
    if(demo&&globalThis.BallZDevDemo!==false){
     const save=id==='golf'?get('golfResumeRound'):null,hasSave=!!save&&!save.hidden,primary=!capable&&!(hasSave&&!save.disabled);
     const copy=hasSave?'Start new demo':'Try demo',label=hasSave?'Start a new demo without a ball':'Try demo without a ball';
     setText(demo,copy);
     if(demo.getAttribute('aria-label')!==label)demo.setAttribute('aria-label',label);
     if(demo.dataset.bzDemoPrimary!==String(primary))demo.dataset.bzDemoPrimary=String(primary);
    }
   }
   if(route==='golf'){
    const action=connection()?.action;
    if(action==='Connect ball')setText(get('golfConnect'),'Connect your ball');
   }
   if(route==='twin'){
    setText(get('bzTwinStart'),ready?'Play':globalThis.BallZDevDemo===false?'Connect your ball':'Explore Ball Twin');
    const hint=get('twin')?.querySelector?.('.bz-twin-next');
    setText(hint,ready?'Place your ball on a flat surface, red side up.':globalThis.BallZDevDemo===false?'Connect your ball for live motion.':'Try simulated motion without a ball, or connect for live control.');
   }
  }
  const labels={pricePeople:'players',priceEdition:'game type',priceLength:'rounds',golfPractice:'practice hole',golfPlaySpace:'play space',golfSpaceLab:'roll lab',priceVolume:'volume',golfResumeRound:'play',golfStartBall:'play',golfStartDemo:'try the demo',priceStartBall:'play',priceStartDemo:'try the demo',colorStart:'start round',spinStart:'start round',bzTwinStart:'start Ball Twin'};
  function promptText(){
   if(!route)return '';
   if(!owner){
    if(ready)return 'Ball controls paused · Resume when ready';
    if((route==='color'||route==='spin')&&!supported())return 'Ball required · use a compatible browser';
    return initialCopy[route];
   }
   if(inputState==='waiting')return 'Waiting for your ball…';
   if(!focus)return 'Tap red or blue to choose';
   const label=labels[focus.id]||focus.getAttribute('aria-label')||focus.textContent?.trim().replace(/\s+/g,' ')||'this';
   if(focus.id==='bzMasterMute')return 'Tap green to '+(focus.dataset.muted==='true'?'unmute':'mute')+' arcade audio';
   if(focus.id==='golfResumeRound')return 'Tap green to '+(get('golfResumeLabel')?.textContent?.toLowerCase()||'play');
   if(focus.tagName==='SELECT'||focus.type==='range')return 'Tap green to change '+label;
   if(/^(golfStart|priceStart|colorStart|spinStart|bzTwinStart)/.test(focus.id))return 'Tap green to '+label;
   if(focus.closest('#golfCourses'))return 'Tap green to choose '+(focus.firstElementChild?.textContent||label);
   if(focus.matches('.putt-round-choices button'))return 'Tap green to choose '+(focus.childNodes?.[0]?.textContent||label);
   return 'Tap green to select '+label;
  }
  function updatePrompt(){const d=docks.get(route);if(!d)return;const txt=promptText();if(d.prompt.textContent!==txt)d.prompt.textContent=txt;}
  function choose(target,scroll=true,moveFocus=true){
   if(!target)return;clear();focus=target;target.classList.add('bz-lobby-focus');if(moveFocus)target.focus({preventScroll:true});
   if(scroll)target.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});
   const action=docks.get(route)?.controls.querySelector('[data-gesture="select"] .bz-gesture-copy b');
   if(action)action.textContent=target.tagName==='SELECT'||target.type==='range'?'Change option':'Select';updatePrompt();
  }
  function initial(list){
   if(route==='price')return (preferredStart(route)&&list.find(x=>['priceStartBall','priceStartDemo'].includes(x.id)))||list.find(x=>x.dataset.bzPriceChoice==='pricePeople'&&x.getAttribute('aria-pressed')==='true')||list[0];
   if(route==='golf')return list.find(x=>x.id==='golfResumeRound')||(preferredStart(route)&&list.find(x=>['golfStartBall','golfStartDemo'].includes(x.id)))||list.find(x=>x.closest('#golfCourses')&&x.getAttribute('aria-pressed')==='true')||list[0];
   return list[0];
  }
  function render(next,active,isReady,state){
   owner=active;ready=isReady;inputState=state;if(next==='price'){choices.update(isReady);const note=get('priceLobbyStatus');if(note){const suppress=isReady&&note.textContent.startsWith('Connect the ball for physical play.');if(note.dataset.bzReadyNote!==String(suppress))note.dataset.bzReadyNote=String(suppress);}}
   if(route!==next){clear();route=next;}
   refreshEntryCopy();
   for(const [id,d] of docks){if(d.dock.hidden!==(id!==next))d.dock.hidden=id!==next;if(id!==next)continue;
    if(d.controls.hidden)d.controls.hidden=false;d.controls.dataset.bzKeyMode=active?'ball':isReady?'paused':'demo';d.controls.setAttribute('aria-label',active?'Ball2 controls':isReady?'Ball2 controls — resume controls to use':'Ball2 controls — connect to use');
    if(d.button.hidden===isReady)d.button.hidden=!isReady;if(d.button.getAttribute('aria-pressed')!==String(active))d.button.setAttribute('aria-pressed',String(active));
    const title=active?'Ball in control':'Ball paused',detail=active?(inputState==='waiting'?'Waiting for motion':'Pause controls'):'Resume controls';
    if(d.button.querySelector('strong').textContent!==title)d.button.querySelector('strong').textContent=title;
    if(d.button.querySelector('small').textContent!==detail)d.button.querySelector('small').textContent=detail;
   }
   if(globalThis.BallZGuidedSetup?.open){clear();return;}
   if(!active){clear();updatePrompt();return;}
   if(route&&!available(focus))choose(initial(items()),false);updatePrompt();
  }
  function handle(action){
   const list=items(),current=list.includes(focus)?focus:initial(list);
   if(!current)return false;
   if(action==='left'||action==='right'){globalThis.BallZDirectMenu?.cancelSelection?.('lobby');onCue(action);choose(list[(list.indexOf(current)+(action==='right'?1:-1)+list.length)%list.length]);return true;}
   if(action!=='select')return false;
   onCue('select');
   if(current.tagName==='SELECT'){
    const opts=[...current.options].filter(o=>!o.disabled&&!o.hidden),i=opts.findIndex(o=>o.value===current.value);
    if(opts.length){current.value=opts[(i+1)%opts.length].value;current.dispatchEvent(new Event('change',{bubbles:true}));}
   }else if(current.type==='range'){
    const next=Number(current.value)+10;current.value=String(next>Number(current.max)?Number(current.min):next);current.dispatchEvent(new Event('input',{bubbles:true}));
   }else {
    const confirm=globalThis.BallZDirectMenu;if(confirm?.select?.(current,undefined,'lobby')===false)return true;if(!confirm?.select)current.click();
    if(route==='golf'&&current.closest('#golfCourses')){
     const updated=items();choose(updated.find(x=>x.matches('.putt-round-choices button')&&x.getAttribute('aria-pressed')==='true')||updated.find(x=>x.matches('.putt-round-choices button'))||current);
    }else if(route==='price'&&current.dataset.bzPriceChoice){
     const next={pricePeople:'priceEdition',priceEdition:'priceLength'}[current.dataset.bzPriceChoice],updated=items();
     choose(next?(updated.find(x=>x.dataset.bzPriceChoice===next&&x.getAttribute('aria-pressed')==='true')||updated.find(x=>x.dataset.bzPriceChoice===next)||current):(updated.find(x=>x.id==='priceStartBall'||x.id==='priceStartDemo')||current));
    }else if(route==='golf'&&current.dataset.passportHole!=null){
     const updated=items(),target=updated.find(x=>x.id==='golfStartBall'||x.id==='golfStartDemo')||updated.find(x=>x.id==='golfPractice');if(target)choose(target);
    }else if(route==='golf'&&current.matches('.putt-round-choices button')){
     const updated=items();choose(updated.find(x=>x.id==='golfPractice')||updated.find(x=>x.id==='golfStartBall'||x.id==='golfStartDemo')||current);
    }
   }
   return true;
  }
  function followPointer(target){
   const list=items(),selected=list.find(x=>x===target||x.contains?.(target));if(selected)choose(selected,false,false);
  }
  function directItems(){
   const D=globalThis.BallZDirectMenu;if(!D)return [];
   const list=items(),spinSaved=route==='spin'&&globalThis.BallZArcadeResume?.('spin'),quick=list.find(x=>['golfStartBall','priceStartBall','colorStart','spinStart','bzTwinStart'].includes(x.id)&&!spinSaved),resume=list.find(x=>x.id==='golfResumeRound'||spinSaved&&x.id==='spinStart');
   return D.build(list,{quick,resume,quickLabel:route==='twin'?'Start Ball Twin':'Quick game'});
  }
  return {render,handle,clear,followPointer,directItems,legend:()=>docks.get(route)?.controls};
 }
 return {menuRoute,create,priceChoices};
});
