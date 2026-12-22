/* Price This! uses actual dated prices. Independent local game logic and
   input adapter are intentionally reusable and independently testable. */
(function(global){
 const I=global.BallZInternet||(typeof require==='function'?require('./internet-engine.js'):null);
 function rounds(items,seed){
  const pool=I.shuffled(items,seed),out=[];if(pool.length<8)throw Error('At least eight distinct products required');
  let idx=0;for(const type of ['dial','duel','dial','duel','basket']){const n=type==='dial'?1:2;out.push({type,items:pool.slice(idx,idx+n)});idx+=n;}
  return out;
 }
 function evaluate(r,answer){
  if(r.type==='duel'){if(answer!==0&&answer!==1)return null;const a=r.items[0].cents,b=r.items[1].cents;return {points:a===b||answer===(a>b?0:1)?1000:0,correct:a===b?'tie':a>b?0:1};}
  const actual=r.items.reduce((sum,p)=>sum+p.cents,0);if(!Number.isFinite(answer)||answer<0||answer>100000)return null;return {points:I.scoreGuess(answer,actual),actual,difference:answer-actual}
 }

 function partyRounds(items,seed,count){const n=count===4?8:6;if(items.length<n)throw Error('Not enough distinct products');return I.shuffled(items,seed).slice(0,n).map(item=>({type:'prediction',items:[item]}));}
 const dollars=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v/100);
 global.PriceGame={rounds,partyRounds,evaluate,dollars};if(typeof module!=='undefined')module.exports=global.PriceGame;
})(typeof globalThis!=='undefined'?globalThis:this);
