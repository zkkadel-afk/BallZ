/* BallZ's recorded adventure host. Prerecorded clips are local, level-matched,
   and never overlap. A standalone build without a pack can select a high-quality
   system voice; the official pack never falls back to a different speaker.
   One fresh pending cue at most; no mic or runtime TTS API request. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 root.BallZVoice=api.mount(root,document);
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const normalize=text=>String(text||'').trim().replace(/\s+/g,' ').replace(/[.!?]+$/,'').toLowerCase();
 // Site-wide family voice policy. Keep instructions tied to the game or
 // named controller; never play a suggestive or ambiguous standalone cue.
 const RETIRED=Object.freeze([
  'hold the ball steady to keep going','keep going','so close','a little more power','a little less power',
  "let's see what you've got","you've got this",'great job','perfect','hold steady',
  'hold your ball in both hands','keep your ball steady'
 ]);
 const SAFE_REPLACEMENTS=Object.freeze({
  'hold the ball steady to keep going':'Keep Ball2 steady in your hands.',
  'hold steady':'Keep Ball2 steady in your hands.',
  'hold your ball in both hands':'Keep Ball2 steady in your hands.',
  'keep your ball steady':'Keep Ball2 steady in your hands.',
  'great job':'Well played.',
  'perfect':'Well played.',
  "let's see what you've got":'New challenge.'
 });
 function familyCue(words){
  const key=normalize(words).replace(/[’‘]/g,"'");
  if(Object.hasOwn(SAFE_REPLACEMENTS,key))return SAFE_REPLACEMENTS[key];
  if(RETIRED.includes(key))return '';
  // Reject unreviewed variants too, including future game call sites.
  if(/\b(?:keep (?:it )?going|keep it up|keep doing that|(?:almost|nearly) (?:there|done|finished)|(?:so|really|very|getting) close|right there|just like that|nice and slow|that'?s it|don'?t stop|more power|less power|go harder|go faster|harder|faster and faster|hold it|good (?:boy|girl))\b/i.test(key))return '';
  return String(words||'').trim();
 }
 function voiceScore(voice){
  const lang=String(voice?.lang||'').replace('_','-').toLowerCase();
  if(!/^en(?:-|$)/.test(lang))return -1;
  const name=String(voice.name||''),all=name+' '+String(voice.voiceURI||'');
  // Only explicitly higher-quality voices or known natural speech families.
  // "Default" and legacy compact system voices are not quality guarantees.
  let score=-1;
  if(/\b(natural|neural|premium|enhanced|studio|siri)\b/i.test(all))score=110;
  else if(/google\s+(us|uk|english)/i.test(all))score=86;
  else if(/\b(ava|allison|nicky|joelle|serena)\b/i.test(name)&&!/compact|novelty/i.test(all))score=65;
  if(score<0)return score;
  if(lang==='en-us')score+=16;else if(lang==='en-ca')score+=7;
  if(voice.localService)score+=4;
  return score;
 }
 function chooseVoice(voices=[]){
  return Array.from(voices).filter(v=>voiceScore(v)>=0).sort((a,b)=>voiceScore(b)-voiceScore(a)||String(a.name).localeCompare(String(b.name)))[0]||null;
 }
 function create({synthesis,Utterance,makeAudio,clips=()=>({}),allowNative=()=>true,hidden=()=>false,muted=()=>false,now=()=>Date.now()}={}){
  let active=null,pending=null,selected=null,lastText='',lastAt=-Infinity,lastBusy=false;
  const listeners=new Set(),courtSpoken=new Map();let courtRound=null,courtLastPlay=-Infinity,courtPraise=0,courtGripTaught=false;
  function notify(){
   const busy=!!active;if(busy===lastBusy)return;lastBusy=busy;
   for(const listener of listeners){try{listener(busy)}catch{}}
  }
  function subscribe(listener){listeners.add(listener);try{listener(!!active)}catch{}return()=>listeners.delete(listener);}

  const canPlay=()=>!hidden()&&!muted();
  const valid=p=>{try{return !p.valid||p.valid()}catch{return false}};
  function discard(channel){
   if(!pending||channel&&pending.channel!==channel)return false;
   pending=null;return true;
  }
  function drain(){
   if(active||!pending)return;
   const p=pending;pending=null;
   if(canPlay()&&now()<=p.expiresAt&&valid(p))begin(p);
  }
  function clear(playback){
   if(active!==playback)return;
   active=null;drain();notify();
  }
  // Explicit pause, mute, exit, and route changes may cancel audio. Normal
  // game announcements never call this to replace an in-progress sentence.
  function stop(channel){
   const dropped=discard(channel),p=active;
   if(!p||channel&&p.channel!==channel)return dropped;
   active=null;
   try{
    if(p.audio){p.audio.onended=p.audio.onerror=null;p.audio.pause();}
    else if(p.utterance){p.utterance.onend=p.utterance.onerror=null;synthesis?.cancel();}
   }catch{}
   if(channel)drain();notify();
   return true;
  }
  function getVoice(){
   if(!allowNative()||!synthesis||!Utterance)return null;
   try{
    const voices=synthesis.getVoices?.()||[];
    if(!selected||!voices.some(v=>v.voiceURI===selected.voiceURI&&v.name===selected.name))selected=chooseVoice(voices);
    return selected;
   }catch{return null}
  }
  function native(p){
   if(active!==p||!canPlay()){clear(p);return false;}
   try{
    if(synthesis?.speaking||synthesis?.pending){clear(p);return false;}
    const voice=getVoice();if(!voice){clear(p);return false;}
    const u=new Utterance(p.words);u.voice=voice;u.lang=voice.lang||'en-US';
    u.rate=.98;u.pitch=1;u.volume=p.volume;p.utterance=u;
    u.onend=u.onerror=()=>clear(p);synthesis.speak(u);return true;
   }catch{clear(p);return false;}
  }
  function begin(p){
   if(!canPlay()||!valid(p))return false;
   active=p;p.startedAt=now();notify();
   if(p.path&&makeAudio){
    try{
     const a=makeAudio(p.path);p.audio=a;a.preload='none';a.volume=p.volume;
     const fallback=()=>{if(active!==p||p.audio!==a)return;a.onended=a.onerror=null;try{a.pause();}catch{}p.audio=null;native(p);};
     a.onended=()=>clear(p);a.onerror=fallback;
     Promise.resolve(a.play()).catch(fallback);
     lastText=p.key;lastAt=now();return true;
    }catch{p.audio=null;}
   }
   if(!native(p))return false;
   lastText=p.key;lastAt=now();return true;
  }
  function speak(words,{channel='game',priority=1,replace=false,volume=.64,maxAge,valid:current}={}){
   words=familyCue(words);const key=normalize(words);
   if(!canPlay())return false;
   // New context supersedes older waiting speech, not the current clip.
   // This includes unknown/unrecorded phrases: they cannot cut off speech
   // or allow an outdated queued instruction to play after the screen changes.
   if(replace&&pending?.channel===channel&&pending.key!==key&&priority>=pending.priority)discard(channel);
   if(!key)return false;
   if(active&&now()-active.startedAt>10000)stop(); // recover only a genuinely stalled clip
   if(active?.key===key||pending?.key===key||key===lastText&&now()-lastAt<1800)return false;
   const path=clips()?.[key],recorded=typeof path==='string'&&path&&makeAudio;
   if(!recorded&&!getVoice())return false;
   const ttl=Math.max(0,Math.min(5000,Number.isFinite(maxAge)?maxAge:priority>=3?4500:1400));
   const p={words,key,channel,priority,volume:Math.max(0,Math.min(.8,volume)),path:recorded?path:null,
    audio:null,utterance:null,startedAt:0,expiresAt:now()+ttl,valid:current};
   if(!valid(p))return false;
   if(active){
    // Rapid gameplay chatter is disposable. Only explicit latest-state
    // requests or more important cues wait, in a single expiring slot.
    if(!(priority>active.priority||replace&&active.channel===channel)||pending&&pending.priority>priority)return false;
    pending=p;return true;
   }
   return begin(p);
  }
  // Physical basketball has a fast visual/SFX loop. Give Ryan a deliberately
  // small vocabulary of event-specific recordings. Don't improvise an
  // inaccurate shooting command or narrate every catch, miss, and dribble.
  function courtCue(mode,title,{round,perfectStreak=0,valid:current}={}){
   if(round&&round!==courtRound){
    if(courtRound)stop('court-games');
    courtRound=round;courtSpoken.clear();courtLastPlay=-Infinity;courtPraise=0;
   }
   const key=normalize(title),full=mode==='full';
   let words='',group='',priority=2,maxAge=1000;
   if(key==='time'||key==="time's up"||key==='time’s up'){words="Time's up.";group='clock';priority=4;maxAge=1200;}
   else if(key==='you win'||key==='great game'||key==='tie game'){words=key==='you win'?'You win!':'Well played.';group='finish';priority=3;maxAge=4500;}
   else if(key==='new high score'){words='New high score!';group='finish';priority=3;maxAge=2500;}
   else if(full&&key==='hold still'){words='Keep Ball2 steady in your hands.';group='grip';priority=3;maxAge=1800;}
   else if(full&&perfectStreak>=3&&['perfect','three-pointer','swish','team basket','give & go'].includes(key)){words='On fire!';group='praise';}
   else if(full&&['three-pointer','blocked','steal','team basket','give & go'].includes(key)){words=({'three-pointer':'Three-pointer!','blocked':'Blocked!','steal':'Steal!','team basket':'Team basket!','give & go':'Give and go!'})[key];group='play';}
   else if(key==='perfect'){words='Nice basket!';group='praise';}
   else return false;
   // At most two confirmed play reactions per full match (one for arcade).
   // Ordinary perfect shots still require the original long streak spacing.
   if(group==='praise'||group==='play'){
    if(active||now()-courtLastPlay<12000||courtPraise>=(full?2:1))return false;
    // A second ordinary perfect shot stays quiet; a distinct confirmed
    // sports result or exceptional streak may use the remaining call.
    if(group==='praise'&&courtPraise&&(perfectStreak<3||now()-(courtSpoken.get('praise')??courtLastPlay)<30000))return false;
    if(group==='play'&&courtSpoken.has('play:'+key))return false;
   }else if(courtSpoken.has(group)||group==='grip'&&courtGripTaught)return false;
   const ok=speak(words,{channel:'court-games',priority,replace:priority>=3,volume:.62,maxAge,valid:current});
   if(ok){courtSpoken.set(group==='play'?'play:'+key:group,now());if(group==='grip')courtGripTaught=true;if(['praise','play','grip'].includes(group))courtLastPlay=now();if(group==='praise'||group==='play')courtPraise++;}
   return ok;
  }
  return {speak,stop,discard,subscribe,courtCue,get speaking(){return !!active;},get channel(){return active?.channel||null;},get voice(){return selected?.name||null;}};
 }
 function mount(win,doc){
  const api=create({synthesis:win.speechSynthesis,Utterance:win.SpeechSynthesisUtterance,
   makeAudio:win.Audio?src=>new win.Audio(src):null,clips:()=>win.BallZVoicePack||{},
   allowNative:()=>!win.BallZVoicePack,
   hidden:()=>doc.hidden,muted:()=>!!win.BallZMasterSound?.muted,now:()=>win.performance.now()});
  // Some browsers populate voices asynchronously. Warm the list; only a
  // fresh, still-relevant waiting cue may play when the previous clip ends.
  try{if(!win.BallZVoicePack)win.speechSynthesis?.getVoices?.();}catch{}
  win.BallZMasterSound?.subscribe?.(mute=>{if(mute)api.stop()});
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)api.stop()});
  win.addEventListener('pagehide',()=>api.stop());
  win.addEventListener('hashchange',()=>api.stop());
  return api;
 }
 return {create,mount,chooseVoice,voiceScore,normalize,familyCue,RETIRED};
});
