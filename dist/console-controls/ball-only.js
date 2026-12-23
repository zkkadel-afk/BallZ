/* Ball-only navigation for otherwise unowned player screens. Never consume an
   active golf/price round's gestures or duplicate the live Remote's input. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else{let instance=null;root.BallZBallOnly={...api,mount(opts){instance=api.mount(opts);return instance;},priceOwns(){return !!instance?.priceOwns();}};}
})(globalThis,function(){
 'use strict';
 function surface(s={}){
  if(s.remote)return '';
  if(s.page==='twin'&&!s.twinPending)return 'twin-live';
  if(s.page==='price'){
   if(s.priceLoading)return 'price-loading';
   if(!s.priceState)return '';
   if(s.bonusScreen==='result')return 'price-bonus-result';
   if(s.bonusPause)return 'price-bonus-resume';
   if(s.bonusScreen)return s.pricePhysical?'':'price-bonus-demo'; // live physical bonus has its own input
   if(s.priceState==='finished')return 'price-results';
   if(s.pricePaused)return 'price-resume';
   if(!s.pricePhysical)return 'price-demo'; // a ball connected during a guest round
  }
  if(['lab','studio','tests','remote'].includes(s.page))return s.recording?'tools-recording':'tools';
  return '';
 }
 function visible(el){
  return !!el&&!el.disabled&&!el.closest('[hidden],[inert]')&&(!el.closest('details:not([open])')||el.tagName==='SUMMARY')&&el.getAttribute('aria-disabled')!=='true'&&(!el.getClientRects||el.getClientRects().length>0);
 }
 function stepIndex(at,delta,length){return length?Math.max(0,Math.min(length-1,at+delta)):0;}
 const PRICE_IDS={
  'price-results':['priceBonusEnter','priceReplay','priceFinishLobby','priceExport'],
  'price-bonus-result':['priceBonusDone'],
  'price-bonus-demo':['priceBonusStart','priceBonusBack','priceBonusPause','priceBonusRed','priceBonusBlue','priceBonusResume'],
  'price-resume':['priceResume'],
  'price-bonus-resume':['priceBonusResume'],
  'price-loading':[],
  'price-demo':['pricePassGo','priceRetryPass','priceMinus','priceFine','pricePlus','priceLock','pricePredictLower','pricePredictHigher','priceRetryPrediction','priceChooseRed','priceChooseBlue','priceNext','priceExit','priceContinue','priceMenuArcade','priceRetryMenu','priceRestart','priceEnd','priceConfirm','priceCancel']
 };
 function mount({document:doc,window:win,state,cue,goHome}){
  const get=id=>doc.getElementById(id),route=()=>surface(state());
  let previous='',focus=null,editorTarget=null,editorValue='',caps=true,editorKeys=[],editorFocus=0,twinFocus=0,twinKeys=[],active=false;
  const make=(tag,cls,text)=>{const e=doc.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
  const button=(label,fn)=>{const b=make('button','bz-only-choice',label);b.type='button';b.addEventListener('click',fn);return b;};
  const hud=make('div','bz-only-hud');hud.hidden=true;
  const hint=make('span','bz-only-hint'),exit=button('Home',()=>goHome()),twinMenu=button('Menu',()=>openTwin());twinMenu.hidden=true;hud.append(hint,exit,twinMenu);doc.body.append(hud);
  const twin=make('dialog','bz-only-dialog');twin.setAttribute('aria-label','Ball Twin menu');
  const twinTitle=make('h2','','Ball Twin'),twinList=make('div','bz-only-list'),twinLegend=make('p','bz-only-help','Tap red or blue to move · Tap green to choose · Shake or toss to close');twin.append(twinTitle,twinList,twinLegend);doc.body.append(twin);
  win.BallZMenuKey?.navigation(twinLegend,{close:true});
  const editor=make('dialog','bz-only-dialog bz-ball-keyboard');editor.setAttribute('aria-label','Ball keyboard');
  const editorTitle=make('h2','','Type with your ball'),value=make('output','bz-only-value'),keys=make('div','bz-only-keys'),editorLegend=make('p','bz-only-help','Tap red or blue to move · Tap green to choose · Shake or toss to close');editor.append(editorTitle,value,keys,editorLegend);doc.body.append(editor);
  win.BallZMenuKey?.navigation(editorLegend,{close:true});
  function clear(){focus?.classList.remove('bz-only-focus');focus=null;}
  function choose(el){if(!visible(el))return false;clear();focus=el;el.classList.add('bz-only-focus');el.focus?.({preventScroll:true});el.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});return true;}
  function focusDialog(list,index){list.forEach((b,i)=>{b.classList.toggle('bz-only-focus',i===index);b.tabIndex=i===index?0:-1;});list[index]?.focus({preventScroll:true});list[index]?.scrollIntoView?.({block:'nearest',inline:'nearest',behavior:'instant'});}
  function closeTwin(){if(twin.open)twin.close();twinKeys=[];}
  function closeEditor(){if(editor.open)editor.close();const target=editorTarget;editorTarget=null;if(target?.isConnected)target.focus({preventScroll:true});}
  twin.addEventListener('cancel',e=>{e.preventDefault();closeTwin();});
  editor.addEventListener('cancel',e=>{e.preventDefault();closeEditor();});
  function openTwin(){
   if(twin.open)return;twinList.replaceChildren();twinKeys=[];
   const add=(label,action)=>{const b=button(label,action);twinList.append(b);twinKeys.push(b);};
   add('Keep playing',closeTwin);
   for(const id of ['twinView','twinReplay','twinReset','twinTestLabel','twinCaptureStart','twinCaptureEnd']){
    const el=get(id);if(!visible(el))continue;
    const label=id==='twinTestLabel'?'Capture: '+(el.selectedOptions?.[0]?.textContent||'Choose test'):el.textContent.trim()||id;
    add(label,()=>{closeTwin();activate(el);});
   }
   add('Home',()=>{closeTwin();goHome();});
   twinFocus=0;twin.showModal();focusDialog(twinKeys,twinFocus);
  }
  function paintValue(){value.textContent=editorValue||'—';}
  function openEditor(el){
   if(!visible(el)||editor.open)return false;
   editorTarget=el;editorValue=String(el.value||'');caps=true;keys.replaceChildren();editorKeys=[];
   editorTitle.textContent=el.id==='bzNickname'?'Name your ball':el.type==='number'?'Enter a number':'Enter text';
   const numeric=el.type==='number';
   const add=(label,action,cls='')=>{const b=button(label,action);if(cls)b.classList.add(cls);keys.append(b);editorKeys.push(b);return b;};
   const append=ch=>{const limit=el.maxLength>0?el.maxLength:64;if(editorValue.length<limit){editorValue+=ch;paintValue();}};
   add('Done',()=>{
    if(numeric&&(editorValue===''||!Number.isFinite(Number(editorValue)))){value.textContent='Enter a number';return;}
    const target=editorTarget;if(!target?.isConnected){closeEditor();return;}
    target.value=editorValue;target.dispatchEvent(new win.Event('input',{bubbles:true}));target.dispatchEvent(new win.Event('change',{bubbles:true}));closeEditor();
    if(target.id==='bzNickname')target.form?.requestSubmit?.();
   },'bz-only-done');
   add('Cancel',closeEditor,'bz-only-wide');add('Delete',()=>{editorValue=editorValue.slice(0,-1);paintValue();},'bz-only-wide');
   if(!numeric){
    add('Space',()=>append(' '),'bz-only-wide');
    let letters=[];const shift=add('ABC',()=>{caps=!caps;shift.textContent=caps?'ABC':'abc';letters.forEach(b=>b.textContent=caps?b.textContent.toUpperCase():b.textContent.toLowerCase());},'bz-only-wide');
    if(el.id==='bzNickname')for(const name of ['Rocket','Ace','Bubbles'])add(name,()=>{editorValue=name;paintValue();},'bz-only-wide');
    for(const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')letters.push(add(ch,()=>append(caps?ch:ch.toLowerCase())));
   }
   for(const ch of '0123456789')add(ch,()=>append(ch));
   for(const ch of numeric?'.-':'-_.')add(ch,()=>append(ch));
   editorFocus=0;paintValue();editor.showModal();focusDialog(editorKeys,editorFocus);return true;
  }
  function activate(el){
   if(!visible(el))return false;
   if(el.tagName==='SELECT'){
    const opts=[...el.options].filter(o=>!o.disabled&&!o.hidden),i=opts.findIndex(o=>o.value===el.value);if(!opts.length)return false;
    el.value=opts[(i+1)%opts.length].value;el.dispatchEvent(new win.Event('change',{bubbles:true}));return true;
   }
   if(el.type==='range'){
    const min=Number(el.min||0),max=Number(el.max||100),step=Math.max(Number(el.step)||1,(max-min)/10),n=Number(el.value)+step;
    el.value=String(n>max+.00001?min:Math.min(max,n));el.dispatchEvent(new win.Event('input',{bubbles:true}));el.dispatchEvent(new win.Event('change',{bubbles:true}));return true;
   }
   if(el.tagName==='INPUT'&&!['checkbox','radio','button','submit'].includes(el.type))return openEditor(el);
   el.click();return true;
  }
  function items(r){
   if(!r||r==='twin-live'||r==='tools-recording')return [];
   if(r==='tools'){
    const root=get(state().page);
    const controls=[...root?.querySelectorAll('button,summary,select,input:not([type=file]):not([type=hidden])')||[]];
    return [...controls.filter(visible),exit];
   }
   const ids=PRICE_IDS[r]||[];
   // During the native Price menu, only the presented pause choices count.
   const menu=get('priceMenu');const pool=r==='price-demo'&&menu&&!menu.hidden?ids.filter(id=>menu.contains(get(id))):ids;
   return [...pool.map(get).filter(visible),exit];
  }
  function render(on){
   const r=route();active=!!on;
   if(!state().ready&&editor.open)closeEditor();
   if(r!==previous){clear();closeTwin();previous=r;}
   const show=!!r&&state().ready;
   hud.hidden=!show;twinMenu.hidden=r!=='twin-live';
   if(!show){clear();return;}
   if(r==='tools-recording'){clear();if(hint.textContent!=='Recording · Controls return when finished')hint.textContent='Recording · Controls return when finished';exit.hidden=true;return;}
   if(r==='twin-live'){clear();if(hint.textContent!=='Shake or tap green for menu')hint.textContent='Shake or tap green for menu';exit.hidden=true;return;}
   exit.hidden=false;
   const directSurface=r==='price-results'||r==='price-bonus-result'||(r==='price-demo'&&!get('priceMenu')?.hidden);
   const copy=directSurface?'Use the color on each action':r.includes('resume')?'Hold still · Tap blue to resume':r==='price-loading'?'Loading… · Toss to cancel':'Red / blue: browse · Green: choose · Toss to go back';if(copy.startsWith('Red / blue:')&&win.BallZMenuKey){if(!hint.querySelector('.bz-menu-cell'))win.BallZMenuKey.navigation(hint);}
   else if(hint.textContent!==copy){hint.textContent=copy;hint.classList.remove('bz-menu-key');}
   if(!active){clear();return;}
   const list=items(r);
   if(!list.includes(focus))choose(list[0]);
  }
  const direct=win.BallZDirectMenu;
  direct?.register('ball-only',()=>{
   if(!active||!state().ready||editor.open)return null;
   const r=route(),menu=get('priceMenu');
   const paused=r==='price-demo'&&menu&&!menu.hidden;
   if(r==='price-bonus-demo'&&visible(get('priceBonusStart'))&&visible(get('priceBonusBack')))return {key:'bonus-ready',kind:'short',items:direct.build([get('priceBonusStart'),get('priceBonusBack')]).map(x=>({...x,color:x.id==='priceBonusStart'?'green':'red'}))};
   if(!paused&&!['price-resume','price-bonus-resume','price-results','price-bonus-result'].includes(r))return null;
   const list=items(r).filter(b=>b!==exit&&visible(b));
   const kind=['price-results','price-bonus-result'].includes(r)?'results':paused&&!get('priceMenuConfirm')?.hidden?'confirm':'pause';
   return {key:r+':'+kind,kind,host:r==='price-results'?get('priceFinish')?.querySelector?.('.price-final-actions'):undefined,items:list.map(b=>({...direct.item(b,undefined,()=>activate(b)),nativeConfirm:['priceRestart','priceEnd'].includes(b.id)}))};
  });
  function handle(action){
   if(action==='menu'&&!editor.open&&route()!=='twin-live')return true;
   if((action==='back'||action==='menu')&&direct?.cancel?.('ball-only'))return true;
   if(!editor.open&&direct?.dispatch('ball-only',action))return true;
   if(action==='left'||action==='right')direct?.cancelSelection?.('ball-only');
   if(editor.open){
    if(action==='back'||action==='menu'){closeEditor();return true;}
    if(action==='left'||action==='right'){editorFocus=(editorFocus+(action==='right'?1:-1)+editorKeys.length)%editorKeys.length;focusDialog(editorKeys,editorFocus);}
    else if(action==='select'){const b=editorKeys[editorFocus];if(b){if(b.classList.contains?.('bz-only-done'))direct?.select?.(b,undefined,'ball-only')??b.click();else b.click();}}
    return true;
   }
   const r=route();if(!r)return false;
   if(r==='tools-recording')return true;
   if(r==='twin-live'){
    if(!twin.open){if(action==='select'||action==='menu'){cue('select');openTwin();}return true;}
    if(action==='back'||action==='menu'){cue('back');closeTwin();return true;}
    if(action==='left'||action==='right'){const n=stepIndex(twinFocus,action==='right'?1:-1,twinKeys.length);cue(n===twinFocus?'edge':action);twinFocus=n;focusDialog(twinKeys,n);}
    else if(action==='select'){const b=twinKeys[twinFocus];if(b)direct?.select?.(b,undefined,'ball-only')??b.click();}return true;
   }
   if(action==='back'||action==='menu'){cue('back');if(r==='price-demo'&&!get('priceMenu')?.hidden){activate(get(get('priceMenuConfirm')?.hidden?'priceContinue':'priceCancel'));}else goHome();return true;}
   const list=items(r);if(!list.length)return true;
   const at=Math.max(0,list.indexOf(focus));
   if(action==='left'||action==='right'){const n=stepIndex(at,action==='right'?1:-1,list.length);cue(n===at?'edge':action);choose(list[n]);}
   else if(action==='select'){const b=list[at];const gameplay=['priceMinus','pricePlus','priceFine','priceLock','pricePredictLower','pricePredictHigher','priceChooseRed','priceChooseBlue','priceBonusRed','priceBonusBlue'].includes(b.id);if(!gameplay&&direct?.select?.(b,()=>activate(b),'ball-only')===false)return true;if(gameplay||!direct?.select)activate(b);const next=items(route());if(!next.includes(focus))choose(next[Math.min(at,next.length-1)]);}
   return true;
  }
  return {route,render,handle,activate,context:()=>editor.open?'ball-keyboard':twin.open?'twin-menu':route(),get editorOpen(){return editor.open;},priceOwns:()=>state().ready&&['price-results','price-bonus-result','price-bonus-resume'].includes(route())};
 }
 return {surface,visible,stepIndex,mount,PRICE_IDS};
});
