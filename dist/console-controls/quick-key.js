// Presentation only. Leave focus, input ownership and the motion pipeline alone.
(()=>{
 const el=id=>document.getElementById(id);
 const visible=n=>n&&n.getClientRects().length>0;
 const seen=new WeakMap();
 function guide(anchor,back='',vertical=false,show=true,available=true,guest='Click a choice · Arcade to go back'){
  if(!anchor)return;
  let key=seen.get(anchor);
  if(!key){
   if(!show)return;
   key=document.createElement('div');key.className='bz-quick-key';key.setAttribute('role','group');key.setAttribute('aria-label','Ball2 controls');
   anchor.after(key);seen.set(anchor,key);
  }
  key.hidden=!show;
  if(!show)return;
  const signature=back+vertical+available;
  if(key.dataset.mode===signature)return;
  key.dataset.mode=signature;key.replaceChildren();
  if(!available){key.textContent=guest;return;}
  for(const [color,action] of [['Red',vertical?'Up':'Previous'],['Blue',vertical?'Down':'Next'],['Green','Choose'],['',back]]){
   if(!action)continue;
   const item=document.createElement('span'),b=document.createElement('b');b.textContent=color?'Tap '+color.toLowerCase():'';
   item.dataset.side=color;item.append(b,document.createTextNode(color?' '+action:action));key.append(item);
  }
  window.BallZMenuKey?.decorate(key);
 }
 let previous='',since=0;
 function refresh(){
  if(document.hidden)return;
  const direct=!!document.body.dataset.bzDirectMenu;
  const panel=el('bzPanel'),live=document.body.dataset.bzBallPower==='live';
  if(panel?.open)guide(panel.querySelector('#bzPanelBody'),'Shake to close · Toss & catch to go back',['console','settings'].includes(panel.dataset.panel),!direct,live,'Click a choice · Back to return');
  const lobby=el('triviaLobby');
  guide(lobby,'Shake or toss + catch to go back',false,!direct&&visible(lobby),live);
  // Result choices carry their own color labels in ball mode. With a mouse,
  // keep the escape route visible rather than inventing a gesture.
  for(const [id,copy] of [['golfFinish','Game setup · Back to course selection'],['priceFinish','Game setup · Back to game selection'],['triviaFinish','Back to arcade · Return to games']]){
   const host=el(id);if(!host)continue;
   let key=host.querySelector(':scope > .bz-screen-key');
   const show=!direct&&visible(host)&&!live;
   if(!key&&show){key=document.createElement('p');key.className='bz-screen-key';key.textContent=copy;host.append(key);}
   if(key&&key.hidden===show)key.hidden=!show;
  }
  // Direct action labels are the key; never add or speak a cursor legend over them.
  if(direct){previous='';since=0;return;}
  const active=document.querySelector('dialog[open]')||document;
  const key=[...active.querySelectorAll('.bz-quick-key,.bz-control-legend,.price-nav-coach')].find(visible);
  const focus=active.querySelector('.bz-motion-focus,.trivia-focus,.bowl-selected');
  const signature=key?(key.parentElement.id+key.innerText+(visible(focus)?focus.innerText:'')+location.hash+(el('bzTitle')?.textContent||'')):'';
  if(signature!==previous){
   previous=signature;since=performance.now();
  }
  if(!key||!since||performance.now()-since<9500||document.body.dataset.bzBallPower!=='live')return;
  since=0;
  key.classList.remove('bz-key-remind');void key.offsetWidth;key.classList.add('bz-key-remind');
  // The reminder is visual only: a reading pause is not a request for help.
 }
 refresh();setInterval(refresh,350);
})();
