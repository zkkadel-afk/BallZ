/* One full-screen choice or instruction at a time, for every physical round.
   Retains the original space preference and golfStart selection contract. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 else if(root.BallZPlaySpace)root.BallZPuttSpacePrompt=api.mount(root,document,root.BallZPlaySpace);
})(globalThis,function(){
 'use strict';
 const spacesCopy=[['roll','ROLL','On the floor'],['toss','TOSS','In your hands'],['seated','SEATED','Twist in your hands']];
 const precision=[
  ['Near the hole','Use the precision dial.','precision'],
  ['Blue side up','','blue'],
  ['Twist to aim','','twist'],
  ['Tap green to lock','','green'],
  ['Twist for power','','twist'],
  ['Tap green to putt','','green']
 ];
 function lessons(style){
  return style==='seated'?precision.slice(1):style==='toss'?[
   ['Blue side up','','blue'],
   ['Twist to aim','','twist'],
   ['Tap green to lock','','green'],
   ['Toss gently','Toss gently upward.','toss'],
   ...precision
  ]:[
   ['Set Ball2 down','Green down. Red right.','floor'],
   ['Tilt to aim','Lean left or right.','tilt'],
   ['Roll gently','Clear floor. Soft stop.','roll'],
   ['Pick up Ball2','Wait until it stops.','pickup'],
   ...precision
  ];
 }
 function mount(win,doc,spaces){
  const dialog=doc.createElement('dialog');dialog.id='bzPuttSpacePrompt';dialog.setAttribute('aria-labelledby','bzPuttSpaceTitle');
  dialog.innerHTML='<header class="bz-guide-head"><button type="button" class="bz-guide-back" data-space-cancel>Back</button><strong>Putt Club</strong><div class="bz-guide-tools"><button type="button" class="bz-guide-back" data-space-skip hidden>Skip</button><span id="bzSpaceProgress"></span></div></header><main class="bz-guide-main"><h1 id="bzPuttSpaceTitle"></h1><p id="bzSpaceCopy"></p><div class="bz-space-visual" hidden><div class="bz-guide-ball" aria-hidden="true"></div><span aria-hidden="true"></span></div><p class="bz-space-feedback" role="status" hidden></p><div class="bz-space-cards"></div></main><footer class="bz-guide-footer"><div class="bz-guide-legend"><span><i class="red"></i> Left</span><span><i class="blue"></i> Right</span><span><i class="green"></i> Choose</span></div><p class="bz-space-help">Tap green to choose.</p></footer>';
  doc.body.append(dialog);doc.body.dataset.bzSpacePrompt='true';
  const q=s=>dialog.querySelector(s),cards=q('.bz-space-cards'),visual=q('.bz-space-visual'),cancel=q('[data-space-cancel]');
  let callback=null,focus=0,origin=null,step='mode',style='roll',physical=true,replace=false,index=0,items=[],actions=[],lab=null,twisted=0,learnt=false,lastSample=null,profile=null;
  const readGate=win.BallZInstructionGate?.create();
  const seen=new Set();let storage;try{storage=win.localStorage;}catch{}
  const memoryKey=()=>profile&&profile.startsWith('ball:')?'ballz-putt-lessons-v2:'+profile+':'+style:null;
  function visited(){const k=memoryKey();if(!k)return false;if(seen.has(k))return true;try{return storage?.getItem(k)==='yes';}catch{return false;}}
  function mark(){const k=memoryKey();if(!k)return;seen.add(k);try{storage?.setItem(k,'yes');}catch{}}
  function choose(i,move=true){if(!items.length)return;focus=(i+items.length)%items.length;items.forEach((b,j)=>{b.classList.toggle('bz-guide-focus',j===focus);b.setAttribute('aria-current',j===focus?'true':'false');b.tabIndex=j===focus?0:-1});if(move)items[focus].focus({preventScroll:true});}
  function add(label,detail,fn,selected=false){const b=doc.createElement('button');b.type='button';b.className='bz-guide-choice';const strong=doc.createElement('strong');strong.textContent=label;b.append(strong);if(detail){const small=doc.createElement('small');small.textContent=detail;b.append(small);}b.onclick=()=>{if(dialog.open)fn()};cards.append(b);items.push(b);actions.push(fn);if(selected)focus=items.length-1;}
  function close(){win.BallZLiveCoach?.hide(visual);callback=null;lab=null;if(dialog.open)dialog.close();if(origin?.isConnected)origin.focus({preventScroll:true});origin=null;}
  function finish(){const start=callback;if(!start||!dialog.open)return;try{storage?.setItem('ballz-putt-style-v2',style);}catch{}close();start(style==='seated'?{style:'twist',space:'seated'}:{style});}
  function skipLessons(){if(step!=='lesson')return;mark();step='ready';render();}
  function next(){const all=lessons(style);if(index===all.length-1){mark();finish();}else{index++;render();}}
  function previous(){if(step==='mode'||step==='replace')close();else if(step==='lesson'&&index>0){index--;render();}else{step='mode';render();}}
  function enterLessons(){
   if(visited()){step='ready';render();}
   else{step='lesson';index=0;render();}
  }
  function render(){
   readGate?.reset(step==='lesson'?2200:500);cards.replaceChildren();items=[];actions=[];focus=0;win.BallZLiveCoach?.hide(visual);visual.hidden=true;lab=null;twisted=0;learnt=false;lastSample=null;const feedback=q('.bz-space-feedback');feedback.hidden=true;feedback.textContent='';delete feedback.dataset.detected;dialog.dataset.step=step;dialog.dataset.instruction=step+':'+index;
   const title=q('#bzPuttSpaceTitle'),copy=q('#bzSpaceCopy'),progress=q('#bzSpaceProgress'),help=q('.bz-space-help');
   if(step==='replace'){
    title.textContent='Replace saved round?';copy.textContent='Starting a new round replaces your saved progress.';progress.textContent='';help.textContent='';
    add('Keep saved round','',close,true);add('Start new round','',()=>{replace=false;if(physical){step='mode';render();}else{const start=callback;close();start?.(null);}});
   }else if(step==='mode'){
    title.textContent='How will you play?';copy.textContent='';progress.textContent='';help.textContent='';
    for(const [v,name,detail] of spacesCopy)add(name,detail,()=>{style=v;enterLessons();},v===style);
   }else if(step==='ready'){
    title.textContent=style==='seated'?'Twist to putt':style==='toss'?'Toss gently':'Roll gently';
    copy.textContent=style==='seated'?'Blue up. Tap green to lock.':style==='toss'?'Toss gently upward.':'Clear floor. Soft stop.';progress.textContent='';help.textContent='';
    add('Play','',finish,true);add('Review moves','',()=>{step='lesson';index=0;render();});
   }else{
    const all=lessons(style),[head,body,symbol]=all[index];title.textContent=head;copy.textContent=body;progress.textContent=(index+1)+' / '+all.length;
    visual.hidden=false;visual.dataset.gesture=symbol;
    if(['floor','tilt','roll','twist','blue','pickup','toss'].includes(symbol)){
     feedback.hidden=false;feedback.textContent='Try it!';
     if(['floor','tilt','roll'].includes(symbol)&&win.BallZRollLab){
      lab=new win.BallZRollLab.RollLabInput(12.5);
      lab.arm('tilt',0);
     }else if(symbol==='toss'&&win.BallZPuttMotion){lab=new win.BallZPuttMotion.TossInput();feedback.textContent='Hold Ball2 still.';}
    }visual.querySelector('span').textContent={blue:'●',green:'●',twist:'↻',floor:'↓',tilt:'↔',roll:'→',pickup:'↑',toss:'↑',precision:'◎'}[symbol];
    const gesture={blue:'blue',green:'tap-green-up',twist:'twist-only',floor:'floor',tilt:'tilt',roll:'roll',pickup:'pickup',toss:'toss-plain'}[symbol];
    if(physical&&gesture)win.BallZLiveCoach?.show(visual,gesture,{session:style+':'+index,valid:()=>dialog.open&&step==='lesson'});
    help.textContent='';
    add(index===all.length-1?'Let’s play':'Next',physical?'Tap green':'',next,true);
   }
   cancel.textContent=physical?(step==='lesson'?'Back · Shake':'Back · Toss'):'Back';
   const skip=q('[data-space-skip]');skip.hidden=step!=='lesson';skip.textContent=physical?'Toss · Skip':'Skip tutorial';
   if(physical&&step==='lesson')q('.bz-guide-legend').innerHTML='';
   else{q('.bz-guide-legend').innerHTML=physical?'<span><i class="red"></i>Tap red · Left</span><span><i class="blue"></i>Tap blue · Right</span><span><i class="green"></i>Tap green · Choose</span><span>Shake or toss · Back</span>':'<span>Click · Choose</span><span>Esc · Back</span>';help.textContent='';win.BallZMenuKey?.decorate(q('.bz-guide-legend'));}
   cards.dataset.count=String(items.length);choose(focus);
  }
  function open(start,options={}){if(dialog.open||typeof start!=='function')return false;callback=start;origin=doc.activeElement;physical=options.physical!==false;replace=!!options.replace;style=spaces.get?.()==='seated'?'seated':'roll';try{const remembered=storage?.getItem('ballz-putt-style-v2');if(spacesCopy.some(([v])=>v===remembered))style=remembered;}catch{}step=replace?'replace':'mode';index=0;dialog.showModal();render();return true;}
  doc.addEventListener?.('visibilitychange',()=>{if(doc.hidden&&dialog.open&&step==='lesson'&&!learnt)render();});
  q('[data-space-skip]').onclick=skipLessons;cancel.onclick=previous;dialog.addEventListener('cancel',e=>{e.preventDefault();previous()});
  function cueNext(){const b=items[0];if(!b)return;const small=b.querySelector('small');if(small)small.textContent='Tap green to continue';}
  const directMenu=win.BallZDirectMenu;
  directMenu?.register('putt-space',()=>dialog.open&&physical&&step==='replace'?{key:'replace',kind:'confirm',items:directMenu.build(items).map((x,i)=>({...x,color:i===0?'blue':'red'}))}:null);
  function action(a){if(!dialog.open||doc.hidden)return false;
   if(a==='back'&&step==='lesson'&&physical){directMenu?.cancel?.('putt-space');skipLessons();return true;}
   if(readGate&&!readGate.ready())return true;if((a==='back'||a==='menu')&&directMenu?.cancel?.('putt-space'))return true;if(directMenu?.dispatch('putt-space',a))return true;
   if(step==='lesson'&&physical){
    if(lab&&['motion','spent'].includes(lab.state)&&!learnt)return true;
    if(a==='menu'||a==='left'){previous();return true;}
    if(a!=='select')return true;
    actions[focus]?.();return true;
   }
   if(a==='left'||a==='right'){directMenu?.cancelSelection?.('putt-space');choose(focus+(a==='right'?1:-1));}else if(a==='select'){const b=items[focus],run=actions[focus];if(b&&run)directMenu?.select?.(b,run,'putt-space')??run();}else if((a==='back'||a==='menu')&&step!=='lesson')previous();return true;}
  function sample(a,g,orientation,dt){
   if(!dialog.open||step!=='lesson'||learnt||readGate&&!readGate.ready()||!Number.isFinite(dt)||dt<=0)return;
   const symbol=lessons(style)[index][2],feedback=q('.bz-space-feedback');if(feedback.hidden)return;
   const rate=Math.hypot(...g),grav=Math.hypot(...a)/9.81,p=win.BallZRollLab?.pose(orientation);
   if(lab){lab.push(a,g,orientation,dt);if(symbol==='toss'){const hint=lab.state==='spent'?(lab.recovered?'Toss registered!':'Toss detected.'):lab.state==='ready'?(lab.retry?'Try tossing again.':'Ready — toss gently.'):lab.state==='motion'?'Tossing…':lab.retry?'Toss not counted. Hold still.':'Hold Ball2 still.';if(feedback.textContent!==hint)feedback.textContent=hint;learnt=lab.recovered;}else if(lab.state==='rejected'){lab.arm('tilt',0);return;}
    if(symbol==='floor'&&lab.state==='ready'){learnt=true;feedback.textContent='Ball2 is ready!';}
    else if(symbol==='tilt'&&lab.state==='ready'&&Math.abs(lab.angle)>.13){learnt=true;feedback.textContent='Aim moved. Nice!';}
    else if(symbol==='roll'&&lab.state==='spent'){learnt=true;feedback.textContent='Roll registered! '+Math.round(lab.result.power)+'% power.';}
   }else if(symbol==='twist'){
    if(Math.abs(g[1])>.4&&Math.abs(g[1])/Math.max(.001,rate)>.6)twisted+=Math.abs(g[1])*dt;
    if(twisted>.30){learnt=true;feedback.textContent='Twist registered!';}
   }else if(symbol==='blue'&&p&&p.red[1]<-.82&&rate<.8&&grav>.8&&grav<1.2){learnt=true;feedback.textContent='Blue is up. Great!';}
   else if(symbol==='pickup'&&p&&p.tilt>.7&&rate>.2){learnt=true;feedback.textContent='Pickup detected!';}
   if(learnt){
    feedback.dataset.detected='true';win.BallZConsoleTone?.('confirm');
    // Motion is feedback, not navigation. Keep this step visible until
    // a fresh green tap explicitly continues after the success cue.
    readGate?.confirm();cueNext();
   }
  }
  function observe(route,ready,identity=null){if(!dialog.open)profile=identity;if(dialog.open&&(route!=='golf'||physical&&!ready))close();}
  return {get open(){return dialog.open;},get canSkip(){return dialog.open&&physical&&step==='lesson';},show:open,action,observe,sample,inputReady:()=>readGate?.ready()??true};
 }
 return {mount,lessons,spacesCopy};
});
