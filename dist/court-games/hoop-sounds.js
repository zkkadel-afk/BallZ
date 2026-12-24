/* Ten original rim hits and five backboard hits, synthesized as ringing
   metal, bolts and glass. A shuffled bag plays all of a kind before any
   returns, and never the same one twice in a row. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZHoopSounds=api})(globalThis,function(){
'use strict';
// ring: [Hz, seconds, level, delay?, bend?]   knock: [Hz, Q, seconds, level, delay?]
const RIM=[
 {name:'clank',gain:1,ring:[[523,.26,.5],[1187,.20,.34],[1968,.13,.2]],knock:[[1900,1.6,.05,.5]]},
 {name:'dull thunk',gain:1.25,ring:[[196,.14,.8],[317,.10,.4]],knock:[[480,1,.07,.7]]},
 {name:'high ping',gain:.72,ring:[[1420,.42,.42],[2635,.30,.22],[3910,.16,.1]],knock:[[4200,2,.025,.4]]},
 {name:'double rattle',gain:1.2,ring:[[610,.09,.5],[1370,.07,.3],[655,.16,.42,.085],[1490,.12,.26,.085]],knock:[[1500,1.4,.035,.5],[1700,1.4,.04,.4,.085]]},
 {name:'deep gong',gain:1.05,ring:[[147,.55,.55],[352,.46,.45],[571,.34,.26],[893,.2,.12]],knock:[[320,.9,.05,.5]]},
 {name:'spring twang',gain:.95,ring:[[262,.38,.5,0,.86],[540,.32,.4,0,.9],[1105,.2,.22,0,.93]],knock:[[2300,2.5,.03,.4]]},
 {name:'soft graze',gain:1.5,ring:[[840,.10,.14]],knock:[[2700,.7,.16,.6],[1200,.8,.10,.35,.03]]},
 {name:'bracket clunk',gain:1.15,ring:[[233,.11,.6],[415,.16,.5,.018],[733,.10,.3,.018]],knock:[[900,1.2,.05,.65],[380,1,.07,.4,.02]]},
 {name:'bright ring',gain:.8,ring:[[784,.62,.4],[793,.60,.3],[1661,.44,.24],[2790,.26,.12]],knock:[[3000,1.8,.03,.4]]},
 {name:'loose bolts',gain:1.7,ring:[[930,.05,.42],[1210,.05,.34,.055],[1010,.05,.28,.10],[1330,.07,.22,.138]],knock:[[2200,2,.025,.5],[2600,2,.025,.4,.055],[2300,2,.02,.32,.10],[2800,2,.02,.24,.138]]}
];
const BOARD=[
 {name:'glass thud',gain:1.1,ring:[[172,.17,.8,0,.6],[388,.10,.3]],knock:[[900,1,.09,.5]]},
 {name:'glass knock',gain:1,ring:[[268,.12,.6,0,.75],[1240,.09,.22]],knock:[[1600,1.3,.05,.6]]},
 {name:'frame rattle',gain:.95,ring:[[205,.13,.6,0,.7],[690,.07,.25,.06],[720,.07,.18,.11]],knock:[[700,.9,.08,.55],[2100,2,.03,.3,.06],[2300,2,.03,.2,.11]]},
 {name:'deep boom',gain:1.15,ring:[[108,.28,.9,0,.7],[216,.18,.4]],knock:[[420,.8,.10,.6]]},
 {name:'clear tap',gain:.85,ring:[[452,.15,.5],[1810,.18,.24],[3020,.10,.1]],knock:[[3300,1.8,.03,.45]]}
];
function bag(list,random=Math.random){
 let left=[],last=null;
 return ()=>{if(!left.length){left=list.slice();for(let i=left.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[left[i],left[j]]=[left[j],left[i]]}if(left.length>1&&left.at(-1)===last)left.unshift(left.pop())}return last=left.pop()};
}
function play(a,out,noise,hit,power=1,pitch=1,at=a.currentTime+.005){
 const level=.30*hit.gain*power,clean=(n,g,f)=>{n.onended=()=>{n.disconnect();f?.disconnect();g.disconnect()}};
 for(const [hz,len,vol,delay=0,bend=1] of hit.ring){
  // Harder hits ring a little longer.
  const o=a.createOscillator(),g=a.createGain(),t=at+delay,d=len*(.7+.5*power);o.type='sine';o.frequency.setValueAtTime(hz*pitch,t);if(bend!==1)o.frequency.exponentialRampToValueAtTime(hz*pitch*bend,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*vol),t+.003);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.01);clean(o,g)}
 for(const [hz,q,len,vol,delay=0] of hit.knock){
  const n=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=at+delay;n.buffer=noise;f.type='bandpass';f.frequency.value=hz*pitch;f.Q.value=q;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*vol*1.5),t+.002);g.gain.exponentialRampToValueAtTime(.0001,t+len);n.connect(f);f.connect(g);g.connect(out);n.start(t,Math.random()*.4);n.stop(t+len+.01);clean(n,g,f)}
}
return {RIM,BOARD,bag,play};
});
