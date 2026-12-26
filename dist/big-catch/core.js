/* Big Catch: fish, fishing spots and the motion rules for casting, hooking,
   reeling and the fish fight. Pure logic with no DOM, audio or Bluetooth, so
   it runs the same in the page and in tests. Nothing is saved between visits:
   every spot and every fish is open from the start, and the only unlock is in
   the current session (super rare fish wake up after five catches). */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZBigCatchCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const G=9.81;

 const SPOTS=Object.freeze([
  Object.freeze({id:'lake',name:'Sunny Lake',tagline:'Calm water, bright sun',color:'#4cc3ff'}),
  Object.freeze({id:'reef',name:'Coral Reef',tagline:'Tropical ocean colors',color:'#ff8a5c'}),
  Object.freeze({id:'lagoon',name:'Moonlight Lagoon',tagline:'Glowing fish at night',color:'#a98bff'})
 ]);
 const SPOT_IDS=SPOTS.map(s=>s.id);
 const SUPER_RARE_AFTER=5;

 // [name, rarity, shape, [body, belly, fin, accent], pattern, minInches, maxInches]
 // rarity: common | uncommon | rare | super (super rare: only after five catches)
 const RAW={
  lake:[
   ['Bluegill','common','round',['#3f7fc4','#ffb04a','#2c5d96','#1c3f6e'],'bands',5,9],
   ['Pumpkinseed','common','round',['#e8a23a','#ffd36b','#3aa7a0','#2f7e8f'],'spots',4,8],
   ['Yellow Perch','common','classic',['#f2c53d','#fff0a8','#f08a2b','#4c6b2a'],'bands',6,12],
   ['Crappie','common','round',['#b9c6cf','#eef3f6','#8a9aa6','#2e3d48'],'spots',7,13],
   ['Minnow','common','classic',['#a9c3c9','#eef6f7','#88a7ae','#557780'],'stripe',2,4],
   ['Rainbow Trout','common','classic',['#7d9a58','#f3eadb','#9fb37c','#ff6b8a'],'trout',10,22],
   ['Largemouth Bass','common','classic',['#4f8a3c','#e9f0c9','#3e6f2f','#25451d'],'stripe',12,22],
   ['Channel Catfish','common','cat',['#77808a','#e6e3dc','#5b636c','#2d3238'],'spots',12,28],
   ['Common Carp','common','classic',['#c79a3d','#f5dc9a','#a87a2a','#7a5418'],'scales',14,28],
   ['Smallmouth Bass','common','classic',['#a8783a','#f0dcb0','#8a5f2b','#5a3c18'],'bands',10,18],
   ['Brook Trout','common','classic',['#56703e','#ffb07a','#e0703a','#ffe066'],'trout',8,16],
   ['Northern Pike','uncommon','long',['#5f8f45','#eef0c8','#7a9a50','#e8f0a0'],'spots',20,40],
   ['Walleye','uncommon','long',['#c2a04a','#f6ecc6','#9c7f35','#4a3d1a'],'bands',14,26],
   ['Muskie','uncommon','long',['#8a9a5a','#f0f0d8','#6f7d45','#3e4a22'],'bands',30,50],
   ['Longnose Gar','uncommon','long',['#8f9a72','#efeedd','#6e7856','#3d4430'],'spots',24,48],
   ['Lake Sturgeon','uncommon','long',['#6b6f78','#d9dbe0','#54585f','#33363b'],'plates',36,70],
   ['Golden Trout','rare','classic',['#ffcf3a','#fff3b0','#ff8a3a','#e8402a'],'trout',8,16],
   ['Albino Catfish','rare','cat',['#ffd9e0','#fff7f9','#f5b8c6','#e8879e'],'plain',14,30],
   ['The Golden Bass','super','classic',['#ffd447','#fff6c2','#ffb020','#fff3a0'],'shine',18,30],
   ['Old Whiskers','super','cat',['#4a5b6e','#c9d3dc','#3a4858','#9fe0ff'],'shine',50,80]
  ],
  reef:[
   ['Clownfish','common','classic',['#ff7a1f','#ffd0a0','#ff7a1f','#ffffff'],'clown',3,5],
   ['Blue Tang','common','tall',['#2f6dff','#6fa1ff','#1b3fae','#ffe04a'],'tang',6,12],
   ['Yellow Tang','common','tall',['#ffd400','#fff07a','#f2b800','#ffffff'],'plain',5,8],
   ['Sergeant Major','common','classic',['#e8e86a','#f8f8d0','#c9c94a','#1d2a3a'],'bands',5,9],
   ['Butterflyfish','common','tall',['#fff7e6','#ffffff','#ffd23f','#2a2a2a'],'eyespot',4,8],
   ['Damselfish','common','classic',['#2a7bff','#7fb4ff','#1450c8','#9fe7ff'],'plain',2,5],
   ['Parrotfish','common','classic',['#24c7b0','#ff9ad1','#1c9e8b','#ffd85e'],'scales',12,30],
   ['Triggerfish','common','tall',['#5a6bd8','#ffd07a','#3e4bb0','#ff7ac0'],'tri',8,18],
   ['Red Snapper','common','classic',['#ff5a5a','#ffc0b8','#e03c3c','#ffd8d0'],'plain',12,30],
   ['Pufferfish','common','puffer',['#e8c86a','#fff6d6','#c9a440','#6b5520'],'spots',4,12],
   ['Rainbow Wrasse','common','classic',['#36c26a','#ffe14d','#2a8fff','#ff5ab0'],'rainbow',4,8],
   ['Lionfish','uncommon','tall',['#ff6a4d','#fff1e8','#e04a30','#ffffff'],'lion',10,16],
   ['Grouper','uncommon','classic',['#9a7b5a','#e6d6c0','#7a5e42','#5a4028'],'spots',20,48],
   ['Barracuda','uncommon','long',['#b8c4cc','#f2f6f8','#94a3ad','#2c3a44'],'bars',24,60],
   ['Mahi-mahi','uncommon','torpedo',['#2ab36a','#ffe14a','#1d9fd8','#3fd0ff'],'spots',20,50],
   ['Moray Eel','uncommon','eel',['#5c8a3a','#c8d88a','#4a7030','#2c4420'],'spots',30,70],
   ['Swordfish','rare','sword',['#5a6f9a','#e8eef6','#3e507a','#9fb6e0'],'plain',50,110],
   ['Manta Ray','rare','ray',['#2c3b55','#eef2f8','#1e2a40','#6f88b0'],'plain',60,180],
   ['Rainbow Marlin','super','sword',['#3a7bff','#e0f4ff','#7a3aff','#ff5ad8'],'rainbow',80,140],
   ['Treasure Puffer','super','puffer',['#ffcf3a','#fff6c8','#ffaa1a','#ff4f9a'],'shine',10,18]
  ],
  lagoon:[
   ['Glow Minnow','common','classic',['#5ee7ff','#d8fbff','#33b8e0','#c0fbff'],'glow',2,4],
   ['Lanternfish','common','classic',['#3a4a80','#9fb0e8','#2a3668','#ffe86a'],'lantern',3,6],
   ['Moonfish','common','round',['#cfd6e8','#f6f8ff','#a8b2cc','#ffffff'],'shine',8,16],
   ['Firefly Guppy','common','koi',['#ffb84a','#fff0c8','#ff7a3a','#fff36a'],'glow',2,3],
   ['Neon Tetra','common','classic',['#2ab0ff','#ffd6e0','#ff3a5a','#7ff8ff'],'neon',2,3],
   ['Ghost Carp','common','classic',['#dfe6f2','#f8fbff','#c3cfe2','#9ab0d8'],'scales',14,26],
   ['Starry Catfish','common','cat',['#2d3560','#8a95c8','#232a4c','#ffffff'],'stars',12,24],
   ['Silver Dart','common','long',['#c8d2e4','#f4f7fc','#a3b0c8','#7a88a6'],'stripe',8,16],
   ['Twilight Perch','common','classic',['#7a5ad8','#d8ccff','#5a3ec0','#ff9ae0'],'bands',6,12],
   ['Bubble Betta','common','koi',['#ff4f8a','#ffd0e0','#c8306a','#ff9ac0'],'plain',2,3],
   ['Blue Shiner','common','classic',['#4a7aff','#cfe0ff','#3a5ed8','#a8c4ff'],'stripe',3,6],
   ['Anglerfish','uncommon','angler',['#3a3050','#7a6a9a','#2a2240','#fff48a'],'spots',8,24],
   ['Electric Eel','uncommon','eel',['#3a4a40','#c8f08a','#2a3a30','#f6ff4a'],'zap',40,80],
   ['Crystal Koi','uncommon','koi',['#bfe8ff','#f0faff','#8fd0f8','#ffffff'],'shine',14,28],
   ['Aurora Salmon','uncommon','torpedo',['#3ad8a0','#ffc8e6','#ff6ab8','#a8ffe0'],'aurora',20,36],
   ['Shadow Pike','uncommon','long',['#3a2a5a','#8a7ab0','#2a1e44','#c0a8ff'],'spots',24,44],
   ['Comet Koi','rare','koi',['#ffffff','#f4f8ff','#ff5a3a','#4a8aff'],'comet',16,30],
   ['Galaxy Betta','rare','koi',['#2a1a6a','#6a4ad8','#ff4ac8','#ffffff'],'galaxy',3,5],
   ['Dragon Koi','super','koi',['#ff4a2a','#ffd06a','#ffb020','#fff3a0'],'shine',30,50],
   ['Moon Ray','super','ray',['#2a2a6a','#d8e0ff','#4a3ab0','#9ff4ff'],'galaxy',80,160]
  ]
 };
 const RARITY=Object.freeze({
  common:{label:'Common',stars:1,weight:10,color:'#9fd8ff'},
  uncommon:{label:'Uncommon',stars:2,weight:4.2,color:'#7dff9a'},
  rare:{label:'Rare',stars:3,weight:1.3,color:'#ffc84a'},
  super:{label:'Super Rare',stars:4,weight:.9,color:'#ff6ad5'}
 });
 const FISH=[];
 for(const spot of SPOT_IDS){
  RAW[spot].forEach(([name,rarity,shape,colors,pattern,min,max],i)=>{
   const id=spot+'-'+name.toLowerCase().replace(/^the /,'').replace(/[^a-z0-9]+/g,'-').replace(/-$/,'');
   // How hard the fish fights: rarer and bigger fish pull harder.
   const tier={common:.12,uncommon:.42,rare:.66,super:.86}[rarity];
   const strength=clamp(tier+Math.min(.14,max/900),0,1);
   FISH.push(Object.freeze({id,spot,index:i,name,rarity,shape,colors:Object.freeze(colors),pattern,min,max,strength}));
  });
 }
 Object.freeze(FISH);
 const byId=new Map(FISH.map(f=>[f.id,f]));
 const fishAt=spot=>FISH.filter(f=>f.spot===spot);

 // The fish that bites. Super rares only swim up once this session has five
 // catches. A long cast gives slightly better odds of something special.
 function rarityWeights(unlocked,power=0){
  const p=clamp(Number(power)||0,0,1);
  return {common:RARITY.common.weight*(1-.18*p),uncommon:RARITY.uncommon.weight*(1+.25*p),rare:RARITY.rare.weight*(1+.6*p),super:unlocked?RARITY.super.weight*(1+.5*p):0};
 }
 function pickFish(spot,{random=Math.random,catches=0,power=.5,recent=[]}={}){
  if(!RAW[spot])spot='lake';
  const unlocked=catches>=SUPER_RARE_AFTER,w=rarityWeights(unlocked,power);
  const total=w.common+w.uncommon+w.rare+w.super;
  let r=random()*total,rarity='common';
  for(const k of ['common','uncommon','rare','super']){if(r<w[k]){rarity=k;break;}r-=w[k];}
  const avoid=new Set(recent.slice(-3));
  let pool=fishAt(spot).filter(f=>f.rarity===rarity&&!avoid.has(f.id));
  if(!pool.length)pool=fishAt(spot).filter(f=>f.rarity===rarity);
  const fish=pool[Math.floor(random()*pool.length)%pool.length];
  // Size: most fish are middling, a few are whoppers.
  const s=Math.pow(random(),1.6);
  const inches=Math.round(fish.min+(fish.max-fish.min)*(1-s));
  return {fish,inches,big:inches>=fish.min+(fish.max-fish.min)*.85};
 }

 // ---------- motion ----------
 // One 0..1 "how much is the ball moving" level from Ball2 samples (m/s², rad/s).
 // Fish density changes with the local time of day, with a little randomness.
 function fishPopulation(hour=new Date().getHours(),random=Math.random){
  const h=((Math.floor(Number(hour)||0)%24)+24)%24;
  const [min,max]=h>=5&&h<10?[5,7]:h>=10&&h<16?[3,5]:h>=16&&h<21?[4,7]:[3,5];
  return min+Math.floor(clamp(Number(random())||0,0,.999999)*(max-min+1));
 }
 function moveLevel(a,g){
  const m=Math.hypot(a[0],a[1],a[2])/G,dyn=Math.abs(m-1),spd=Math.hypot(g[0],g[1],g[2]);
  return clamp(Math.max((dyn-.45)/1.6,(spd-4)/10),0,1);
 }
 // Phone fallback: angular movement only, never linear shaking.
 function reelFromGyro(g){const spd=Math.hypot(g[0],g[1],g[2]);return clamp((spd-1.6)/9,0,1);}
 // Ball2 reel: hold it like Racing (green seam upright, blue/red axis level)
 // and roll it backwards around that blue/red axis. The calibrated pose is
 // used only to reject a badly tilted grip; the signed gyro axis does the work.
 function reelFromBackwardSpin(g,q){
  if(!Array.isArray(g)||g.length!==3||!g.every(Number.isFinite)||!Array.isArray(q)||q.length!==4||!q.every(Number.isFinite))return 0;
  const n=Math.hypot(...q);if(n<.94||n>1.06)return 0;
  const [w,x,y,z]=q.map(v=>v/n),up=[2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)];
  if(Math.abs(up[1])>.5)return 0; // keep the green seam close to vertical
  const spin=Math.max(0,-g[1]); // backward roll; forward roll is deliberately ignored
  if(Math.hypot(g[0],g[2])>Math.max(5,spin*1.5))return 0;
  return clamp((spin-1.5)/9.5,0,1);
 }
 // Mouse/finger circling the reel: angular speed in radians per second.
 function reelFromCircle(rad){return clamp((Math.abs(rad)-1.5)/9,0,1);}

 // A cast is a swing of the ball that lasts a moment (a flick), not a sharp
 // tap. It fires when the swing ends; power comes from how big the swing was.
 // Hard hits and wild swings are welcome: they just cast farther.
 class FlickDetector{
  constructor({start=.22,end=.1,minActive=.045,maxActive=1.4,cooldown=.45}={}){Object.assign(this,{startLevel:start,endLevel:end,minActive,maxActive,cooldown});this.reset();}
  reset(){this.level=0;this.active=0;this.peak=0;this.calm=0;this.cool=0;this.on=false;this.raw=0;}
  step(x,dt){
   if(!Number.isFinite(x)||!Number.isFinite(dt)||dt<=0)return null;
   dt=Math.min(dt,.05);x=clamp(x,0,1);
   if(x>this.level)this.level+=(x-this.level)*Math.min(1,dt/.02);else this.level*=Math.exp(-dt/.05);
   this.cool=Math.max(0,this.cool-dt);
   if(!this.on){
    if(this.level>this.startLevel&&this.cool<=0){this.on=true;this.active=0;this.peak=0;this.calm=0;this.raw=0;}
    return null;
   }
   this.active+=dt;this.peak=Math.max(this.peak,this.level);if(x>this.startLevel)this.raw+=dt;
   if(this.level<this.endLevel){this.calm+=dt;}else this.calm=0;
   if(this.calm>=.05||this.active>=this.maxActive){
    this.on=false;this.cool=this.cooldown;
    if(this.raw>=this.minActive)return {power:clamp(.35+this.peak*.75,0,1)};
   }
   return null;
  }
 }
 // A bite is hooked by any real jolt: a shake, a flick, a slap. No wrong way.
 // A bounce pauses the game: the ball falls, hits the floor or a table hard,
 // pops back up into the air, and is caught. A toss that is caught (even
 // roughly), a slap or a shake has no second flight, so it never pauses.
 class BounceDetector{
  constructor({fallSeconds=.07,impactG=2.4,popSeconds=.035,impactWindow=.35,cooldown=.8}={}){Object.assign(this,{fallSeconds,impactG,popSeconds,impactWindow,cooldown});this.reset();}
  reset(){this.state='idle';this.low=0;this.t=0;this.held=0;this.cool=0;}
  step(a,dt){
   if(!Array.isArray(a)||!Number.isFinite(dt)||dt<=0)return false;dt=Math.min(dt,.05);
   const m=Math.hypot(a[0],a[1],a[2])/G;if(!Number.isFinite(m))return false;
   this.cool=Math.max(0,this.cool-dt);
   if(this.state==='idle'){
    this.low=m<.35?this.low+dt:0;
    if(this.low>=this.fallSeconds&&this.cool<=0){this.state='falling';this.t=0;this.held=0;}
    return false;
   }
   this.t+=dt;
   if(this.state==='falling'){
    if(m>=this.impactG){this.state='impact';this.t=0;this.low=0;return false;}
    // a soft catch: supported again without a hard hit
    this.held=m>=.35?this.held+dt:0;
    if(this.held>.12||this.t>1.6)this.reset();
    return false;
   }
   // impact: a bounce pops back into the air within a moment
   this.low=m<.4?this.low+dt:0;
   if(this.low>=this.popSeconds){this.reset();this.cool=this.cooldown;return true;}
   if(this.t>this.impactWindow)this.reset();
   return false;
  }
 }

 class HookDetector{
  constructor({threshold=.1,hold=.03}={}){this.threshold=threshold;this.hold=hold;this.reset();}
  reset(){this.t=0;this.level=0;}
  step(x,dt){
   if(!Number.isFinite(x)||!Number.isFinite(dt)||dt<=0)return false;dt=Math.min(dt,.05);
   // a short hard slap rings on for a moment, so it counts as much as a shake
   this.level=Math.max(clamp(x,0,1),this.level*Math.exp(-dt/.06));
   this.t=this.level>this.threshold?this.t+dt:Math.max(0,this.t-dt*.5);return this.t>=this.hold;
  }
 }
 // Smooths reel speed so a steady spin reads steady.
 class ReelMeter{
  constructor(){this.value=0;}
  step(x,dt){if(!Number.isFinite(x)||!Number.isFinite(dt)||dt<=0)return this.value;x=clamp(x,0,1);this.value+=(x-this.value)*Math.min(1,dt/(x>this.value?.08:.3));return this.value;}
  reset(){this.value=0;}
 }

 // ---------- the fish fight ----------
 // The fish takes runs (pulls) and rests. Reeling brings it closer. If you
 // stop reeling, or a big fish out-pulls you for a while, it gets away. A
 // wild hit or a moment of not reeling never loses a fish by itself.
 class Fight{
  constructor(fish,{random=Math.random,start=1}={}){
   this.fish=fish;this.random=random;this.s=clamp(fish?.strength??.3,0,1);
   this.dist=clamp(start,.35,1);this.escape=0;this.pull=.1;this.running=false;this.timer=.8+random()*.8;this.t=0;this.tension=0;this.done=null;this.runs=0;
  }
  step(reel,dt){
   const ev=[];if(this.done||!Number.isFinite(dt)||dt<=0)return ev;
   dt=Math.min(dt,.05);reel=clamp(Number(reel)||0,0,1);this.t+=dt;
   const s=this.s;
   this.timer-=dt;
   if(this.timer<=0){
    this.running=!this.running;
    this.timer=this.running?.7+this.random()*(.6+s*.9):1.1+this.random()*(1.8-s*.8);
    if(this.running){this.runs++;ev.push('run');}
   }
   const target=this.running?.35+.65*s:.06+.12*s;
   this.pull+=(target-this.pull)*Math.min(1,dt/.18);
   this.dist+=(-reel*.27/(.6+1.3*s*s)+this.pull*.1)*dt;
   this.dist=clamp(this.dist,0,1.15);
   // Getting away: the fish out-pulls your reeling, or nobody reels at all.
   const pressure=this.pull-reel*1.25;
   if(pressure>0)this.escape+=pressure*(.1+.2*s)*dt;
   if(reel<.06)this.escape+=(.035+.06*s)*dt;
   if(reel>.25)this.escape-=(.16+.12*reel)*dt;
   this.escape=clamp(this.escape,0,1);
   this.tension=clamp(this.pull*.75+reel*.45,0,1);
   if(this.dist<=0){this.done='landed';ev.push('landed');}
   else if(this.escape>=1){this.done='escaped';ev.push('escaped');}
   return ev;
  }
 }

 // Session catch log (nothing persists between visits).
 function summary(catches){
  const species=new Set(catches.map(c=>c.fish?.id||c.id));
  let biggest=null;for(const c of catches)if(!biggest||c.inches>biggest.inches)biggest=c;
  return {count:catches.length,species:species.size,total:FISH.length,superRares:catches.filter(c=>(c.fish||c).rarity==='super').length,biggest};
 }
 const sizeText=inches=>inches>=24?Math.floor(inches/12)+' ft '+(inches%12?inches%12+' in':''):inches+' in';

 return {SPOTS,SPOT_IDS,FISH,RARITY,SUPER_RARE_AFTER,byId:id=>byId.get(id)||null,fishAt,rarityWeights,pickFish,fishPopulation,moveLevel,reelFromGyro,reelFromBackwardSpin,reelFromCircle,FlickDetector,BounceDetector,HookDetector,ReelMeter,Fight,summary,sizeText:s=>sizeText(s).trim(),clamp};
});
