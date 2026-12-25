/* Deterministic, device-independent ten-question Trivia Show for one or two
   balls. Answers, speed points, streaks and saves live here; no Bluetooth,
   DOM, network or global game state. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZTriviaGame=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 const QUESTION_COUNT=10,SAVE_VERSION=2;
 // Easy gives slower readers more time and a longer full-bonus window.
 const LEVELS=Object.freeze({
  kids:Object.freeze({duration:20000,grace:2500}),
  adults:Object.freeze({duration:15000,grace:1000})
 });
 const WATCH_MS=3000,REVEAL_MS=3500,BASE=500,SPEED_MAX=500,STREAK_STEP=100,STREAK_MAX=300,FINAL_MULTIPLIER=2;
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const levelOf=level=>LEVELS[level]?level:'kids';
 const mix=(arr,random)=>{const out=[...arr];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};
 // Mostly general trivia, with one photo and one memory question for variety.
 const MIX=Object.freeze(['fact','photo','fact','fact','memory','fact','fact','fact','fact','fact']);
 const questionId=q=>q.kind+':'+(q.image||q.prompt);
 // seen holds the ids already played. Fresh questions always come first; once a
 // kind runs out, its ids are forgotten and that kind starts over.
 function deck(bank,mode,random=Math.random,seen=new Set()){
  const piles={};
  for(const kind of new Set(MIX)){
   const all=mix(bank[mode].filter(q=>q.kind===kind),random),need=MIX.filter(k=>k===kind).length;
   const fresh=all.filter(q=>!seen.has(questionId(q))),old=all.filter(q=>seen.has(questionId(q)));
   if(fresh.length<need)old.forEach(q=>seen.delete(questionId(q)));
   piles[kind]=[...fresh,...old].slice(0,need);
   piles[kind].forEach(q=>seen.add(questionId(q)));
  }
  return MIX.map(kind=>{const q=piles[kind].shift(),options=mix(q.options,random);return {...q,options,correct:options.indexOf(q.answer)};});
 }
 // Qualified menu gestures become direct answer buttons only in Trivia.
 const ANSWER_ACTIONS=Object.freeze(['left','right','select','back']);
 const answerForAction=action=>{const index=ANSWER_ACTIONS.indexOf(action);return index<0?null:index;};

 // A right answer is always worth BASE, so slow readers still score. The
 // speed bonus starts full and drains to zero across the answer time.
 function speedBonus(ms,level){
  const l=LEVELS[levelOf(level)],span=l.duration-l.grace,t=clamp(ms-l.grace,0,span);
  return Math.round(SPEED_MAX*(1-t/span)/10)*10;
 }
 // The second right answer in a row adds 100, up to 300.
 const streakBonus=streak=>clamp((streak-1)*STREAK_STEP,0,STREAK_MAX);
 function award(ms,level,streak,final){
  const speed=speedBonus(ms,level),bonus=streakBonus(streak),mult=final?FINAL_MULTIPLIER:1;
  return {base:BASE*mult,speed:speed*mult,streak:bonus*mult,total:(BASE+speed+bonus)*mult};
 }
 const noPoints=()=>({base:0,speed:0,streak:0,total:0});
 const stars=(correct,count=QUESTION_COUNT)=>{const r=correct/count;return r>=.9?3:r>=.6?2:r>0?1:0;};
 function speedWord(ms,level){
  const l=LEVELS[levelOf(level)];
  return ms<=l.grace?'Lightning fast!':ms<=l.grace+(l.duration-l.grace)*.35?'Speedy!':'Correct!';
 }

 class Duel{
  constructor(questions,players,time=0,level='kids'){
   this.questions=questions;this.players=[...players];this.level=levelOf(level);
   const zero=()=>this.players.map(()=>0);
   this.scores=zero();this.correct=zero();this.streak=zero();this.bestStreak=zero();this.fastest=this.players.map(()=>null);
   this.index=-1;this.phase='ready';this.started=time;this.opens=time;this.deadline=time;this.pausedAt=null;this.clearRound();
  }
  clearRound(){const n=this.players.length;this.guesses=Array(n).fill(null);this.locked=Array(n).fill(false);this.times=Array(n).fill(null);this.awards=Array(n).fill(null);this.winner=null;}
  get question(){return this.questions[this.index];}
  get duration(){return LEVELS[this.level].duration;}
  get grace(){return LEVELS[this.level].grace;}
  get isFinal(){return this.index===this.questions.length-1;}
  // A memory question gets its own brief, non-answerable observation window.
  watchFor(q=this.question){return q?.kind==='memory'?WATCH_MS:0;}
  advance(now){
   if(this.phase==='finished'||this.pausedAt!==null)return false;
   if(++this.index>=this.questions.length){this.phase='finished';return true;}
   this.phase='question';this.started=now;this.opens=now+this.watchFor();this.deadline=this.opens+this.duration;this.clearRound();return true;
  }
  at(now){return this.pausedAt??now;}
  watching(now){return this.phase==='question'&&this.at(now)<this.opens;}
  remaining(now){return Math.max(0,this.deadline-Math.max(this.opens,this.at(now)));}
  elapsed(now){return Math.max(0,this.at(now)-this.started);}
  answerTime(now){return clamp(this.at(now)-this.opens,0,this.duration);}
  // What a right answer is worth at this moment, for the live counter.
  worth(player,now){return award(this.answerTime(now),this.level,(this.streak[player]||0)+1,this.isFinal).total;}
  reveal(now){
   this.guesses.forEach((g,p)=>{if(g===null){this.streak[p]=0;this.awards[p]=noPoints();}});
   this.phase='reveal';this.deadline=now+REVEAL_MS;
  }
  tick(now){if(this.pausedAt!==null)return false;if(this.phase==='question'&&now>=this.deadline){this.reveal(now);return true;}if(this.phase==='reveal'&&now>=this.deadline)return this.advance(now);return false;}
  // Everyone gets one guess. Each right answer scores by its own speed; the
  // round ends when every player has answered or time runs out.
  guess(player,answer,now){
   if(!Number.isInteger(answer)||answer<0||answer>3||!Number.isInteger(player)||player<0||player>=this.players.length||this.pausedAt!==null||this.phase!=='question'||now>=this.deadline||this.locked[player])return false;
   if(this.watching(now))return false;
   const ms=this.answerTime(now);this.guesses[player]=answer;this.locked[player]=true;this.times[player]=ms;
   if(answer===this.question.correct){
    this.streak[player]++;this.bestStreak[player]=Math.max(this.bestStreak[player],this.streak[player]);
    const a=award(ms,this.level,this.streak[player],this.isFinal);
    this.awards[player]=a;this.scores[player]+=a.total;this.correct[player]++;
    if(this.winner===null)this.winner=player;
    if(this.fastest[player]===null||ms<this.fastest[player])this.fastest[player]=ms;
   }else{this.streak[player]=0;this.awards[player]=noPoints();}
   if(this.locked.every(Boolean))this.reveal(now);
   return true;
  }
  leader(){if(this.players.length<2)return 0;const [a,b]=this.scores;return a===b?null:a>b?0:1;}
  pause(now){if(this.pausedAt===null&&['question','reveal'].includes(this.phase)){this.pausedAt=now;return true;}return false;}
  checkpoint(now){
   if(!['question','reveal'].includes(this.phase))return null;
   return {version:SAVE_VERSION,level:this.level,questions:this.questions,players:this.players,scores:this.scores,correct:this.correct,streak:this.streak,bestStreak:this.bestStreak,fastest:this.fastest,
    index:this.index,phase:this.phase,remaining:this.phase==='question'?this.remaining(now):Math.max(0,this.deadline-this.at(now)),elapsed:this.elapsed(now),
    guesses:this.guesses,locked:this.locked,times:this.times,awards:this.awards,winner:this.winner};
  }
  static restore(data,now){
   if(!data||data.version!==SAVE_VERSION||!LEVELS[data.level]||!Array.isArray(data.questions)||![5,QUESTION_COUNT].includes(data.questions.length)||!data.questions.every(q=>q&&['fact','photo','memory'].includes(q.kind)&&typeof q.prompt==='string'&&Array.isArray(q.options)&&q.options.length===4&&q.options.every(o=>typeof o==='string')&&Number.isInteger(q.correct)&&q.correct>=0&&q.correct<=3))return null;
   const n=data.players?.length,duration=LEVELS[data.level].duration,list=(a,check)=>Array.isArray(a)&&a.length===n&&a.every(check);
   const count=x=>Number.isInteger(x)&&x>=0&&x<=data.index+1,ms=x=>x===null||Number.isFinite(x)&&x>=0&&x<=duration;
   const points=a=>a===null||!!a&&['base','speed','streak','total'].every(k=>Number.isInteger(a[k])&&a[k]>=0&&a[k]<=4000);
   if(![1,2].includes(n)||!Array.isArray(data.players)||new Set(data.players).size!==n||!data.players.every(p=>typeof p==='string'&&p.length>0)||
    !Number.isInteger(data.index)||data.index<0||data.index>=data.questions.length||!['question','reveal'].includes(data.phase)||
    !list(data.scores,x=>Number.isInteger(x)&&x>=0&&x<=(data.index+1)*4000)||!list(data.correct,count)||!list(data.streak,count)||!list(data.bestStreak,count)||!list(data.fastest,ms)||
    !list(data.guesses,x=>x===null||Number.isInteger(x)&&x>=0&&x<=3)||!list(data.locked,x=>typeof x==='boolean')||!list(data.times,ms)||!list(data.awards,points)||
    !Number.isFinite(data.remaining)||data.remaining<0||data.remaining>(data.phase==='question'?duration:REVEAL_MS)||
    !Number.isFinite(data.elapsed)||data.elapsed<0||data.elapsed>60000||
    !(data.winner===null||Number.isInteger(data.winner)&&data.winner>=0&&data.winner<n))return null;
   const duel=new Duel(data.questions,data.players,now,data.level);duel.index=data.index;duel.phase=data.phase;
   for(const k of ['scores','correct','streak','bestStreak','fastest','guesses','locked','times'])duel[k]=[...data[k]];
   duel.awards=data.awards.map(a=>a&&{...a});duel.winner=data.winner;
   duel.started=now-data.elapsed;duel.opens=duel.started+duel.watchFor();
   duel.deadline=data.phase==='question'?Math.max(duel.opens,now)+data.remaining:now+data.remaining;duel.pausedAt=now;return duel;
  }
  resume(now,players){if(this.pausedAt===null||players.some((id,i)=>id!==this.players[i])||players.length!==this.players.length)return false;const span=now-this.pausedAt;this.started+=span;this.opens+=span;this.deadline+=span;this.pausedAt=null;return true;}
 }
 return {Duel,deck,mix,QUESTION_COUNT,ANSWER_ACTIONS,answerForAction,LEVELS,WATCH_MS,REVEAL_MS,BASE,SPEED_MAX,STREAK_MAX,FINAL_MULTIPLIER,award,speedBonus,streakBonus,stars,speedWord};
});
