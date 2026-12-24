/* Short, original BallZ menu cues. A private Web Audio graph; never touches
   game audio, Bluetooth, motion processing, or the router. */
(function(root,factory){
 const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BallZMenuSound=api;
})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 'use strict';
 // [wave, start Hz, end Hz, delay, duration, peak gain, optional pan, optional attack]. A quiet high
 // overtone makes the low clicks intelligible on small TV/laptop speakers.
 const CUES=Object.freeze({
  left:[['sine',460,315,0,.064,.070],['triangle',910,615,0,.031,.013]],
  right:[['sine',465,620,0,.064,.070],['triangle',930,1220,0,.032,.012]],
  move:[['sine',440,520,0,.064,.064],['triangle',880,1040,0,.030,.012]],
  confirm:[['sine',523,659,0,.12,.066],['sine',784,880,.058,.14,.055],['triangle',1046,1318,.006,.037,.009]],
  back:[['sine',440,294,0,.107,.067],['triangle',660,440,0,.044,.014]],
  wake:[['sine',330,494,0,.100,.048],['sine',659,784,.067,.15,.047],['triangle',990,1320,.088,.052,.009]],
  // BallZ's original 1.7-second sonic logo: a soft rising charge,
  // three bright notes, then a wide D-major add9 landing and glassy tail.
  // Optional per-voice stereo positions/attack shape are for this cue only.
  power:[
   ['sine',110,146.83,0,.56,.050,0,.10],
   ['sine',220,293.66,0,.58,.022,-.24,.13],
   ['triangle',293.66,293.66,.14,.40,.034,-.25,.025],
   ['sine',440,440,.30,.40,.038,.25,.024],
   ['triangle',554.37,554.37,.46,.34,.025,-.18,.022],
   ['sine',587.33,587.33,.64,1.04,.054,0,.033],
   ['sine',146.83,146.83,.64,.92,.045,0,.065],
   ['sine',293.66,293.66,.64,.94,.026,-.38,.075],
   ['sine',369.99,369.99,.68,.83,.025,.38,.060],
   ['sine',440,440,.67,.92,.023,.23,.055],
   ['sine',659.25,659.25,.76,.80,.016,-.25,.034],
   ['triangle',1174.66,1174.66,.66,.37,.014,.16,.013],
   ['sine',880,880,.86,.55,.010,-.44,.026],
   ['sine',1174.66,1174.66,1.02,.55,.008,.44,.018]
  ],
  open:[['sine',440,587,0,.086,.052],['triangle',880,1174,0,.032,.009]],
  edge:[['sine',215,125,0,.082,.061],['triangle',405,235,0,.043,.014]],
  unavailable:[['sine',330,285,0,.070,.041]],
  success:[['triangle',523.25,523.25,0,.17,.065],['triangle',659.25,659.25,.085,.19,.060],['triangle',783.99,783.99,.17,.27,.055]],
  mistake:[['triangle',349.23,349.23,0,.16,.050],['triangle',261.63,261.63,.095,.25,.045]],
  'trivia-correct':[
   ['triangle',523.25,523.25,0,.19,.064],['sine',1046.5,1046.5,0,.13,.017],
   ['triangle',659.25,659.25,.10,.21,.057],['triangle',783.99,783.99,.20,.25,.055],
   ['sine',1046.5,1046.5,.32,.63,.055],['triangle',783.99,783.99,.32,.46,.023],
   ['sine',1318.51,1318.51,.41,.48,.023],['sine',261.63,261.63,.32,.48,.036]
  ],
  'trivia-wrong':[['triangle',349.23,349.23,0,.16,.050],['triangle',261.63,261.63,.095,.25,.045]],
  'enter-golf':[['sine',392,392,0,.13,.05],['sine',587,587,.085,.16,.045]],
  'enter-price':[['triangle',440,554,0,.083,.045],['sine',659,740,.072,.15,.043]],
  'enter-color':[['sine',523,659,0,.068,.048],['triangle',698,831,.065,.105,.038]],
  'enter-spin':[['sine',277,369,0,.11,.053],['sine',415,554,.085,.14,.042]],
  'enter-twin':[['sine',330,440,0,.11,.048],['sine',494,659,.055,.16,.04]]
 });
 // Verdicts rotate so a long game does not repeat one jingle. Every right
 // answer still climbs and every wrong one still gently falls.
 const T='triangle',S='sine',run=(wave,notes,gap,len,last,peak)=>notes.map((f,i)=>[wave,f,f,i*gap,i===notes.length-1?last:len,peak]);
 const TAKES={
  'trivia-correct':[CUES['trivia-correct'],
   [...run(T,[587.33,739.99,880],.09,.17,.24,.058),[S,1174.66,1174.66,.28,.6,.052],[T,880,880,.28,.42,.022]],
   [...run(S,[783.99,987.77,1174.66,1567.98],.075,.14,.6,.05),[T,783.99,783.99,.23,.4,.022]],
   [[T,523.25,523.25,0,.12,.06],[T,523.25,523.25,.12,.10,.05],[T,783.99,783.99,.22,.2,.058],[S,1046.5,1046.5,.36,.6,.055],[S,1318.51,1318.51,.36,.5,.024]],
   [...run(T,[698.46,880,1046.5,1396.91],.085,.16,.55,.052),[S,349.23,349.23,.26,.45,.034]],
   [[S,440,659.25,0,.2,.05],[S,659.25,987.77,.14,.2,.05],[S,1318.51,1318.51,.30,.62,.05],[T,987.77,987.77,.30,.44,.024]]],
  'trivia-wrong':[CUES['trivia-wrong'],
   [[T,392,392,0,.14,.048],[T,311.13,311.13,.1,.26,.044]],
   [[S,330,220,0,.28,.05]],
   [[T,293.66,293.66,0,.11,.048],[T,293.66,293.66,.12,.10,.04],[T,220,220,.23,.24,.044]],
   [[S,370,349,0,.14,.046],[S,277,247,.11,.26,.046]],
   [[T,440,415,0,.1,.044],[T,349.23,330,.09,.1,.044],[T,277.18,262,.18,.24,.044]]],
  success:[CUES.success,run(T,[587.33,739.99,880],.08,.16,.27,.058),[[T,659.25,659.25,0,.12,.06],[T,987.77,987.77,.1,.3,.056]],run(S,[698.46,880,1046.5],.075,.15,.3,.058),run(T,[523.25,783.99,1046.5],.085,.15,.3,.056)],
  mistake:[CUES.mistake,[[T,392,392,0,.14,.048],[T,293.66,293.66,.1,.24,.044]],[[S,311,208,0,.26,.048]],[[T,329.63,311,0,.13,.046],[T,246.94,233,.1,.25,.044]]]
 };
 const order={};
 function takeOf(kind){
  const list=TAKES[kind];if(!list)return CUES[kind];
  const o=order[kind]||={left:[],last:-1};
  if(!o.left.length){o.left=list.map((_,i)=>i);for(let i=o.left.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o.left[i],o.left[j]]=[o.left[j],o.left[i]]}if(o.left.at(-1)===o.last)o.left.unshift(o.left.pop())}
  return list[o.last=o.left.pop()];
 }
 function create({AudioContext,now=()=>performance.now(),enabled=()=>true,audible=()=>true,activated=()=>true}={}){
  let context=null,last=-Infinity,pending=null,resuming=null;const voices=new Set();
  function allowed(){return enabled()&&audible();}
  function ensure(allowAuto=false){
   if(!allowed()||!AudioContext)return null;
   if(!context&&(activated()||allowAuto)){try{context=new AudioContext({latencyHint:'interactive'});}catch{return null;}}
   return context;
  }
  function emit(kind){
   if(!allowed()||!context||context.state!=='running'||kind!=='power'&&kind!=='trivia-correct'&&now()-last<45)return false;
   last=now();const t=context.currentTime+.004;
   try{
    for(const [wave,from,to,delay,length,peak,panPosition,attack=.006] of takeOf(kind)){
     const at=t+delay,o=context.createOscillator(),g=context.createGain();
     o.type=wave;o.frequency.setValueAtTime(from,at);o.frequency.exponentialRampToValueAtTime(to,at+length*.78);
     g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(peak,at+attack);
     if(kind==='power')g.gain.exponentialRampToValueAtTime(peak*.42,at+length*.58);
     g.gain.exponentialRampToValueAtTime(.0001,at+length);
     const side=panPosition??(kind==='left'?-.32:kind==='right'?.32:0);
     const pan=side&&context.createStereoPanner?.();o.connect(g);
     if(pan){pan.pan.value=side;g.connect(pan);pan.connect(context.destination);}else g.connect(context.destination);
     voices.add(o);o.onended=()=>{voices.delete(o);try{o.disconnect();g.disconnect();pan?.disconnect?.();}catch{}};
     o.start(at);o.stop(at+length+.006);
    }
    return true;
   }catch{return false;}
  }
  function unlock(){
   const c=ensure();if(!c)return false;
   if(c.state==='running')return true;
   if(c.state==='closed'){context=null;return false;}
   // An actual user event calls unlock before a click. On slow devices,
   // play only the most recent still-relevant pending cue after resume.
   if(!resuming){try{
    resuming=Promise.resolve(c.resume()).then(()=>{
     resuming=null;const cue=pending;pending=null;if(cue&&now()-cue.at<=220)emit(cue.kind);
    }).catch(()=>{resuming=null;pending=null;});
   }catch{resuming=null;pending=null;}}
   return false;
  }
  function play(kind='move'){
   if(kind===true)kind='confirm';if(!Object.hasOwn(CUES,kind))kind='move';
   if(!allowed())return false;
   const c=ensure(kind==='power');if(!c)return false;
   if(c.state==='running')return emit(kind);
   pending={kind,at:now()};unlock();return false;
  }
  function silence(){pending=null;for(const voice of voices){try{voice.stop(context.currentTime+.008);}catch{}}voices.clear();}
  return {play,unlock,silence};
 }
 return {create,CUES,TAKES};
});
