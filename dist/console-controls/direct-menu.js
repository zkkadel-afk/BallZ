/* Direct colors are reserved for short pause, confirmation and results menus.
 * Decorate the real action buttons; never create a detached command strip.
 * The original menu providers and guarded callbacks remain authoritative. */
(function(root,factory){
 const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZDirectMenu=api;
})(globalThis,function(root){
 'use strict';
 const colors=['red','blue','green'],alias={left:'blue',right:'red',select:'green',groove:'green',red:'red',blue:'blue',green:'green'};
 const providers=new Map();let context='',contextAt=0,page=0,painted='',busy=false,pagers=[],tileHosts=[],decorated=[],pending=null,pendingAt=0,selection=null;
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
 const again=x=>/^(restart|start over|try again|play again|race again|retry|replay|new (?:game|round|race|match))\b/i.test(x.label)||/(?:^|-)restart$/i.test(x.id);
 const leaving=x=>/^(home|arcade|quit|end|exit|leave|stop|back to (?:home|arcade|games))\b/i.test(x.label);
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
   // Pause: the same three places in every game. Blue keeps playing (left
   // half), green starts over (the middle groove), red leaves (right half).
   // When more than one way out is left, red opens a "Where to?" page whose
   // choices are the second tap; blue there goes back. Every action stays
   // reachable, and a second restart/leave never lands on blue.
   const rest=[...all];
   const take=p=>{const i=rest.findIndex(p);return i<0?null:rest.splice(i,1)[0];};
   const blue=take(x=>continuing(x)&&!again(x)&&!leaving(x));
   let green=take(again);
   if(!green&&rest.length>=2)green=take(x=>!leaving(x));
   const main={red:null,blue,green};
   if(rest.length===1)main.red=rest.shift();
   else if(rest.length>1)main.red={id:'pause-leave',label:rest.some(x=>/view|inspect|help|book|option|setting/i.test(x.label))?'More':'Leave',more:true,to:1,icon:'⇥'};
   chunks.push(main);
   while(rest.length){
    const n=chunks.length,slots={red:take(leaving)||take(()=>true),green:take(x=>!leaving(x))||take(()=>true),blue:null};
    slots.blue=rest.length?{id:'pause-more-'+n,label:'More',more:true,to:n+1,icon:'▦'}:{id:'pause-back',label:'Back',more:true,to:0,icon:'←'};
    chunks.push(slots);
   }
  }
  const at=((index%Math.max(chunks.length,1))+Math.max(chunks.length,1))%Math.max(chunks.length,1);
  const slots={red:null,blue:null,green:null,...chunks[at]};
  if(chunks.length>1&&kind!=='pause')slots.green={id:'more',label:at===chunks.length-1?'Back':moreLabel,more:true};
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
  if(busy||root.BallZCountdown?.active)return true;if(!choice){pending=null;painted='';refresh();return true;}
  if(choice.more){pending=null;page=choice.to!=null?choice.to%map.count:(map.index+1)%map.count;painted='';root.BallZConsoleTone?.('move');refresh();return true;}
  if(choice.el&&!visible(choice.el))return true;
  // Confirm menu commitments with a fresh, same-color tap. Existing
  // confirmation screens are already the second step, not a third.
  cancelSelection();
  // A choice on the "Where to?" page is itself the second tap.
  const second=s.kind==='pause'&&map.index>0;
  if(!second&&needsConfirmation(choice,s.kind)){const t=now();if(pending!==choice.id||t-pendingAt>CONFIRM_MAX){pending=choice.id;pendingAt=t;painted='';root.BallZConsoleTone?.('move');refresh();return true;}if(t-pendingAt<CONFIRM_MIN)return true;}
  // The opening tap cannot also commit the native confirmation dialog.
  if(s.kind==='confirm'&&color==='red'&&now()-contextAt<CONFIRM_MIN)return true;
  pending=null;
  // Keep playing and Start over count 3, 2, 1 first, while the game stays
  // paused behind the countdown. Games with their own start lights opt out.
  const count=s.kind==='pause'&&!second&&s.countdown!==false&&!choice.nativeConfirm&&!!root.BallZCountdown&&((color==='blue'&&continuing(choice))||(color==='green'&&again(choice)));
  const go=()=>{busy=true;try{choice.run();}finally{busy=false;painted='';const next=snapshot(owner);if(next)prepare(next);refresh();}};
  if(count){root.BallZCountdown.run({valid:()=>!!snapshot(owner),done:go});return true;}
  go();return true;
 }
 function cancel(owner){
  if(cancelSelection(owner))return true;
  const s=snapshot(owner);if(!s)return false;prepare(s);
  if(!pending)return false;pending=null;painted='';refresh();return true;
 }
 function clearButtons(){
  for(const el of decorated){delete el.dataset.bzDirectColor;delete el.dataset.bzDirectOffpage;delete el.dataset.bzDirectConfirm;delete el.dataset.bzReplay;}
  decorated=[];for(const b of pagers)b.remove();pagers=[];for(const h of tileHosts)delete h.dataset.bzPauseTiles;tileHosts=[];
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
  const host=s.host||els.at(-1)?.parentElement;
  for(const color of colors){
   const p=map.slots[color];if(!p?.more||!host)continue;
   const b=doc.createElement('button');b.type='button';b.className='bz-direct-more';b.dataset.bzDirectPager='true';b.dataset.bzDirectColor=color;b.dataset.bzActionIcon=p.icon||actionIcon(p.label);b.textContent=p.label;
   b.setAttribute('aria-label','Tap '+color+': '+p.label);
   b.addEventListener('click',()=>dispatch(s.owner,color));host.append(b);pagers.push(b);
  }
  // Pause screens a game draws itself line their cards up in one row
  // (direct-menu.css); mark each holder with how many cards it shows.
  if(s.kind==='pause')for(const b of [...els.filter(el=>el.dataset.bzDirectColor),...pagers]){
   const h=b.parentElement;if(!h?.dataset)continue;
   if(!tileHosts.includes(h)){tileHosts.push(h);h.dataset.bzPauseTiles='0';}
   h.dataset.bzPauseTiles=String(Number(h.dataset.bzPauseTiles)+1);
  }
 }
 if(root.document&&typeof root.setInterval==='function'){root.setInterval(()=>{if(!root.document.hidden)refresh()},100);root.document.addEventListener?.('click',e=>{if(e.isTrusted)reset()},true);root.document.addEventListener?.('visibilitychange',()=>{cancelSelection();pending=null;context='';painted='';refresh()});}
 return {register,dispatch,cancel,refresh,layout,item,custom,visible,byIds,build,select,cancelSelection,reset,needsConfirmation,actionIcon};
});




/* 3, 2, 1, Go! before play starts again. One shared countdown for the pause
   menus: Ryan's recorded "Three, two, one, go" and the menu tones, the game
   staying paused behind it until "Go!". Taps during the count are ignored. */
(function(root){
 'use strict';
 if(root.BallZCountdown)return;
 const doc=root.document,STEP=700,GO=450;
 const CSS=`
.bz-count{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 45%,#0b182540,#071018b8);pointer-events:auto;font-family:inherit}
.bz-count:not([data-inside]){background:radial-gradient(ellipse at 50% 45%,#0b1825d0,#071018f2)}
.bz-count[data-inside=true]{position:absolute}
.bz-count b{font-size:clamp(120px,24vmin,240px);line-height:1;font-weight:950;letter-spacing:-.05em;color:#fff;text-shadow:0 0 60px var(--bz-count-glow,#397bf0),0 8px 30px #0008}
.bz-count b.bz-count-pop{animation:bz-count-pop .38s cubic-bezier(.2,1.4,.4,1)}
.bz-count[data-step="2"]{--bz-count-glow:#bafb53}.bz-count[data-step="1"]{--bz-count-glow:#e44754}.bz-count[data-step="go"]{--bz-count-glow:#bafb53}
@keyframes bz-count-pop{from{transform:scale(.55);opacity:.2}}
@media (prefers-reduced-motion:reduce){.bz-count b.bz-count-pop{animation:none}}
`;
 const words=[['3','Three.'],['2','Two.'],['1','One.'],['Go!','Go!']];
 let active=null;
 function style(){if(!doc||doc.getElementById('bzCountStyle'))return;const s=doc.createElement('style');s.id='bzCountStyle';s.textContent=CSS;doc.head.append(s);}
 function cancel(){if(!active)return;clearTimeout(active.timer);active.el?.remove();active=null;}
 function run({host=null,valid=()=>true,done=()=>{},voice=true}={}){
  cancel();
  if(!doc?.body){done();return;}
  style();
  const el=doc.createElement('div');el.className='bz-count';el.setAttribute('role','status');el.setAttribute('aria-live','assertive');
  if(host&&host!==doc.body)el.dataset.inside='true';
  const num=doc.createElement('b');el.append(num);(host||doc.body).append(el);
  const job=active={el,timer:0};let i=0;
  const tone=k=>{try{if(!root.BallZMasterSound?.muted)root.BallZConsoleTone?.(k);}catch{}};
  const step=()=>{
   if(active!==job)return;
   if(doc.hidden||!valid()){cancel();return;}
   if(i>=words.length){cancel();done();return;}
   const [n,say]=words[i];num.textContent=n;el.dataset.step=i===3?'go':String(3-i);
   num.classList.remove('bz-count-pop');void num.offsetWidth;num.classList.add('bz-count-pop');
   tone(i===3?'confirm':'move');
   if(voice)try{root.BallZVoice?.speak?.(say,{channel:'countdown',priority:3,replace:true,volume:.7,maxAge:900});}catch{}
   job.timer=setTimeout(step,i===3?GO:STEP);i++;
  };
  step();
 }
 root.BallZCountdown={run,cancel,get active(){return !!active;},version:1};
})(globalThis);


/* One pause menu for every BallZ game. A big pause sign, "Paused" and the
   game's name over the blurred game, then the same three big cards in every
   game, colored like Ball2 itself: blue Keep playing on the left half, green
   Start over on the middle groove, red Leave on the right half. Each card
   shows a little Ball2 with the part to tap lit, so kids don't need to read.
   Start over and Leave ask for the same tap again (the card turns solid with
   a ring that runs out); when there is more than one way out, red opens
   "Where to?" and the choice there is the second tap. Keep playing and Start
   over count 3, 2, 1 first. Without a ball the arrows move, Enter chooses and
   Esc goes back. The game keeps its own actions and callbacks; this file only
   draws, focuses and routes input. Loaded on demand with each game. */
(function(root){
 'use strict';
 if(root.BallZPauseMenu)return;
 const doc=root.document;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const tone=k=>{try{if(!root.BallZMasterSound?.muted)root.BallZConsoleTone?.(k);}catch{}};
 const now=()=>root.performance?.now?.()??Date.now(),CONFIRM_MIN=450,CONFIRM_MAX=8000;
 const SLOTS=['blue','green','red'];
 const ICON={
  play:'<path d="M8 5l11 7-11 7z" fill="currentColor"/>',
  restart:'<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
  door:'<path d="M11 4H5v16h6"/><path d="M15 8l4 4-4 4"/><path d="M19 12H9"/>',
  back:'<path d="M15 5l-7 7 7 7"/>',
  home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
  note:'<path d="M9 18V6l10-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="16" cy="16" r="3"/>',
  grid:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  book:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5"/><path d="M8 7h7"/>',
  trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4"/><path d="M16 6h3a3 3 0 0 1-3 4"/><path d="M12 13v4"/><path d="M8 20h8"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4h12l-2 4 2 4H5"/>',
  paw:'<circle cx="7" cy="10" r="2"/><circle cx="17" cy="10" r="2"/><circle cx="10" cy="6" r="2"/><circle cx="14" cy="6" r="2"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5-2 3-4 3-4 0-4-3z"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>'
 };
 const svg=(name,size=56)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(ICON[name]||ICON.play)+'</svg>';
 // The little Ball2 on each card: the part to tap lit, the rest grey.
 const ballArt=color=>'<svg class="bz-pause-ball" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4A16 16 0 0 0 20 36Z" fill="'+(color==='blue'?'#4d8dff':'#56616b')+'"/><path d="M20 4A16 16 0 0 1 20 36Z" fill="'+(color==='red'?'#ff5462':'#56616b')+'"/><rect x="16.5" y="4.6" width="7" height="30.8" rx="3.5" fill="'+(color==='green'?'#c4ff59':'#38424a')+'"/><circle cx="20" cy="20" r="16" fill="none" stroke="#ffffff6e" stroke-width="1.5"/></svg>'+
  '<svg class="bz-pause-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="126" stroke-linecap="round"/></svg>';
 const PAUSE_SIGN='<svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.5" fill="#fff"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="#fff"/></svg>';
 const CSS=`
.bz-pause{position:absolute;inset:0;z-index:90;display:grid;place-items:center;padding:clamp(12px,3vw,32px);background:radial-gradient(ellipse at 50% 35%,#12273999,#071018d9);backdrop-filter:blur(9px) saturate(.8);-webkit-backdrop-filter:blur(9px) saturate(.8);font-family:inherit;color:#f2f8f4;animation:bz-pause-in .18s ease-out}
.bz-pause[hidden]{display:none!important}
.bz-pause[data-counting=true]{background:#07101833}
.bz-pause[data-counting=true] .bz-pause-dialog{visibility:hidden}
.bz-pause-dialog{width:min(1100px,96vw);max-height:96dvh;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;align-items:center;gap:0;padding:8px;animation:bz-pause-pop .26s cubic-bezier(.2,1.25,.4,1)}
.bz-pause-sign{width:clamp(56px,7vmin,76px);height:clamp(56px,7vmin,76px);border-radius:50%;display:grid;place-items:center;background:#ffffff14;border:2px solid #ffffff3a;box-shadow:0 0 40px #ffffff1f;color:#fff}
.bz-pause-title{margin:clamp(8px,1.4vh,14px) 0 0;font-size:clamp(40px,6.2vw,78px);line-height:1;font-weight:950;letter-spacing:-.05em;text-align:center;color:#fff}
.bz-pause-detail{margin:clamp(6px,1.2vh,12px) 0 0;font-size:clamp(17px,1.8vw,24px);color:#c4d7dc;text-align:center;font-weight:700;line-height:1.3}
.bz-pause-detail:empty,.bz-pause-reason:empty{display:none}
.bz-pause-reason{margin:10px 0 0;padding:8px 16px;border-radius:999px;background:#ffcf5a22;border:1px solid #ffcf5a66;color:#ffe6a6;font-size:clamp(15px,1.4vw,19px);font-weight:750;text-align:center}
.bz-pause-actions{width:100%;margin-top:clamp(18px,4vh,40px);display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(12px,2.4vw,30px)}
.bz-pause-choice{--c:#5b97ff;--fill:linear-gradient(160deg,#1d4f9c,#0d2550);--solid:#397bf0;--ink:#fff;position:relative;min-width:0;min-height:clamp(190px,36vh,300px);padding:clamp(12px,2vh,18px) 12px;border-radius:clamp(20px,2.6vw,30px);border:3px solid var(--c)!important;background:var(--fill)!important;color:#fff!important;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(8px,1.6vh,16px);text-align:center;cursor:pointer;box-shadow:0 0 46px color-mix(in srgb,var(--c) 26%,transparent),inset 0 1px 0 #ffffff26;transition:transform .18s cubic-bezier(.2,1.3,.4,1),opacity .18s,background .18s,box-shadow .18s}
.bz-pause-choice[data-color=green]{--c:#bafb53;--fill:linear-gradient(160deg,#2f5c16,#132a09);--solid:#bafb53;--ink:#142509}
.bz-pause-choice[data-color=red]{--c:#ff5f6c;--fill:linear-gradient(160deg,#82263a,#3c0e18);--solid:#e44754;--ink:#fff}
.bz-pause-choice:hover{transform:translateY(-4px)}
.bz-pause-icon{width:clamp(72px,10vmin,104px);height:clamp(72px,10vmin,104px);border-radius:50%;display:grid;place-items:center;background:color-mix(in srgb,var(--c) 16%,transparent);color:var(--c)}
.bz-pause-icon svg{width:54%;height:54%}
.bz-pause-choice strong{font-size:clamp(24px,3vw,38px);line-height:1.02;letter-spacing:-.03em;font-weight:920;color:inherit;text-wrap:balance}
.bz-pause-choice small{margin-top:-6px;font-size:clamp(15px,1.5vw,20px);font-weight:750;line-height:1.2;opacity:.85}
.bz-pause-choice small:empty{display:none}
.bz-pause-tap{display:flex;align-items:center;gap:10px;padding:6px 16px 6px 8px;border-radius:999px;background:#00000038;font-size:clamp(16px,1.5vw,20px);font-weight:850;letter-spacing:.02em}
.bz-pause-tap i{position:relative;display:block;width:44px;height:44px;flex:0 0 auto}
.bz-pause-tap svg{position:absolute;inset:0;width:44px;height:44px}
.bz-pause-ring{transform:rotate(-90deg);display:none}
.bz-pause[data-ball=false] .bz-pause-tap{display:none}
.bz-pause-choice[data-armed=true]{background:var(--solid)!important;border-color:#fff!important;color:var(--ink)!important;box-shadow:0 0 80px color-mix(in srgb,var(--c) 66%,transparent);transform:scale(1.05)}
.bz-pause-choice[data-armed=true] .bz-pause-icon{background:#ffffff2e;color:var(--ink)}
.bz-pause-choice[data-color=green][data-armed=true] .bz-pause-icon{background:#14250922}
.bz-pause-choice[data-armed=true] .bz-pause-tap{background:#00000022}
.bz-pause-choice[data-armed=true] .bz-pause-ball{animation:bz-pause-pulse .7s ease-in-out infinite}
.bz-pause-choice[data-armed=true] .bz-pause-ring{display:block;animation:bz-pause-ring 8s linear forwards}
.bz-pause-actions[data-armed=true] .bz-pause-choice:not([data-armed=true]):not([data-color=blue]){opacity:.38;transform:scale(.95)}
.bz-pause[data-ball=false] .bz-pause-choice.bz-pause-focus{outline:4px solid #fff!important;outline-offset:6px}
.bz-pause-choice:focus-visible{outline:4px solid #fff!important;outline-offset:6px}
.bz-pause-key{display:flex;align-items:center;justify-content:center;gap:clamp(12px,2vw,28px);flex-wrap:wrap;margin:clamp(16px,3.4vh,34px) auto 0;color:#e8f1f3;background:#0a1722e6;border:1px solid #ffffff2c;font-size:clamp(14px,1.3vw,19px);font-weight:600;line-height:1.35;padding:10px 20px;border-radius:14px}
.bz-pause-key b{font-weight:870;color:#fff}
.bz-pause-key span{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.bz-pause[data-ball=true] .bz-pause-key{display:none}
@keyframes bz-pause-in{from{opacity:0}}
@keyframes bz-pause-pop{from{opacity:0;transform:translateY(14px) scale(.96)}}
@keyframes bz-pause-pulse{0%,100%{transform:scale(1)}50%{transform:scale(1.16)}}
@keyframes bz-pause-ring{from{stroke-dashoffset:0}to{stroke-dashoffset:126}}
@media (max-width:620px),(max-height:460px){.bz-pause-actions{gap:10px}.bz-pause-choice{min-height:150px;padding:10px 6px}.bz-pause-tap{padding:4px 10px 4px 4px}.bz-pause-tap b{display:none}}
@media (prefers-reduced-motion:reduce){.bz-pause,.bz-pause-dialog,.bz-pause-choice[data-armed=true] .bz-pause-ball,.bz-pause-choice[data-armed=true] .bz-pause-ring{animation:none}.bz-pause-choice{transition:none}}
`;
 function style(){
  if(!doc||doc.getElementById('bzPauseMenuStyle'))return;
  const s=doc.createElement('style');s.id='bzPauseMenuStyle';s.textContent=CSS;doc.head.append(s);
 }
 const AGAIN=/^(restart|start over|play again|race again|retry|replay|new (?:game|round|race|match))\b/i;
 const LEAVING=/^(home|arcade|quit|end|exit|leave|stop)\b/i;
 function iconFor(a){
  if(a.icon)return a.icon;
  const t=(a.id+' '+a.label).toLowerCase();
  if(/resume|keep|continue/.test(t)||a.primary)return 'play';
  if(/restart|start over|again/.test(t))return 'restart';
  if(/home/.test(t))return 'home';
  if(/song|music|jukebox/.test(t))return 'note';
  if(/book/.test(t))return 'book';
  if(/medal|score/.test(t))return 'trophy';
  if(/track|race/.test(t))return 'flag';
  if(/pet/.test(t))return 'paw';
  if(/game|pick|choose/.test(t))return 'grid';
  if(/shift|end|quit|stop/.test(t))return 'stop';
  return 'door';
 }
 // Blue = the first choice (keep playing), green = start over (or the game's
 // one other choice), red = the way out. Two or more ways out: red opens
 // "Where to?" with Back on blue.
 function plan(actions){
  const rest=actions.slice(),take=p=>{const i=rest.findIndex(p);return i<0?null:rest.splice(i,1)[0];};
  const pick=slot=>take(a=>a.slot===slot);
  const blue=pick('blue')||take(a=>a.primary)||take(a=>!AGAIN.test(a.label)&&!LEAVING.test(a.label));
  let green=pick('green')||take(a=>AGAIN.test(a.label)||/restart/.test(a.id));
  const explicitRed=pick('red');
  if(!green&&rest.length+(explicitRed?1:0)>=2)green=take(a=>!LEAVING.test(a.label)&&a.id!=='home')||take(a=>a.id!=='home'&&!/^home\b/i.test(a.label))||null;
  if(explicitRed)rest.unshift(explicitRed);
  let red=null,where=null;
  if(rest.length===1)red=rest[0];
  else if(rest.length>1){
   const home=rest.find(a=>a.id==='home'||/^home\b/i.test(a.label))||rest[rest.length-1];
   const other=rest.find(a=>a!==home);
   red={id:'leave',label:'Leave',leave:true};
   where={blue:{id:'back',label:'Back',back:true,icon:'back'},green:other,red:home};
  }
  return {main:{blue,green,red},where};
 }
 // owner: a short id ("music", "math"...). host: the game's root element.
 // game: the game's name shown under "Paused". ready(): true while a Ball2 is
 // connected and driving the game. voice:false keeps Ryan out of the 3, 2, 1.
 function create({owner,host,ready=()=>false,onBack=null,game='',voice=true}={}){
  style();
  const id='pause-'+owner,el=doc.createElement('div');
  el.className='bz-pause';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby',id+'-title');el.dataset.owner=owner;
  el.innerHTML=`<div class="bz-pause-dialog"><div class="bz-pause-sign">${PAUSE_SIGN}</div><h2 class="bz-pause-title" id="${id}-title">Paused</h2><p class="bz-pause-detail"></p><p class="bz-pause-reason" role="status"></p><div class="bz-pause-actions"></div>`+
   `<div class="bz-pause-key" aria-label="Menu controls"><span>← → <b>Move</b></span><span>Enter <b>Choose</b></span><span>Esc <b>Back</b></span></div></div>`;
  host.append(el);
  const actionsEl=el.querySelector('.bz-pause-actions'),signEl=el.querySelector('.bz-pause-sign'),titleEl=el.querySelector('.bz-pause-title');
  let open=false,kind='pause',buttons=[],focus=0,back=onBack,title='Paused',page='main',layout=null,armed=null,armTimer=0,openedAt=0;
  const ballOn=()=>{try{return !!ready();}catch{return false;}};
  function paintFocus(){buttons.forEach((b,i)=>{b.classList.toggle('bz-pause-focus',i===focus);b.setAttribute('aria-selected',String(i===focus));});}
  function disarm(){clearTimeout(armTimer);armed=null;actionsEl.dataset.armed='false';buttons.forEach(b=>{b.dataset.armed='false';paintCard(b);});}
  function paintCard(b){
   const a=b._action,on=b.dataset.armed==='true';
   b.querySelector('strong').textContent=on?'Tap again':a.label;
   b.querySelector('small').textContent=on?a.label:'';
   b.querySelector('.bz-pause-tap b').textContent=on?'Tap again':'Tap';
   b.setAttribute('aria-label',a.label+', tap '+b.dataset.color);
  }
  function render(){
   disarm();
   const slots=page==='where'?layout.where:layout.main;
   signEl.innerHTML=page==='where'?svg('door',36):PAUSE_SIGN;titleEl.textContent=page==='where'?'Where to?':title;
   actionsEl.replaceChildren();
   buttons=[];
   for(const color of SLOTS){
    const a=slots[color];if(!a)continue;
    const b=doc.createElement('button');b.type='button';b.className='bz-pause-choice';b.dataset.id=a.id;b.id=id+'-'+(page==='where'?'where-':'')+a.id;b.dataset.color=color;b._action=a;
    b.innerHTML='<span class="bz-pause-icon">'+svg(a.leave?'door':iconFor(a))+'</span><strong></strong><small></small><span class="bz-pause-tap"><i>'+ballArt(color)+'</i><b>Tap</b></span>';
    paintCard(b);
    b.addEventListener('click',()=>choose(color,'pointer'));
    actionsEl.append(b);buttons.push(b);
   }
   actionsEl.style.gridTemplateColumns='repeat('+Math.max(1,buttons.length)+',minmax(0,1fr))';
   focus=0;paintFocus();
  }
  function needsSecondTap(a){
   if(!a||a.back||a.leave||a.confirm||page==='where')return false;
   return AGAIN.test(a.label)||LEAVING.test(a.label)||/restart|home|quit/.test(a.id);
  }
  const countsDown=a=>a&&a.countdown!==false&&!a.confirm&&page==='main'&&(a===layout.main.blue||(a===layout.main.green&&(AGAIN.test(a.label)||/restart/.test(a.id))));
  function choose(color,source='ball'){
   if(!open||el.dataset.counting==='true')return;
   const b=buttons.find(x=>x.dataset.color===color);if(!b)return;
   const a=b._action;
   // The tap that opened the menu cannot also pick from it.
   if(source==='ball'&&now()-openedAt<CONFIRM_MIN)return;
   if(a.back){tone('back');page='main';render();return;}
   if(a.leave){tone('move');page='where';render();return;}
   if(source==='ball'&&needsSecondTap(a)){
    const t=now();
    if(!armed||armed.color!==color||t-armed.at>CONFIRM_MAX){disarm();armed={color,at:t};b.dataset.armed='true';actionsEl.dataset.armed='true';paintCard(b);tone('move');armTimer=setTimeout(()=>{if(open)disarm();},CONFIRM_MAX);return;}
    if(t-armed.at<CONFIRM_MIN)return;
   }
   disarm();tone('confirm');
   if(countsDown(a)&&root.BallZCountdown){
    el.dataset.counting='true';
    root.BallZCountdown.run({host:el,voice,valid:()=>open,done:()=>{el.dataset.counting='false';a.run?.();}});
    return;
   }
   a.run?.();
  }
  function show({title:t='Paused',detail='',reason='',actions=[],kind:k='pause',onBack:ob}={}){
   kind=k==='confirm'?'confirm':'pause';if(ob!==undefined)back=ob;title=t;
   // The line under the title names the game; a real problem (a ball to
   // reconnect) shows as its own note.
   el.querySelector('.bz-pause-detail').textContent=game||detail||'';
   el.querySelector('.bz-pause-reason').textContent=reason||'';
   layout=plan(actions);page='main';
   el.dataset.ball=String(ballOn());el.dataset.kind=kind;el.dataset.counting='false';
   const was=open;open=true;el.hidden=false;render();if(!was){tone('open');openedAt=now();}
   setTimeout(()=>{if(open&&!el.contains(doc.activeElement))buttons[focus]?.focus({preventScroll:true});},30);
  }
  function hide(){if(!open)return;open=false;disarm();root.BallZCountdown?.cancel?.();el.hidden=true;el.dataset.counting='false';buttons=[];actionsEl.replaceChildren();}
  function move(d){if(!buttons.length)return;const n=Math.max(0,Math.min(buttons.length-1,focus+d));tone(n===focus?'unavailable':d<0?'left':'right');focus=n;paintFocus();buttons[focus].focus({preventScroll:true});}
  // Menu actions from the game's own input: 'left', 'right', 'select',
  // 'back' or 'menu'. With Ball2, blue/red/green taps pick the cards directly.
  function action(a,source='ball'){
   if(!open)return false;
   el.dataset.ball=String(ballOn());
   if(el.dataset.counting==='true')return true;
   if(a==='back'||a==='menu'){
    if(armed){disarm();tone('back');return true;}
    if(page==='where'){tone('back');page='main';render();return true;}
    tone('back');back?.();return true;
   }
   if(source==='ball'&&ballOn()){
    const color=a==='left'?'blue':a==='right'?'red':a==='select'?'green':null;
    if(color){choose(color,'ball');return true;}
   }
   if(a==='left'||a==='up')move(-1);else if(a==='right'||a==='down')move(1);
   else if(a==='select'){const b=buttons[focus];if(b)choose(b.dataset.color,'keys');}
   return true;
  }
  // Keyboard while open. Returns true when the key was used.
  function keydown(e){
   if(!open)return false;const k=e.key;
   if(el.dataset.counting==='true'){if(k!=='Tab')e.preventDefault();return true;}
   if(k==='Escape'){e.preventDefault();action('back','keyboard');return true;}
   if(k==='ArrowLeft'||k==='ArrowUp'){e.preventDefault();move(-1);return true;}
   if(k==='ArrowRight'||k==='ArrowDown'){e.preventDefault();move(1);return true;}
   if(k==='Enter'||k===' '){e.preventDefault();const b=buttons[focus];if(b)choose(b.dataset.color,'keys');return true;}
   if(k==='Tab')return false;
   e.preventDefault();return true;
  }
  return {show,hide,action,keydown,el,get open(){return open;},get id(){return id;},get buttons(){return buttons.slice();},get focus(){return focus;},get page(){return page;},get counting(){return el.dataset.counting==='true';}};
 }
 root.BallZPauseMenu={create,plan,version:2};
})(globalThis);
