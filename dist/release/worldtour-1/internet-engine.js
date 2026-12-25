/* BallZ connected-play engine: data providers, immutable rounds, physical inputs
   and local session history. Providers stay isolated (including their licenses).
   No server secrets, remote code execution, or live data promises on cache failures. */
(function(global){
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 function safeGet(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch{return null}}
 function safeSet(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
 function seedInt(s){let x=2166136261;for(const c of String(s))x=Math.imul(x^c.charCodeAt(0),16777619);return x>>>0||1}
 function shuffled(items,seed){const a=[...items];let s=seedInt(seed);for(let i=a.length-1;i>0;i--){s^=s<<13;s^=s>>>17;s^=s<<5;const j=(s>>>0)%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
 function dayKey(now=new Date()){return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')}
 async function jsonFetch(url,timeout=8000,fetcher=global.fetch){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeout);try{const res=await fetcher(url,{signal:controller.signal,headers:{Accept:'application/json'},credentials:'omit'});if(!res.ok)throw Error('Data service returned '+res.status);return await res.json()}finally{clearTimeout(timer)}}
 class ProviderRegistry{
  constructor(storage={get:safeGet,set:safeSet}){this.providers=new Map();this.storage=storage}
  register(spec){if(!spec.id||!spec.label||typeof spec.normalize!=='function')throw Error('Invalid provider');if(this.providers.has(spec.id))throw Error('Provider already exists');this.providers.set(spec.id,spec);return this}
  clean(spec,raw){const seen=new Set(),out=[];for(const row of Array.isArray(raw)?raw:[]){let v;try{v=spec.normalize(row)}catch{continue}if(!v||!v.id||seen.has(v.id))continue;seen.add(v.id);out.push(v)}return out}
  snapshot(id){const p=this.providers.get(id);if(!p)throw Error('Unknown source');return {provider:id,label:p.label,kind:'snapshot',asOf:p.asOf,items:this.clean(p,p.seed||[]),license:p.license||null}}
  async load(id,{refresh=false,fetcher=global.fetch}={}){
   const p=this.providers.get(id);if(!p)throw Error('Unknown source');if(!p.fetch)return this.snapshot(id);
   const key='ballz-internet-cache-v1:'+id+':'+(p.version||1),cached=this.storage.get(key);
   const cacheItems=this.clean(p,cached?.raw),valid=cacheItems.length>=(p.minItems||5);
   if(!refresh&&valid&&Date.now()-cached.fetchedAt<(p.ttl||900000))return {provider:id,label:p.label,kind:'cached',asOf:new Date(cached.fetchedAt).toISOString(),items:cacheItems,license:p.license||null};
   try{const raw=await p.fetch(fetcher),items=this.clean(p,raw);if(items.length<(p.minItems||5))throw Error('Not enough suitable records');const fetchedAt=Date.now();this.storage.set(key,{fetchedAt,raw});return {provider:id,label:p.label,kind:'live',asOf:new Date(fetchedAt).toISOString(),items,license:p.license||null};}
   catch(e){if(valid)return {provider:id,label:p.label,kind:'stale',asOf:new Date(cached.fetchedAt).toISOString(),items:cacheItems,license:p.license||null,error:String(e.message)};throw Error('Could not load '+p.label+'. '+String(e.message))}
  }
 }
 function scoreGuess(guess,actual){if(!Number.isFinite(guess)||!Number.isFinite(actual)||guess<0||actual<=0)return 0;return Math.max(0,Math.round(1000*(1-Math.abs(guess-actual)/actual)))}
 class ConnectedSession{
  constructor(rounds,names){if(!rounds.length||names.length<1||names.length>4)throw Error('Invalid game session');this.rounds=rounds;this.players=names.map(name=>({name,score:0}));this.index=0;this.turn=0;this.answers=[];this.history=[];this.state='answer'}
  get current(){return this.rounds[this.index]}
  get player(){return this.players[this.turn]}
  submit(answer,evaluate){if(this.state!=='answer')return null;const result=evaluate(this.current,answer);if(!result||!Number.isFinite(result.points))return null;const entry={player:this.turn,answer,...result,points:clamp(Math.round(result.points),0,1000)};this.answers.push(entry);this.players[this.turn].score+=entry.points;
   if(this.turn+1<this.players.length){this.turn++;this.state='pass';return {state:this.state}}
   this.history.push({round:this.current,answers:[...this.answers]});this.state='reveal';return {state:'reveal'};}
  resume(){if(this.state==='pass')this.state='answer';return this.state}
  next(){if(this.state!=='reveal')return this.state;if(++this.index>=this.rounds.length){this.state='finished';return this.state}this.turn=0;this.answers=[];this.state='answer';return this.state}
 }
 // Rotating host/contender round: one player submits a numeric estimate;
 // every other player privately predicts its direction. Results are committed
 // together, so a displayed scoreboard cannot leak correctness mid-round.
 class PredictionSession{
  constructor(rounds,names,{answerValue,scoreEstimate=scoreGuess,scorePrediction=500}={}){
   if(!rounds.length||names.length<2||names.length>4||typeof answerValue!=='function')throw Error('Invalid prediction game');
   this.rounds=rounds;this.players=names.map(name=>({name,score:0}));this.answerValue=answerValue;this.scoreEstimate=scoreEstimate;this.scorePrediction=scorePrediction;this.index=0;this.history=[];this.startRound();
  }
  startRound(){this.estimator=this.index%this.players.length;this.turn=this.estimator;this.estimate=null;this.answers=[];this.state='estimate';}
  get current(){return this.rounds[this.index]}
  get player(){return this.players[this.turn]}
  submitEstimate(value){
   if(this.state!=='estimate'||!Number.isFinite(value)||value<0)return false;
   this.estimate=Math.round(value);this.turn=(this.estimator+1)%this.players.length;this.state='predict';return true;
  }
  // A not-yet-revealed round can undo its most recent locked action.
  // No score or history has been committed at this point.
  retryPrevious(){
   if(this.state!=='predict')return null;
   if(this.answers.length){const previous=this.answers.pop();this.turn=previous.player;return {player:this.turn,role:'prediction'};}
   this.turn=this.estimator;this.estimate=null;this.state='estimate';return {player:this.turn,role:'estimate'};
  }
  predict(direction){
   if(!['higher','lower'].includes(direction))return false;return this.recordPrediction(direction);
  }
  skipPrediction(){return this.recordPrediction('timeout')}
  recordPrediction(direction){
   if(this.state!=='predict')return false;
   this.answers.push({player:this.turn,direction});
   if(this.answers.length<this.players.length-1){this.turn=(this.turn+1)%this.players.length;return true;}
   const actual=this.answerValue(this.current),correct=actual>this.estimate?'higher':actual<this.estimate?'lower':'exact';
   const estimates={player:this.estimator,role:'estimate',answer:this.estimate,points:Math.round(clamp(this.scoreEstimate(this.estimate,actual),0,1000))};
   const predictions=this.answers.map(a=>({...a,role:'prediction',answer:a.direction,points:a.direction==='timeout'?0:correct==='exact'?Math.round(this.scorePrediction/2):a.direction===correct?this.scorePrediction:0}));
   this.answers=[estimates,...predictions];this.answers.forEach(a=>{this.players[a.player].score+=a.points});
   this.history.push({round:this.current,estimate:this.estimate,actual,correct,answers:[...this.answers]});this.state='reveal';return true;
  }
  next(){if(this.state!=='reveal')return this.state;if(++this.index>=this.rounds.length){this.state='finished';return this.state}this.startRound();return this.state}
 }
 class MotionInput{
  constructor({Impact,Shake,hz=800,menuShake=false,gameplayPause=false}={}){this.Impact=Impact;this.Shake=Shake;this.menuShake=menuShake;this.gameplayPause=gameplayPause;this.hz=hz;this.enabled=false;this.reset()}
  reset(){this.n=0;this.tapDetector=this.Impact?new this.Impact(this.buttonNavigation?'buttons':'sensitive'):null;this.shakeDetector=this.Shake?new this.Shake():null;this.menuGesture=!this.gameplayPause&&this.menuShake&&this.Shake&&global.BallZMenuMotion?new global.BallZMenuMotion.WakeGesture(this.Shake,global.BallZMenuMotion.MENU_SELECT):null;let menu=global.BallZMenuMotion;if(this.gameplayPause&&!menu&&typeof module==='object'&&module.exports){try{menu=require('./console-controls/motion-menu-core.js')}catch{menu=require('../../console-controls/motion-menu-core.js')}}this.bluePause=this.gameplayPause&&menu?.BluePauseGesture?new menu.BluePauseGesture(this.Impact):null;this.deferredBlue=[];this.pending=null;this.events=[];this.twist=0;this.lastEvent=-Infinity;this.low=0;this.twistAngle=0;this.rawTwist=0;this.lastSpeed=0;this.dialTime=0;this.dialDirection=0;this.dialAxis=1}
  setGameplayPause(enabled){enabled=!!enabled;if(enabled!==this.gameplayPause){this.gameplayPause=enabled;this.reset();}}
  start(){this.reset();this.enabled=true}
  stop(){this.enabled=false;this.reset()}
  push(a,g,dt=1/this.hz,priceDial=false){
   if(!this.enabled)return;if(!a.every(Number.isFinite)||!g.every(Number.isFinite)){this.enabled=false;this.events.push({type:'signalLost'});return}
   const n=++this.n,sp=Math.hypot(...g),gs=Math.hypot(...a)/9.81;this.lastSpeed=sp;
   // A hard smack can leave the ball weightless for a moment. That recoil is
   // part of the tap, so only a longer float cancels it.
   const recoil=this.pending&&n-this.pending.at<.4*this.hz;
   if(gs<.35){if(++this.low>=(recoil?.30:.12)*this.hz){this.enabled=false;this.events.push({type:'flight'});return}}else this.low=0;
   if(this.bluePause){
    if(this.bluePause.push(a,g,dt)?.pause){
     // Neither blue tap may reach a shot/answer/dial when the pair pauses.
     this.pending=null;this.deferredBlue=[];this.events=[];this.twist=this.rawTwist=0;this.dialTime=0;this.lastEvent=n;this.events.push({type:'pause'});return;
    }
    if(!this.bluePause.waiting&&this.deferredBlue.length){this.events.push(...this.deferredBlue);this.deferredBlue=[];}
   }
   if(this.buttonNavigation){
    // ButtonNavigation owns shake and toss qualification; do not turn a
    // firm but brief tap into a generic shake or delay it by 320ms.
    const hit=this.tapDetector?.push(a,g);
    if(hit){const event={type:'tap',color:hit.color,force:hit.force};if(hit.color==='blue'&&this.bluePause?.waiting)this.deferredBlue.push(event);else this.events.push(event);}
    return;
   }
   // The active Price dial and the other games' explicit pole dials opt in.
   // Coherent rotation may create lateral acceleration and a weak shake
   // candidate; real taps, qualified shakes and flight still win.
   let axis=1;
   if(priceDial===true){
    // Prefer the pole axis when comparable. Lock the dominant signed axis
    // through each coherent twist, so a diagonal wrist turn still dials.
    axis=this.dialTime>0&&Math.abs(g[this.dialAxis])>=sp*.48?this.dialAxis:
     Math.abs(g[1])>=Math.max(Math.abs(g[0]),Math.abs(g[2]))*.8?1:Math.abs(g[0])>=Math.abs(g[2])?0:2;
   }
   const y=g[axis],direction=Math.sign(y),dominance=Math.abs(y)/Math.max(sp,.001);
   const dialCandidate=priceDial&&Math.abs(y)>.32&&dominance>=(priceDial===true?.48:.72)&&gs>=.5;
   this.dialTime=dialCandidate?(this.dialDirection===direction&&this.dialAxis===axis?this.dialTime+dt:dt):0;
   this.dialAxis=axis;this.dialDirection=dialCandidate?direction:0;
   const turning=this.dialTime>=.055;
   const menu=this.menuGesture?.push(a,g,dt,[0,0,1]);if(!this.gameplayPause&&!this.menuGesture)this.shakeDetector?.push(a);if(!this.gameplayPause&&(menu?.wake||this.shakeDetector?.episodes.length)){this.shakeDetector?.episodes.pop();this.pending=null;this.twist=0;this.dialTime=0;if(n-this.lastEvent>.45*this.hz){this.events.push({type:'shake'});this.lastEvent=n}return}
   const hit=this.tapDetector?.push(a,g);// The first hit is the one they meant; a catch or bounce after it is not.
   if(hit&&!this.pending&&n-this.lastEvent>.32*this.hz){this.pending={at:n,color:hit.color};this.twist=0}
   if(this.pending){
    this.dialTime=0;
    // An unqualified shake candidate can include the first impulse of a
    // genuine tap. Wait for it to clear instead of discarding that tap.
    if(this.menuGesture?.group?.qualified){this.pending=null;return}
    if(n-this.pending.at>.32*this.hz&&(!this.menuGesture?.group||n-this.pending.at>.50*this.hz)&&!(this.pending.color==='blue'&&this.bluePause?.waiting)){this.events.push({type:'tap',color:this.pending.color});this.lastEvent=n;this.pending=null}return
   }
   const group=this.menuGesture?.group;
   if(group&&(!turning||group.qualified))return;
   if(n-this.lastEvent<.24*this.hz)return;
   // Preserve the original immediate pole-axis sensitivity in a normal
   // held grip. Only the more ambiguous alternate-axis or high-g motion
   // needs the sustained dial qualification before influencing the value.
   if(priceDial===true){if(!turning&&!(axis===1&&gs>=.7&&gs<=1.3&&dominance>.72))return;}
   else if(gs<.7||(gs>1.3&&!(priceDial==='pole'&&turning)))return;
   if(Math.abs(y)>.32&&dominance>(priceDial===true?.47:.72)){const rev=-y*dt/(2*Math.PI);const speedScale=clamp(2+Math.abs(y)*2.8,2.5,18);this.twist+=rev*speedScale;this.rawTwist+=rev;this.twistAngle+=rev;}
  }
  drain(){const out={events:this.events.splice(0),twist:this.twist,rawTwist:this.rawTwist,angle:this.twistAngle,speed:this.lastSpeed};this.twist=this.rawTwist=0;return out}
 }
 const api={ProviderRegistry,ConnectedSession,PredictionSession,MotionInput,shuffled,dayKey,jsonFetch,scoreGuess,safeGet,safeSet,clamp};global.BallZInternet=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
