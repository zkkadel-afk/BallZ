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
  const rule=doc.createElement('div');rule.className='bz-mc-rule';rule.hidden=true;
  el.append(verb,canvas,line,note,rule);host?.append(el);
  const ctx=canvas.getContext?.('2d');ctx?.scale?.(2,2);
  // Use the shared drawing whether given the live coach instance or module.
  const art=()=>(coach&&typeof coach.draw==='function'?coach:root.BallZLiveCoach)?.draw;
  // A chip is a still picture, so it shows the finished pose of the move.
  const still={blue:1100};
  let gesture='',frame=0,successUntil=0,state={};
  const now=()=>env.performance?.now?.()??Date.now();
  const reduced=()=>!!env.matchMedia?.('(prefers-reduced-motion: reduce)').matches||!!doc.querySelector?.('#bzConsole')?.classList.contains('bz-reduce');
  function paint(t){frame=0;if(el.hidden||!ctx||!gesture)return;art()?.(ctx,gesture,el.dataset.size==='chip'?still[gesture]||0:t,reduced(),successUntil>now());if(el.dataset.size!=='chip'&&!reduced())frame=env.requestAnimationFrame?.(paint)||0}
  function kick(){if(!frame)frame=env.requestAnimationFrame?.(paint)||0;else paint(now())}
  function show(next={}){
   const changed=next.verb!==state.verb||next.line!==state.line||next.gesture!==state.gesture||next.size!==state.size||next.tone!==state.tone||next.rule!==state.rule||el.hidden;
   if(!changed)return;
   state={...next};gesture=next.gesture||'';
   el.hidden=false;el.dataset.size=next.size==='chip'?'chip':'big';el.dataset.tone=next.tone||'';el.dataset.gesture=gesture;
   verb.textContent=next.verb||'';line.textContent=next.line||'';
   // Optional picture row of what counts and what misses, for non-readers.
   rule.hidden=!next.rule||next.size==='chip';rule.innerHTML=rule.hidden?'':next.rule;
   if(next.note!==undefined)hint(next.note,next.noteKind);
   paint(now());kick();
  }
  function hint(text='',kind=''){note.textContent=text;note.dataset.kind=text?kind||'tip':'';}
  function success(ms=650){successUntil=now()+ms;paint(now());kick()}
  function bump(){el.dataset.bump='false';void el.offsetWidth;el.dataset.bump='true'}
  function hide(){if(el.hidden)return;el.hidden=true;state={};hint('');if(frame){env.cancelAnimationFrame?.(frame);frame=0}}
  return {el,show,hint,success,bump,hide,get size(){return el.hidden?'':el.dataset.size},get shown(){return !el.hidden}};
 }
 // A game's learning flow on top of one card. Call step() with the move the
 // game wants now (or null). The first time a move is asked for, the card is
 // big and the game greys out until the player starts the move (moving) or
 // the game moves on. Once the game moves past a move it counts as learned and
 // the card becomes a chip; it grows back if the same move waits too long.
 function lesson({document:doc=root.document,host,grey,place='right',idleMs=5000,coach,env=root}={}){
  const card=create({document:doc,host,coach,env});card.el.dataset.place=place;
  const learned=new Set(),now=()=>env.performance?.now?.()??Date.now();
  let current=null,since=0,grew=false,timer=0;
  function calm(){if(timer){env.clearTimeout?.(timer);timer=0}}
  function setGrey(on){if(grey)grey.dataset.bzLearning=String(!!on)}
  // big: a move the game cannot start without. Once learned it still comes
  // back big, after a short wait so a ball already in place never flashes it.
  function step(key,o={}){
   calm();
   if(!key){if(current)learned.add(current);current=null;card.hide();setGrey(false);return 'hidden'}
   if(key!==current){if(current&&o.learnPrevious!==false)learned.add(current);current=key;since=now();grew=false}
   const fresh=!learned.has(key),waited=now()-since,stalled=!fresh&&waited>(o.big?400:idleMs);
   const size=fresh||stalled?'big':'chip';
   card.show({verb:o.verb,line:size==='chip'?(o.chipLine??o.line):o.line,gesture:o.gesture,size,tone:o.tone});
   if(stalled&&!grew){grew=true;card.bump()}
   setGrey((fresh||stalled&&o.big)&&o.grey!==false&&!o.moving);
   if(o.big&&size==='chip')timer=env.setTimeout?.(()=>{timer=0;if(current===key)step(key,o)},Math.max(20,420-waited))||0;
   return size;
  }
  function learn(key){if(key)learned.add(key)}
  function hide(){calm();current=null;card.hide();setGrey(false)}
  function forget(){learned.clear();hide()}
  return {step,learn,hide,forget,card,get current(){return current},learned:key=>learned.has(key)};
 }
 return {create,lesson};
});
