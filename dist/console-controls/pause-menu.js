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
