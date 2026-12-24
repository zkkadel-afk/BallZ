/* Move card: the opening lesson's bright card, brought into a game. One
   verb in the move's colour, one Ball2 demonstration (live coach art, no
   hands) and one short line. Shown big while a move is new, then as a small
   chip. Presentation only: the game decides when and what to show. */
(function(root,factory){
 const api=factory(root);
 if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZMoveCard=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(root){
 'use strict';
 function create({document:doc=root.document,host,coach=root.BallZLiveCoach,env=root}={}){
  const el=doc.createElement('div');el.className='bz-move-card';el.hidden=true;el.dataset.size='big';el.setAttribute('aria-live','polite');
  const verb=doc.createElement('strong');verb.className='bz-mc-verb';
  const canvas=doc.createElement('canvas');canvas.className='bz-mc-art';canvas.width=480;canvas.height=300;canvas.setAttribute('aria-hidden','true');
  const line=doc.createElement('span');line.className='bz-mc-line';
  const note=doc.createElement('span');note.className='bz-mc-note';note.setAttribute('role','status');
  el.append(verb,canvas,line,note);host?.append(el);
  const ctx=canvas.getContext?.('2d');ctx?.scale?.(2,2);
  let gesture='',frame=0,successUntil=0,state={};
  const now=()=>env.performance?.now?.()??Date.now();
  const reduced=()=>!!env.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!!doc.querySelector?.('#bzConsole')?.classList.contains('bz-reduce');
  function paint(t){frame=0;if(el.hidden||!ctx||!gesture)return;coach?.draw?.(ctx,gesture,el.dataset.size==='chip'?0:t,reduced(),successUntil>now());if(el.dataset.size!=='chip'&&!reduced())frame=env.requestAnimationFrame?.(paint)||0}
  function kick(){if(!frame)frame=env.requestAnimationFrame?.(paint)||0;else paint(now())}
  function show(next={}){
   const changed=next.verb!==state.verb||next.line!==state.line||next.gesture!==state.gesture||next.size!==state.size||next.tone!==state.tone||el.hidden;
   if(!changed)return;
   state={...next};gesture=next.gesture||'';
   el.hidden=false;el.dataset.size=next.size==='chip'?'chip':'big';el.dataset.tone=next.tone||'';
   verb.textContent=next.verb||'';line.textContent=next.line||'';
   if(next.note!==undefined)hint(next.note,next.noteKind);
   paint(now());kick();
  }
  function hint(text='',kind=''){note.textContent=text;note.dataset.kind=text?kind||'tip':'';}
  function success(ms=650){successUntil=now()+ms;paint(now());kick()}
  function bump(){el.dataset.bump='false';void el.offsetWidth;el.dataset.bump='true'}
  function hide(){if(el.hidden)return;el.hidden=true;state={};hint('');if(frame){env.cancelAnimationFrame?.(frame);frame=0}}
  return {el,show,hint,success,bump,hide,get size(){return el.hidden?'':el.dataset.size},get shown(){return !el.hidden}};
 }
 return {create};
});
