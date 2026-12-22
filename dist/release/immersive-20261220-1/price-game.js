/* Price This! uses actual dated prices. Independent round generation, freshness
   and scoring logic keep the game fair across a larger catalogue. */
(function(global){
 const I=global.BallZInternet||(typeof require==='function'?require('./internet-engine.js'):null);
 const modes=['quick','standard','long'];
 function roundCount(players,length='quick'){const mode=Math.max(0,modes.indexOf(length));return players===1?[5,10,15][mode]:players===4?[8,12,16][mode]:[6,12,18][mode];}
 function requiredItems(players,length='quick'){return players===1?roundCount(players,length)/5*8:roundCount(players,length)}
 // A seeded mix that avoids adjacent duplicates of the same category when it
 // can, while always prioritizing unseen products over any previously seen.
 function interleave(items,seed){
  const ordered=I.shuffled(items,seed),out=[];let last='';
  while(ordered.length){let ix=ordered.findIndex(p=>p.category!==last);if(ix<0)ix=0;const p=ordered.splice(ix,1)[0];out.push(p);last=p.category;}
  return out;
 }
 function freshOrder(items,seed,seen=[]){
  const ids=new Set(seen),unique=[...new Map(items.map(p=>[p.id,p])).values()];
  let unseen=unique.filter(p=>!ids.has(p.id)),old=unique.filter(p=>ids.has(p.id));
  if(!unseen.length){unseen=unique;old=[];}
  return [...interleave(unseen,seed+':fresh'),...interleave(old,seed+':recycle')];
 }
 function markSeen(items,seen,shown){
  const all=new Set(items.map(p=>p.id));let next=new Set((Array.isArray(seen)?seen:[]).filter(id=>all.has(id)));
  for(const id of shown){if(!all.has(id))continue;if(next.size>=all.size)next.clear();next.add(id);}
  return [...next];
 }
 function rounds(items,seed,{length='quick',seen=[]}={}){
  const pool=freshOrder(items,seed,seen),out=[],count=roundCount(1,length);if(pool.length<requiredItems(1,length))throw Error('Not enough distinct products for that game length; select a shorter game.');
  let idx=0;const types=['dial','duel','dial','duel','basket'];
  for(let i=0;i<count;i++){const type=types[i%types.length],n=type==='dial'?1:2;out.push({type,items:pool.slice(idx,idx+n)});idx+=n;}return out;
 }
 function evaluate(r,answer){
  if(r.type==='duel'){if(answer!==0&&answer!==1)return null;const a=r.items[0].cents,b=r.items[1].cents;return {points:a===b||answer===(a>b?0:1)?1000:0,correct:a===b?'tie':a>b?0:1};}
  const actual=r.items.reduce((sum,p)=>sum+p.cents,0);if(!Number.isFinite(answer)||answer<0||answer>100000)return null;return {points:I.scoreGuess(answer,actual),actual,difference:answer-actual}
 }
 function partyRounds(items,seed,count,{length='quick',seen=[]}={}){const n=roundCount(count,length),pool=freshOrder(items,seed,seen);if(pool.length<n)throw Error('Not enough distinct products for that game length; select a shorter game.');return pool.slice(0,n).map(item=>({type:'prediction',items:[item]}));}
 const dollars=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v/100);
 global.PriceGame={rounds,partyRounds,evaluate,dollars,freshOrder,markSeen,roundCount,requiredItems};if(typeof module!=='undefined')module.exports=global.PriceGame;
})(typeof globalThis!=='undefined'?globalThis:this);
