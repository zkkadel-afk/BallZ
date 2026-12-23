/* Deterministic, device-independent ten-question solo or duel game. Each player's answer,
   lockout and score live here; no Bluetooth, DOM, network or global game state. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZTriviaGame=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const QUESTION_COUNT=10;
 const mix=(arr,random)=>{const out=[...arr];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
 function deck(bank,mode,random=Math.random){
  const pool=bank[mode],photos=mix(pool.filter(q=>q.kind==='photo'),random),facts=mix(pool.filter(q=>q.kind==='fact'),random),memory=mix(pool.filter(q=>q.kind==='memory'),random);
  return [photos[0],facts[0],memory[0],photos[1],facts[1],photos[2],facts[2],memory[1],photos[3],facts[3]].map(q=>{const options=mix(q.options,random);return {...q,options,correct:options.indexOf(q.answer)};});
 }
 // Qualified menu gestures become direct answer buttons only in Trivia.
 const ANSWER_ACTIONS=Object.freeze(['left','right','select','back']);
 const answerForAction=action=>{const index=ANSWER_ACTIONS.indexOf(action);return index<0?null:index;};
 class Duel{
  constructor(questions,players,time=0){this.questions=questions;this.players=[...players];this.scores=players.map(()=>0);this.index=-1;this.phase='ready';this.deadline=time;this.pausedAt=null;this.guesses=this.players.map(()=>null);this.locked=this.players.map(()=>false);this.winner=null;}
  get question(){return this.questions[this.index];}
  get duration(){return 18000;}
  advance(now){
   if(this.phase==='finished'||this.pausedAt!==null)return false;
   if(++this.index===this.questions.length){this.phase='finished';return true;}
   this.phase='question';this.started=now;this.deadline=now+this.duration;this.guesses=this.players.map(()=>null);this.locked=this.players.map(()=>false);this.winner=null;return true;
  }
  remaining(now){return Math.max(0,this.deadline-(this.pausedAt??now));}
  elapsed(now){return Math.max(0,(this.pausedAt??now)-this.started);}
  result(winner,now){this.winner=winner;if(winner!==null)this.scores[winner]++;this.phase='reveal';this.deadline=now+3500;}
  tick(now){if(this.pausedAt!==null)return false;if(this.phase==='question'&&now>=this.deadline){this.result(null,now);return true;}if(this.phase==='reveal'&&now>=this.deadline)return this.advance(now);return false;}
  guess(player,answer,now){
   if(!Number.isInteger(answer)||answer<0||answer>3||!Number.isInteger(player)||player<0||player>=this.players.length||this.pausedAt!==null||this.phase!=='question'||now>=this.deadline||this.locked[player])return false;
   // A memory question gets its own brief, non-answerable observation window.
   if(this.question.kind==='memory'&&this.elapsed(now)<3000)return false;
   this.guesses[player]=answer;this.locked[player]=true;
   if(answer===this.question.correct)this.result(player,now);
   else if(this.locked.every(Boolean))this.result(null,now);
   return true;
  }
  pause(now){if(this.pausedAt===null&&['question','reveal'].includes(this.phase)){this.pausedAt=now;return true;}return false;}
  checkpoint(now){
   if(!['question','reveal'].includes(this.phase))return null;
   return {questions:this.questions,players:this.players,scores:this.scores,index:this.index,phase:this.phase,remaining:this.remaining(now),elapsed:this.elapsed(now),guesses:this.guesses,locked:this.locked,winner:this.winner};
  }
  static restore(data,now){
   if(!data||!Array.isArray(data.questions)||![5,QUESTION_COUNT].includes(data.questions.length)||!data.questions.every(q=>q&&['fact','photo','memory'].includes(q.kind)&&typeof q.prompt==='string'&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(o=>typeof o==='string')&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<=3))return null;
   const n=data.players?.length;const ints=(a,check)=>Array.isArray(a)&&a.length===n&&a.every(check);
   if(![1,2].includes(n)||!Array.isArray(data.players)||new Set(data.players).size!==n||!data.players.every(p=>typeof p==='string'&&p.length>0)||
    !Number.isInteger(data.index)||data.index<0||data.index>=data.questions.length||!['question','reveal'].includes(data.phase)||
    !ints(data.scores,x=>Number.isInteger(x)&&x>=0&&x<=data.index+1)||
    !ints(data.guesses,x=>x===null||Number.isInteger(x)&&x>=0&&x<=3)||!ints(data.locked,x=>typeof x==='boolean')||
    !Number.isFinite(data.remaining)||data.remaining<0||data.remaining>(data.phase==='question'?18000:3500)||
    !Number.isFinite(data.elapsed)||data.elapsed<0||data.elapsed>60000||
    !(data.winner===null||Number.isInteger(data.winner)&&data.winner>=0&&data.winner<n))return null;
   const duel=new Duel(data.questions,data.players,now);duel.index=data.index;duel.scores=[...data.scores];duel.phase=data.phase;
   duel.deadline=now+data.remaining;duel.started=now-data.elapsed;duel.pausedAt=now;duel.guesses=[...data.guesses];duel.locked=[...data.locked];duel.winner=data.winner;return duel;
  }
  resume(now,players){if(this.pausedAt===null||players.some((id,i)=>id!==this.players[i])||players.length!==this.players.length)return false;const span=now-this.pausedAt;this.started+=span;this.deadline+=span;this.pausedAt=null;return true;}
 }
 return {Duel,deck,mix,QUESTION_COUNT,ANSWER_ACTIONS,answerForAction};
});
