/* BallZ sound kit: original synthesized hits shared by every game. Each
   repeated moment has a family of takes. A shuffled bag plays every take
   before any returns and never the same one twice in a row. Signals that
   players learn by ear (countdowns, menus) deliberately stay constant. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZSoundKit=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// ring: [Hz, seconds, level, delay?, bend?, attack?]
// knock: filtered noise [Hz, Q, seconds, level, delay?, attack?, sweep-to Hz?]
const take=(name,gain,ring=[],knock=[])=>({name,gain,ring,knock});
const FAMILIES={
 // Bowling: hard maple pins, from one clean clack to a rolling scatter.
 pins:[
  take('clean clack',1,[[880,.05,.4],[1510,.04,.3],[410,.07,.35]],[[2100,1.2,.03,.7]]),
  take('deep crash',1.2,[[190,.16,.7,0,.7],[610,.07,.35],[930,.06,.25,.03]],[[900,.7,.13,.8],[1900,1,.06,.4,.05]]),
  take('double crack',1.05,[[960,.04,.4],[1240,.04,.36,.06],[380,.06,.3]],[[2400,1.3,.025,.7],[2000,1.3,.03,.6,.06]]),
  take('scatter',1.05,[[790,.04,.36],[1130,.04,.3,.05],[870,.04,.26,.10],[1330,.04,.2,.16]],[[1800,1.1,.03,.6],[2300,1.4,.025,.45,.05],[1700,1.4,.025,.38,.10],[2600,1.4,.02,.3,.16]]),
  take('hollow knock',1.1,[[520,.09,.55],[1040,.05,.25]],[[1300,1.4,.04,.5]]),
  take('bright snap',.95,[[1490,.05,.4],[2280,.03,.24],[560,.05,.3]],[[3300,1.2,.025,.7]]),
  take('tumbling pins',1.1,[[660,.05,.4],[480,.06,.34,.08],[740,.05,.26,.19],[540,.06,.2,.27]],[[1500,1,.04,.6],[1200,1.2,.035,.42,.08],[1700,1.3,.03,.3,.19],[1300,1.3,.03,.22,.27]]),
  take('heavy slam',1.3,[[118,.2,.9,0,.6],[430,.08,.35]],[[700,.7,.12,.8],[2500,1,.035,.4]]),
  take('ricochet',1,[[1120,.05,.4],[1370,.05,.24,.12,.92]],[[2700,1.6,.025,.6],[2900,2,.02,.35,.12]]),
  take('woody rattle',1.7,[[700,.03,.34],[760,.03,.3,.04],[690,.03,.26,.08],[800,.03,.2,.12],[720,.03,.14,.16]],[[1600,1.5,.02,.5],[1700,1.5,.02,.42,.04],[1550,1.5,.02,.34,.08],[1800,1.5,.02,.26,.12]])
 ],
 gutter:[
  take('channel drop',1,[[155,.2,.6,0,.68]],[[245,.8,.16,.8]]),
  take('hollow clunk',1.1,[[330,.22,.55],[118,.12,.5,0,.75],[512,.12,.2]],[[620,1.4,.05,.5]]),
  take('plastic rumble',1.1,[[92,.28,.6,0,.8]],[[180,.7,.32,.8,0,.03]]),
  take('sad thud',1.1,[[134,.13,.7,0,.55],[104,.16,.4,.12,.6]],[[300,.9,.08,.6]])
 ],
 strike:[
  take('rising chord',.8,[[392,.46,.5],[523,.46,.5,.087],[659,.46,.5,.174],[784,.46,.5,.261],[1047,.5,.5,.348]],[[1050,.5,.9,.3,.1,.2]]),
  take('trumpet leap',.8,[[523,.16,.5],[523,.12,.4,.13],[784,.3,.55,.25],[1047,.6,.5,.42],[1319,.5,.24,.42]],[[1300,.5,.9,.28,.3,.2]]),
  take('bell cascade',.75,[[1568,.3,.36],[1319,.3,.36,.08],[1047,.3,.4,.16],[1319,.3,.36,.24],[1568,.3,.4,.32],[2093,.7,.4,.40]],[[2400,.6,.7,.2,.25,.2]]),
  take('arcade jackpot',.75,[[659,.09,.45],[784,.09,.45,.07],[988,.09,.45,.14],[1319,.09,.45,.21],[988,.09,.4,.28],[1319,.5,.5,.35],[1661,.45,.24,.35]],[[1500,.5,.8,.25,.3,.2]]),
  take('big finish',.85,[[262,.5,.5],[392,.5,.4],[659,.14,.45,.12],[784,.14,.45,.24],[1047,.7,.5,.36],[784,.6,.25,.36]],[[800,.5,1,.35,.2,.3]])
 ],
 spare:[
  take('three up',.8,[[440,.3,.55],[587,.3,.55,.087],[740,.32,.55,.174]]),
  take('neat pair',.8,[[523,.18,.5],[784,.42,.55,.12],[1047,.3,.18,.12]]),
  take('tidy turn',.8,[[587,.14,.5],[494,.14,.4,.09],[784,.38,.55,.18]]),
  take('soft bells',.75,[[880,.35,.45],[1109,.35,.4,.1],[1319,.45,.4,.2]])
 ],
 // Racing: pickups sparkle, boosts rush, bumps bounce.
 star:[
  take('twinkle',.62,[[1047,.12,.5],[1568,.26,.5,.07],[3136,.14,.12,.07]]),
  take('glass star',.6,[[1319,.3,.45],[1976,.26,.34,.05],[2637,.2,.2,.10]]),
  take('coin flip',.6,[[988,.07,.5],[1319,.34,.55,.07]]),
  take('music box',.62,[[1175,.16,.45],[1480,.16,.4,.06],[1760,.3,.42,.12]]),
  take('sparkle run',.58,[[1047,.07,.4],[1319,.07,.4,.045],[1568,.07,.4,.09],[2093,.26,.42,.135]]),
  take('chime drop',.6,[[1760,.1,.4],[1319,.12,.4,.07],[2093,.3,.42,.14]]),
  take('bubble pop',.7,[[620,.09,.55,0,1.9],[1240,.2,.4,.08]],[[3000,2,.02,.25]]),
  take('silver ping',.6,[[2093,.32,.42],[2110,.3,.25],[1047,.1,.25]])
 ],
 boost:[
  take('jet rush',.85,[[210,.34,.45,0,2.4]],[[700,.6,.42,.7,0,.05,3400]]),
  take('turbo whistle',.7,[[520,.30,.4,0,2.2],[1040,.22,.14,.05,2]],[[1800,.8,.34,.45,0,.04,4200]]),
  take('spring launch',.8,[[180,.16,.6,0,2.6],[440,.24,.4,.10,1.7]],[[1200,.7,.26,.5,.05,.03,2800]]),
  take('rocket kick',1,[[88,.30,.8,0,1.7]],[[400,.6,.45,.8,0,.01,1800]]),
  take('power chord',.65,[[294,.3,.45],[440,.3,.4,.03],[587,.36,.42,.06]],[[1500,.6,.3,.4,0,.03,3000]]),
  take('zip',1.1,[[640,.14,.45,0,2.8]],[[2600,.9,.18,.6,0,.02,5200]]),
  take('wind tunnel',.95,[],[[500,.7,.5,.8,0,.09,2400],[2200,.6,.36,.3,.08,.05]]),
  take('double pump',.8,[[240,.11,.5,0,1.8],[320,.24,.55,.12,1.9]],[[900,.7,.10,.5,0,.01,1800],[1200,.7,.28,.6,.12,.02,3200]])
 ],
 corner:[
  take('smooth lift',.65,[[587,.12,.5],[784,.26,.5,.07]]),
  take('soft glide',.65,[[494,.24,.5,0,1.5],[988,.16,.14,.05]]),
  take('two tap',.65,[[659,.08,.5],[659,.08,.4,.07],[988,.22,.45,.14]]),
  take('warm bell',.62,[[523,.34,.5],[1319,.2,.2]]),
  take('light step',.65,[[698,.10,.45],[880,.10,.45,.06],[1047,.2,.42,.12]]),
  take('tire chirp',.75,[[784,.18,.35,.06]],[[2800,3,.09,.6,0,.01,3600]])
 ],
 bump:[
  take('rubber boing',.9,[[150,.26,.7,0,1.7],[300,.16,.25,0,1.7]]),
  take('soft bonk',1,[[196,.14,.8,0,.6]],[[500,1,.05,.5]]),
  take('spring wobble',.85,[[260,.09,.55,0,1.5],[330,.09,.45,.08,.7],[260,.16,.35,.16,1.4]]),
  take('tire stack',1.1,[[120,.13,.8,0,.6]],[[320,.8,.09,.7]]),
  take('cartoon bounce',.85,[[220,.12,.6,0,2],[290,.12,.4,.12,1.7],[360,.10,.25,.22,1.5]]),
  take('fender knock',.95,[[340,.09,.5],[820,.06,.25]],[[1300,1.3,.04,.6]]),
  take('barrel thump',1.05,[[98,.16,.7,0,.7],[392,.34,.4],[611,.2,.2]],[[260,.8,.08,.5]]),
  take('squeaky bump',.8,[[680,.10,.3,.03,1.4],[165,.12,.7,0,.6]],[[600,1,.04,.4]])
 ],
 pass:[
  take('quick two',.6,[[660,.09,.5],[880,.22,.5,.075]]),
  take('overtake',.6,[[587,.08,.45],[740,.08,.45,.06],[988,.24,.48,.12]]),
  take('slide by',.65,[[520,.2,.45,0,1.6]],[[1500,.7,.24,.45,0,.05,700]]),
  take('high five',.65,[[784,.24,.45,.03],[1175,.2,.3,.03]],[[2200,1,.03,.6]])
 ],
 shift:[
  take('gear clunk',.5,[[180,.06,.6,0,.8]],[[700,1.4,.03,.5]]),
  take('click up',.45,[[240,.05,.5,0,1.2]],[[1500,2,.02,.5]]),
  take('solid shift',.7,[[120,.14,.8,0,.6],[360,.06,.25,.05]],[[450,1.2,.04,.5]]),
  take('snick',.9,[[310,.04,.4]],[[2300,2,.02,.6],[1200,2,.02,.35,.03]])
 ]
};
function bag(list,random=Math.random){
 let left=[],last=null;
 return ()=>{if(!left.length){left=list.slice();for(let i=left.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[left[i],left[j]]=[left[j],left[i]]}if(left.length>1&&left.at(-1)===last)left.unshift(left.pop())}return last=left.pop()};
}
const bags={};
const next=family=>FAMILIES[family]?(bags[family]||=bag(FAMILIES[family]))():null;
const noises=new WeakMap();
function noiseFor(a){let n=noises.get(a);if(!n){n=a.createBuffer(1,Math.round(a.sampleRate*1.5),a.sampleRate);const d=n.getChannelData(0);let x=5;for(let i=0;i<d.length;i++){x=(x*16807)%2147483647;d[i]=x/1073741823.5-1}noises.set(a,n)}return n}
// started(node) lets a game keep its own list of sounding voices to silence.
function play(a,out,noise,hit,power=1,pitch=1,at=a.currentTime+.005,started){
 if(!hit)return;
 const level=.30*hit.gain*power,clean=(n,g,f)=>{started?.(n);n.addEventListener?.('ended',()=>{n.disconnect();f?.disconnect();g.disconnect()},{once:true})};
 for(const [hz,len,vol,delay=0,bend=1,attack=.003] of hit.ring){
  // Harder hits ring a little longer.
  const o=a.createOscillator(),g=a.createGain(),t=at+delay,d=len*(.7+.5*power);o.type='sine';o.frequency.setValueAtTime(hz*pitch,t);if(bend!==1)o.frequency.exponentialRampToValueAtTime(hz*pitch*bend,t+d);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*vol),t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+Math.max(d,attack+.01));o.connect(g);g.connect(out);clean(o,g);o.start(t);o.stop(t+Math.max(d,attack+.01)+.01)}
 for(const [hz,q,len,vol,delay=0,attack=.002,sweep] of hit.knock){
  const n=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),t=at+delay;n.buffer=noise||noiseFor(a);f.type='bandpass';f.frequency.setValueAtTime(hz*pitch,t);if(sweep)f.frequency.exponentialRampToValueAtTime(sweep*pitch,t+len);f.Q.value=q;
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,level*vol*1.5),t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+len);n.connect(f);f.connect(g);g.connect(out);clean(n,g,f);n.start(t,Math.random()*.3);n.stop(t+len+.01)}
}
return {FAMILIES,bag,next,play};
});
