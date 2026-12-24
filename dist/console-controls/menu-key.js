/* One visual vocabulary for Ball2 menus. Presentation only: callers own
   the available actions, focus, confirmation, and physical input. */
(function(root){
 'use strict';
 const gesture={
  blue:['left','Tap blue'],red:['right','Tap red'],green:['select','Tap green'],
  shake:['menu','Shake'],toss:['back','Toss'],both:['back','Shake or toss']
 };
 const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
 const escape=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 function parse(value){
  const s=clean(value);
  const color=s.match(/^(?:Tap )?(red|blue|green)\s*(?:[·:–—-]\s*)?(.+)$/i);
  if(color)return [color[1].toLowerCase(),color[2].trim()];
  if(/^Shake or (?:tiny )?toss/i.test(s))return ['both',/close/i.test(s)?'Close':'Back'];
  if(/^Shake\s+to close\s*·\s*(?:tiny )?toss/i.test(s))return ['shake+toss',''];
  if(/^Shake\s*(?:·|to)\s*/i.test(s))return ['shake',s.replace(/^Shake\s*(?:·|to)\s*/i,'')];
  if(/^toss back$/i.test(s))return ['toss','Back'];
  if(/^(?:tiny )?toss(?:\s*(?:&|and|\+)\s*catch)?\s*(?:·|to)\s*/i.test(s))return ['toss',s.replace(/^(?:tiny )?toss(?:\s*(?:&|and|\+)\s*catch)?\s*(?:·|to)\s*/i,'')];
  const demo=s.match(/^(← →(?: \/ ↑ ↓)?|Arrow keys|Click|Enter|Esc)\s*(?:·\s*)?(.+)$/i);
  if(demo)return ['key',/^←|^Arrow/i.test(demo[1])?'Browse':/^Enter$/i.test(demo[1])?'Choose':demo[2].trim(),demo[1]];
  return null;
 }
 function face(kind,action,key){
  const [pose,instruction]=gesture[kind]||['',''];
  if(kind==='key')return '<span class="bz-menu-keycap">'+escape(key)+'</span><span class="bz-menu-copy"><b>'+escape(action)+'</b><small>'+escape(key)+'</small></span>';
  const label=kind==='both'?'<span class="bz-legend-shake">Shake</span> or <span class="bz-legend-toss">toss</span>':escape(instruction);
  return '<i class="bz-gesture-art" aria-hidden="true"><i class="bz-gesture-ball"></i><i class="bz-gesture-mark"></i></i><span class="bz-menu-copy"><b>'+escape(action)+'</b><small>'+label+'</small></span>';
 }
 function paint(item,kind,action,key){
  if(!action)return;
  item.classList.add('bz-menu-cell');item.dataset.gesture=gesture[kind]?.[0]||'key';
  item.classList.add('bz-control-step');
  if(kind==='key')item.dataset.keycap='true';
  item.innerHTML=face(kind,action,key);
 }
 function decorate(host){
  if(!host)return;
  for(const item of Array.from(host.children||[])){
   if(item.tagName!=='SPAN'||item.classList.contains('bz-menu-cell'))continue;
   const parsed=parse(item.textContent);
   if(!parsed)continue;
   if(parsed[0]==='shake+toss'){
    const toss=item.cloneNode(false);paint(item,'shake','Close');paint(toss,'toss','Back');item.after(toss);
   }else paint(item,...parsed);
  }
  if(host.querySelector('.bz-menu-cell'))host.classList.add('bz-menu-key');
 }
 function navigation(host,{vertical=false,close=false,options=false}={}){
  if(!host)return;
  host.innerHTML='<span>Tap blue · '+(vertical?'Up':'Left')+'</span><span>Tap red · '+(vertical?'Down':'Right')+'</span><span>Tap green · Choose</span>'+(options?'<span>Shake · Options</span><span>Toss · Back</span>':(close?'<span>Shake or toss · Close</span>':'<span>Toss · Back</span>'));
  decorate(host);
 }
 root.BallZMenuKey={decorate,navigation,parse,face};
 // Static menus have been constructed by the time all deferred scripts finish.
 if(root.document)root.document.addEventListener('DOMContentLoaded',()=>{
  root.document.querySelectorAll('.race-lobby-key,.bb-key,.price-nav-coach,.bz-panel-keys').forEach(decorate);
 });
 if(typeof module==='object'&&module.exports)module.exports={parse,face};
})(globalThis);
