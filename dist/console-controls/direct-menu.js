/* Direct colors are reserved for short pause, confirmation and results menus.
 * Decorate the real action buttons; never create a detached command strip.
 * The original menu providers and guarded callbacks remain authoritative. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZDirectMenu=api;
})(globalThis,function(root){
 'use strict';
 const colors=['red','blue','green'],alias={left:'blue',right:'red',select:'green',groove:'green',red:'red',blue:'blue',green:'green'};
 const providers=new Map();let context='',contextAt=0,page=0,painted='',busy=false,pager=null,decorated=[],pending=null,pendingAt=0,selection=null;
 const now=()=>root.performance?.now?.()??Date.now(),CONFIRM_MIN=450,CONFIRM_MAX=8000;
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 function visible(el){return !!el&&!el.disabled&&!el.hidden&&el.dataset?.bzDirectPager!=='true'&&el.getAttribute?.('aria-disabled')!=='true'&&!el.closest?.('[hidden],[inert]')&&(!el.closest?.('details:not([open])')||el.matches?.('summary'))&&(!el.getClientRects||el.getClientRects().length>0);}
 function label(el){return clean(el.dataset?.directLabel||el.querySelector?.('strong')?.textContent||el.getAttribute?.('aria-label')||el.textContent).slice(0,72);}
 function item(el,override,run){return {id:el.id||el.dataset?.game||label(el),label:override||label(el),run:run||(()=>el.click()),el};}
 function custom(id,label,run,color){return {id,label,run,color};}
 function byIds(ids){return ids.map(id=>root.document?.getElementById(id)).filter(visible);}
 function build(elements){return elements.filter(visible).map(el=>item(el)).filter(x=>x.label);}
 // Presentation only: symbols describe the existing action, never its color.
 function actionIcon(name){
  const n=clean(name).toLowerCase();
  if(/^(replay|play again|race again|retry|restart|start over)/.test(n))return '↻';
  if(/^(resume|continue|keep |play|ready|next|got it|practice)/.test(n))return '▶';
  if(/^(home|arcade|back to (?:home|arcade|games))/.test(n))return '⌂';
  if(/^(choose|change|challenges|game setup|more|options)/.test(n))return '▦';
  if(/^(go back|back|cancel)/.test(n))return '←';
  if(/^(connect|reconnect)/.test(n))return '⟲';
  if(/^(end|quit|stop)/.test(n))return '■';
  if(/^confirm/.test(n))return '✓';
  return '';
 }
 const replay=x=>/^(play again|race again|retry|replay)/i.test(x.label)||/replay$/i.test(x.id);
 const dangerous=x=>x.color==='red'||/^(restart|end (?:game|round|race|match)|confirm|yes\b|start over)/i.test(x.label)||/confirm$/i.test(x.id);
 // Protect consequential actions, not the color or the act of choosing.
 // Existing confirmation dialogs are the second step, never a third.
 function needsConfirmation(x,kind='short'){
  if(kind==='confirm'||x.nativeConfirm||x.el?.dataset?.bzConfirm==='once')return false;
  if(x.confirmTwice===true||x.el?.dataset?.bzConfirm==='twice')return true;
  const name=clean(x.label);
  if(/^(restart|reset|clear (?:all|records?|history|saved|calibration)|delete|forget|disconnect|start over|end (?:game|round|race|match|session)|quit|replace)\b/i.test(name))return true;
  if(kind==='pause'&&/^(home|arcade|back to home|back to arcade|game setup|choose (?:another )?(?:track|alley|court)|new (?:game|round|race|match))\b/i.test(name))return true;
  if(kind==='results'||x.el?.id==='bzPlay')return false;
  return /^(start (?:game|round|race|match|new round)|play|let[’']s play|quick play|new race)$/i.test(name);
 }
 function cancelSelection(owner){if(!selection||owner&&selection.owner!==owner)return false;delete selection.el.dataset.bzMenuConfirm;selection=null;return true;}
 function select(el,run=()=>el.click(),owner='menu',color='green'){
  if(!visible(el))return false;
  const choice=item(el),t=now();
  if(!needsConfirmation(choice)){cancelSelection();run();return true;}
  if(!selection||selection.el!==el||selection.owner!==owner||selection.color!==color||t-selection.at>CONFIRM_MAX){
   cancelSelection();selection={el,owner,color,at:t};el.dataset.bzMenuConfirm=color;root.BallZConsoleTone?.('move');return false;
  }
  if(t-selection.at<CONFIRM_MIN)return false;
  cancelSelection();run();return true;
 }
 function reset(){cancelSelection();pending=null;painted='';refresh();}
 const continuing=x=>x.color==='blue'||/^(resume|continue|keep (?:my|saved|playing|racing|game)|cancel|back)/i.test(x.label)||/(?:resume|continue|cancel)$/i.test(x.id);
 function layout(items,index=0,moreLabel='More options',kind='pause'){
  const all=items.filter(x=>x&&x.label&&typeof x.run==='function'),chunks=[];
  if(kind==='short'){
   // Explicit, compact choice screens use the actual mapped action buttons.
   const slots={red:null,blue:null,green:null};
   for(const x of all)if(colors.includes(x.color)&&!slots[x.color])slots[x.color]=x;
   for(const x of all)if(!Object.values(slots).includes(x)){const color=['green','red','blue'].find(c=>!slots[c]);if(color)slots[color]=x;}
   chunks.push(slots);
  }else if(kind==='results'){
   // Results use Putt Club's pattern: blue replay, red setup/back, green next.
   // Overflow is paged on actual buttons, never a separate key.
   const rest=[...all];
   const take=predicate=>{const i=rest.findIndex(predicate);return i<0?null:rest.splice(i,1)[0]};
   const setup=x=>/^(game setup|choose (?:track|alley|another court)|change questions)/i.test(x.label)||/finishlobby$/i.test(x.id);
   const next=x=>/^(next|play bonus|continue|play back 9|practice next|tap green)/i.test(x.label);
   const back=x=>/^(home|arcade|back)/i.test(x.label);
   const paged=rest.length>3;
   while(rest.length){
    const slots={red:take(setup)||take(back),blue:take(replay),green:null};
    if(!paged)slots.green=take(next);
    if(!slots.blue)slots.blue=take(x=>paged||!next(x))||take(()=>true);
    if(!slots.red)slots.red=take(()=>true);
    if(!paged&&!slots.green)slots.green=take(()=>true);
    chunks.push(slots);
   }
  }else if(kind==='confirm'){
   // A destructive option is red on BOTH the pause and confirmation screens.
   // Cancel/keep is blue, including dynamic confirmation buttons.
   const yes=all.find(dangerous)||all.find(x=>!continuing(x)),no=all.find(x=>x!==yes&&continuing(x))||all.find(x=>x!==yes);
   chunks.push({red:yes||null,blue:no||null,green:all.find(x=>x!==yes&&x!==no)||null});
  }else{
   const rest=[...all];
   const make=(limit)=>{
    const slots={red:null,blue:null,green:null};
    const take=(predicate)=>{const i=rest.findIndex(predicate);return i<0?null:rest.splice(i,1)[0];};
    slots.red=take(dangerous);slots.blue=take(x=>!dangerous(x)&&continuing(x));
    for(const c of colors.slice(0,limit))if(!slots[c]){
     // A second restart/end never gets mapped blue or green.
     slots[c]=take(x=>!dangerous(x)&&(c!=='red'||!continuing(x)))||(c==='red'?take(dangerous):null);
    }
    return slots;
   };
   if(rest.length<=3&&rest.filter(dangerous).length<=1)chunks.push(make(3));
   else while(rest.length){const before=rest.length;chunks.push(make(2));if(rest.length===before)break;}
  }
  const at=((index%Math.max(chunks.length,1))+Math.max(chunks.length,1))%Math.max(chunks.length,1);
  const slots={red:null,blue:null,green:null,...chunks[at]};
  if(chunks.length>1)slots.green={id:'more',label:at===chunks.length-1?'Back':moreLabel,more:true};
  return {slots,index:at,count:chunks.length};
 }
 function register(owner,provider){providers.set(owner,provider);}
 function snapshot(owner){if(root.document?.hidden)return null;let p;try{p=providers.get(owner)?.();}catch{return null;}
  if(!p||!['pause','confirm','results','short'].includes(p.kind)||!p.items?.length)return null;return {owner,...p};}
 function prepare(s){
  const key=s.owner+':'+s.kind+':'+s.key+':'+s.items.map(x=>x.id+'='+x.label).join('|');
  if(key!==context){context=key;contextAt=now();page=0;pending=null;}
  const map=layout(s.items,page,s.moreLabel,s.kind);page=map.index;return map;
 }
 function dispatch(owner,action,source='ball'){
  // Keyboard keeps its existing direct-action shortcuts; physical navigation is blue-left/red-right.
  const color=source==='keyboard'&&action==='left'?'red':source==='keyboard'&&action==='right'?'blue':alias[action];if(!color)return false;
  const s=snapshot(owner);if(!s)return false;
  const map=prepare(s),choice=map.slots[color];
  if(busy)return true;if(!choice){pending=null;painted='';refresh();return true;}
  if(choice.more){pending=null;page=(map.index+1)%map.count;root.BallZConsoleTone?.('move');refresh();return true;}
  if(choice.el&&!visible(choice.el))return true;
  // Confirm menu commitments with a fresh, same-color tap. Existing
  // confirmation screens are already the second step, not a third.
  cancelSelection();
  if(needsConfirmation(choice,s.kind)){const t=now();if(pending!==choice.id||t-pendingAt>CONFIRM_MAX){pending=choice.id;pendingAt=t;painted='';root.BallZConsoleTone?.('move');refresh();return true;}if(t-pendingAt<CONFIRM_MIN)return true;}
  // The opening tap cannot also commit the native confirmation dialog.
  if(s.kind==='confirm'&&color==='red'&&now()-contextAt<CONFIRM_MIN)return true;
  pending=null;busy=true;try{choice.run();}finally{busy=false;painted='';const next=snapshot(owner);if(next)prepare(next);refresh();}return true;
 }
 function cancel(owner){
  if(cancelSelection(owner))return true;
  const s=snapshot(owner);if(!s)return false;prepare(s);
  if(!pending)return false;pending=null;painted='';refresh();return true;
 }
 function clearButtons(){
  for(const el of decorated){delete el.dataset.bzDirectColor;delete el.dataset.bzDirectOffpage;delete el.dataset.bzDirectConfirm;delete el.dataset.bzReplay;}
  decorated=[];if(pager){pager.remove();pager=null;}
 }
 function refresh(){
  if(selection&&(now()-selection.at>CONFIRM_MAX||selection.el.isConnected===false||!visible(selection.el)))cancelSelection();
  const doc=root.document;if(!doc?.body)return;
  let s=null;for(const owner of providers.keys()){s=snapshot(owner);if(s)break;}
  if(!s){context='';page=0;painted='';pending=null;clearButtons();delete doc.body.dataset.bzDirectMenu;delete doc.body.dataset.bzDirectKind;return;}
  const map=prepare(s);if(pending&&now()-pendingAt>CONFIRM_MAX)pending=null;const sig=context+':'+page+':'+(pending||''),els=s.items.map(x=>x.el).filter(Boolean);
  // The native renderer may recreate the same actions after a status change.
  if(sig===painted&&els.length===decorated.length&&els.every((el,i)=>el===decorated[i]))return;
  clearButtons();decorated=els;painted=sig;doc.body.dataset.bzDirectMenu=s.owner;doc.body.dataset.bzDirectKind=s.kind;
  for(const x of s.items){
   if(!x.el)continue;
   const color=colors.find(c=>map.slots[c]===x);
   if(color){x.el.dataset.bzActionIcon=actionIcon(x.label);x.el.dataset.bzDirectColor=color;if(s.kind==='results'&&color==='blue'&&replay(x))x.el.dataset.bzReplay='true';if(pending===x.id)x.el.dataset.bzDirectConfirm='true';}
   else x.el.dataset.bzDirectOffpage='true';
  }
  if(map.slots.green?.more){
   const host=s.host||els.at(-1)?.parentElement;
   if(host){
    pager=doc.createElement('button');pager.type='button';pager.className='bz-direct-more';pager.dataset.bzDirectPager='true';pager.dataset.bzDirectColor='green';pager.dataset.bzActionIcon=actionIcon(map.slots.green.label);pager.textContent=map.slots.green.label;
    pager.setAttribute('aria-label','Tap green: '+map.slots.green.label);
    pager.addEventListener('click',()=>dispatch(s.owner,'green'));host.append(pager);
   }
  }
 }
 if(root.document&&typeof root.setInterval==='function'){root.setInterval(()=>{if(!root.document.hidden)refresh()},100);root.document.addEventListener?.('click',e=>{if(e.isTrusted)reset()},true);root.document.addEventListener?.('visibilitychange',()=>{cancelSelection();pending=null;context='';painted='';refresh()});}
 return {register,dispatch,cancel,refresh,layout,item,custom,visible,byIds,build,select,cancelSelection,reset,needsConfirmation,actionIcon};
});


/* One pause menu for every BallZ game, built the way Putt Club's and
   Racing's are: a big "Paused" title, one short line, large action
   buttons, and the menu key underneath. With Ball2 connected each button
   is picked directly by its color (BallZDirectMenu paints TAP BLUE, TAP RED
   and TAP GREEN on the real buttons, and asks for a second tap before a
   restart or leaving). Without a ball the arrows move, Enter chooses and
   Esc goes back. The game keeps its own actions and callbacks; this file
   only draws, focuses and routes input. Loaded on demand with each game. */
(function(root){
 'use strict';
 if(root.BallZPauseMenu)return;
 const doc=root.document;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const tone=k=>{try{if(!root.BallZMasterSound?.muted)root.BallZConsoleTone?.(k);}catch{}};
 const CSS=`
.bz-pause{position:absolute;inset:0;z-index:90;display:grid;place-items:center;padding:clamp(12px,3vw,32px);background:radial-gradient(ellipse at 50% 30%,#1227398a,#071018d0);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);font-family:inherit;color:#f2f8f4;animation:bz-pause-in .18s ease-out}
.bz-pause[hidden]{display:none!important}
.bz-pause-dialog{width:min(890px,94vw);max-height:94dvh;overflow:auto;overscroll-behavior:contain;background:linear-gradient(155deg,#1a3140f3,#0b1825fc 75%);border:1px solid #94c8d05e;border-radius:24px;padding:clamp(20px,3vw,38px);box-shadow:0 30px 88px #03091491;display:flex;flex-direction:column;align-items:stretch;gap:12px;animation:bz-pause-pop .26s cubic-bezier(.2,1.25,.4,1)}
.bz-pause-title{margin:0;font-size:clamp(32px,4.4vw,59px);letter-spacing:-.05em;line-height:1.02;font-weight:960;text-align:center;text-wrap:balance;color:#fff}
.bz-pause-detail{margin:0;font-size:clamp(17px,1.65vw,24px);color:#c4d7dc;text-align:center;font-weight:660;line-height:1.35}
.bz-pause-detail:empty{display:none}
.bz-pause-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:10px}
.bz-pause-choice{position:relative;min-width:0;min-height:clamp(76px,11vh,120px);padding:16px 20px;border-radius:14px;border:2px solid #ffffff49!important;background:#203745!important;color:#f2f8f4!important;font:inherit;display:flex;flex-direction:column;gap:5px;align-items:flex-start;justify-content:center;text-align:left;cursor:pointer;box-shadow:0 10px 30px #01071070;transition:background .16s,border .16s,transform .16s}
.bz-pause-choice strong{font-size:clamp(20px,2.25vw,30px);line-height:1.02;letter-spacing:-.035em;font-weight:920;color:inherit;text-wrap:balance}
.bz-pause-choice small{font-size:clamp(14px,1.2vw,18px);font-weight:650;line-height:1.25;color:#d6e2e8}
.bz-pause-choice:hover{border-color:#fff!important}
.bz-pause-choice.bz-pause-focus{outline:3px solid #fff!important;outline-offset:3px;border-color:#bafb53!important;background:linear-gradient(120deg,#d1ff81,#bafb53)!important;color:#142413!important;box-shadow:0 0 32px #c5ff6438,0 12px 30px #0006;transform:translateY(-2px)}
.bz-pause-choice.bz-pause-focus small{color:#2c4728!important}
.bz-pause-choice:only-child,.bz-pause-actions>.bz-pause-choice:last-child:nth-child(odd){grid-column:1/-1}
.bz-pause-choice:only-child{margin:auto;width:min(450px,100%);align-items:center;text-align:center}
.bz-pause-key{display:flex;align-items:center;justify-content:center;gap:clamp(8px,1.3vw,20px);flex-wrap:wrap;margin:3px auto 0;color:#e8f1f3;background:#0a1722e6;border:1px solid #ffffff2c;font-size:clamp(13px,1.2vw,18px);font-weight:600;line-height:1.35;padding:10px 16px;border-radius:13px}
.bz-pause-key b{font-weight:870;color:#fff}
.bz-pause-key span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.bz-pause[data-ball=true] .bz-pause-key [data-for=keys],.bz-pause[data-ball=false] .bz-pause-key [data-for=ball]{display:none}
body[data-bz-direct-menu^="pause-"] .bz-pause-key{display:none!important}
@keyframes bz-pause-in{from{opacity:0}}
@keyframes bz-pause-pop{from{opacity:0;transform:translateY(14px) scale(.96)}}
@media (max-width:620px){.bz-pause-dialog{padding:16px;border-radius:17px;gap:9px}.bz-pause-actions{grid-template-columns:1fr}.bz-pause-choice{min-height:64px}}
@media (prefers-reduced-motion:reduce){.bz-pause,.bz-pause-dialog{animation:none}}
`;
 function style(){
  if(!doc||doc.getElementById('bzPauseMenuStyle'))return;
  const s=doc.createElement('style');s.id='bzPauseMenuStyle';s.textContent=CSS;doc.head.append(s);
 }
 // owner: a short id ("music", "math"...). host: the game's root element.
 // ready(): true while a Ball2 is connected and driving the game.
 function create({owner,host,ready=()=>false,onBack=null}={}){
  style();
  const id='pause-'+owner,el=doc.createElement('div');
  el.className='bz-pause';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby',id+'-title');el.dataset.owner=owner;
  el.innerHTML=`<div class="bz-pause-dialog"><h2 class="bz-pause-title" id="${id}-title">Paused</h2><p class="bz-pause-detail"></p><div class="bz-pause-actions"></div>`+
   `<div class="bz-pause-key" aria-label="Menu controls"><span data-for="ball">Blue <b>Left</b></span><span data-for="ball">Red <b>Right</b></span><span data-for="ball">Green <b>Choose</b></span>`+
   `<span data-for="keys">← → <b>Move</b></span><span data-for="keys">Enter <b>Choose</b></span><span data-for="keys">Esc <b>Back</b></span></div></div>`;
  host.append(el);
  try{root.BallZMenuKey?.decorate?.(el.querySelector('.bz-pause-key'));}catch{}
  const actionsEl=el.querySelector('.bz-pause-actions');
  let open=false,kind='pause',key='',buttons=[],focus=0,back=onBack;
  const Direct=root.BallZDirectMenu;
  const ballOn=()=>{try{return !!ready();}catch{return false;}};
  Direct?.register?.(id,()=>{
   if(!open||!ballOn()||el.hidden)return null;
   return {key,kind,items:Direct.build(buttons).map(x=>({...x,nativeConfirm:!!x.el?.dataset.nativeConfirm}))};
  });
  function paintFocus(){buttons.forEach((b,i)=>{b.classList.toggle('bz-pause-focus',i===focus);b.setAttribute('aria-selected',String(i===focus));});}
  function show({title='Paused',detail='',actions=[],kind:k='pause',onBack:ob}={}){
   kind=k==='confirm'?'confirm':'pause';key=kind+':'+actions.map(a=>a.id).join(',');if(ob!==undefined)back=ob;
   el.querySelector('.bz-pause-title').textContent=title;el.querySelector('.bz-pause-detail').textContent=detail||'';
   actionsEl.replaceChildren();
   buttons=actions.map(a=>{
    const b=doc.createElement('button');b.type='button';b.className='bz-pause-choice';b.dataset.id=a.id;b.id=id+'-'+a.id;
    // A step that opens its own "are you sure" screen needs no extra tap.
    if(a.confirm)b.dataset.nativeConfirm='true';
    b.innerHTML='<strong>'+esc(a.label)+'</strong>'+(a.sub?'<small>'+esc(a.sub)+'</small>':'');
    b.addEventListener('click',()=>{tone('confirm');a.run?.();});
    actionsEl.append(b);return b;
   });
   const first=Math.max(0,actions.findIndex(a=>a.primary));focus=first;
   el.dataset.ball=String(ballOn());el.dataset.kind=kind;
   const was=open;open=true;el.hidden=false;paintFocus();if(!was)tone('open');
   try{Direct?.reset?.();}catch{}
   setTimeout(()=>{if(open)buttons[focus]?.focus({preventScroll:true});},30);
  }
  function hide(){if(!open)return;open=false;el.hidden=true;buttons=[];actionsEl.replaceChildren();try{Direct?.refresh?.();}catch{}}
  function move(d){if(!buttons.length)return;const n=Math.max(0,Math.min(buttons.length-1,focus+d));tone(n===focus?'unavailable':d<0?'left':'right');focus=n;paintFocus();buttons[focus].focus({preventScroll:true});}
  // Menu actions from the game's own input: 'left', 'right', 'select',
  // 'back' or 'menu'. Ball2 taps go straight to the colored buttons.
  function action(a,source='ball'){
   if(!open)return false;
   el.dataset.ball=String(ballOn());
   if(a==='back'||a==='menu'){if(Direct?.cancel?.(id))return true;tone('back');back?.();return true;}
   if(source==='ball'&&ballOn()&&Direct?.dispatch?.(id,a,'ball'))return true;
   if(a==='left'||a==='up')move(-1);else if(a==='right'||a==='down')move(1);
   else if(a==='select')buttons[focus]?.click();
   return true;
  }
  // Keyboard while open. Returns true when the key was used.
  function keydown(e){
   if(!open)return false;const k=e.key;
   if(k==='Escape'){e.preventDefault();action('back','keyboard');return true;}
   if(k==='ArrowLeft'||k==='ArrowUp'){e.preventDefault();move(-1);return true;}
   if(k==='ArrowRight'||k==='ArrowDown'){e.preventDefault();move(1);return true;}
   if(k==='Enter'||k===' '){e.preventDefault();buttons[focus]?.click();return true;}
   if(k==='Tab')return false;
   e.preventDefault();return true;
  }
  return {show,hide,action,keydown,el,get open(){return open;},get id(){return id;},get buttons(){return buttons.slice();},get focus(){return focus;}};
 }
 root.BallZPauseMenu={create,version:1};
})(globalThis);
