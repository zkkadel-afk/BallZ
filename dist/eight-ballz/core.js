/* 8 Ballz: answer decks, shake charge and answer picking. Pure logic with no
   DOM, audio or Bluetooth, so it runs the same in the page and in tests. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZEightBallzCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 // mood: yes | maybe | no | dare. rarity: common | rare | legendary.
 const raw={
  classic:{name:'Crystal',tagline:'Yes, no or maybe',color:'#5b8cff',answers:[
   ['Yes!','yes'],['Totally yes','yes'],['You bet!','yes'],['Count on it','yes'],['Looks good to me','yes'],['Big YES','yes'],['For sure','yes'],['Yes, yes, yes!','yes'],
   ['Hmm… maybe','maybe'],['Ask me later','maybe'],['Too foggy to see','maybe'],['Shake me again','maybe'],['Think hard, then ask','maybe'],['Can’t tell yet','maybe'],
   ['Nope!','no'],['Not today','no'],['I wouldn’t bet on it','no'],['My answer is no','no'],['Super doubtful','no'],
   ['The signs say YES','yes','rare'],['Ask your heart','maybe','rare'],['No way, José','no','rare'],
   ['The universe shouts YES!','yes','legendary'],['Written in the stars: YES','yes','legendary']]},
  silly:{name:'Silly',tagline:'Goofy wizard answers',color:'#c66bff',answers:[
   ['Yes, but wear a hat','yes'],['Ask the nearest pickle','maybe'],['My cat says no','no'],['Yes! Do a happy dance','yes'],['Only if you sing it','maybe'],['Maybe, after a snack','maybe'],
   ['The noodles say yes','yes'],['Nope, too sleepy','no'],['Ask a dinosaur','maybe'],['Yes, in socks','yes'],['Smells like a yes','yes'],['Bananas say no','no'],
   ['Only on Tuesdays','maybe'],['Absolutely… not!','no'],['Wiggle and ask again','maybe'],['Yes, said the moose','yes'],
   ['A unicorn said YES!','yes','rare'],['The goldfish forgot','maybe','rare'],['Penguins vote no','no','rare'],
   ['RAINBOW SPRINKLES YES!','yes','legendary'],['The dragon says YES!','yes','legendary']]},
  cosmic:{name:'Cosmic',tagline:'Answers from space',color:'#3fd6ff',answers:[
   ['Launch it! Yes!','yes'],['Mission go!','yes'],['Aliens agree','yes'],['Planets line up: yes','yes'],['Rocket fuel full: yes','yes'],
   ['Signal lost… try again','maybe'],['Orbit back later','maybe'],['Stars are fuzzy','maybe'],['Comet says maybe','maybe'],['Scanning… ask again','maybe'],
   ['Black hole says nope','no'],['Mission control: no','no'],['Not in this galaxy','no'],['Moon says not yet','no'],
   ['The robots approve!','yes','rare'],['Ask the astronauts','maybe','rare'],['Space cows say no','no','rare'],
   ['SUPERNOVA YES!!','yes','legendary'],['The whole galaxy says YES','yes','legendary']]},
  dare:{name:'Dare',tagline:'Party challenges',color:'#ffb03a',answers:[
   ['Do a robot dance!','dare'],['Hop 5 times','dare'],['Roar like a lion','dare'],['Spin around twice','dare'],['Make a silly face','dare'],['Freeze like a statue','dare'],
   ['High five someone','dare'],['Talk like a pirate','dare'],['Touch your toes','dare'],['Hum your favorite song','dare'],['Pass the ball left','dare'],['Tell a joke','dare'],
   ['Flap like a chicken','dare'],['Walk like a crab','dare'],['Do your best laugh','dare'],
   ['Everyone wave hello!','dare','rare'],['Moonwalk 3 steps','dare','rare'],['Invent a new dance','dare','rare'],
   ['DANCE PARTY! Everyone!','dare','legendary'],['You’re the boss: pick a dare','dare','legendary']]}
 };
 const DECK_ORDER=['classic','silly','cosmic','dare'];
 const DECKS={};
 for(const id of DECK_ORDER){
  const d=raw[id];
  DECKS[id]=Object.freeze({id,name:d.name,tagline:d.tagline,color:d.color,answers:Object.freeze(d.answers.map(([text,mood,rarity='common'],i)=>Object.freeze({id:id+'-'+i,deck:id,text,mood,rarity})))});
 }
 Object.freeze(DECKS);
 const MOODS=Object.freeze({
  yes:{label:'Yes',color:'#bafb45',glow:'#e2ff9a',icon:'yes'},
  maybe:{label:'Maybe',color:'#ffc94a',glow:'#ffe7a3',icon:'maybe'},
  no:{label:'No',color:'#ff6b7d',glow:'#ffb4be',icon:'no'},
  dare:{label:'Dare',color:'#63e0ff',glow:'#c4f4ff',icon:'dare'}
 });
 const ALL=Object.freeze(DECK_ORDER.flatMap(id=>DECKS[id].answers));
 const byId=new Map(ALL.map(a=>[a.id,a]));

 // Harder, longer shaking means a stronger charge and better odds of a rare
 // or legendary answer. A gentle shake still always gets an answer.
 function rarityOdds(power){
  const p=clamp(Number(power)||0,0,1);
  return {legendary:.015+.085*p*p,rare:.14+.26*p};
 }
 function rollRarity(power,r){
  const o=rarityOdds(power);
  return r<o.legendary?'legendary':r<o.legendary+o.rare?'rare':'common';
 }
 function pick(deckId,power,{random=Math.random,recent=[]}={}){
  const deck=DECKS[deckId]||DECKS.classic;
  const rarity=rollRarity(power,random());
  const avoid=new Set(recent.slice(-6));
  let pool=deck.answers.filter(a=>a.rarity===rarity&&!avoid.has(a.id));
  if(!pool.length)pool=deck.answers.filter(a=>a.rarity===rarity);
  if(!pool.length)pool=deck.answers.filter(a=>!avoid.has(a.id));
  return pool[Math.floor(random()*pool.length)%pool.length];
 }

 // Turns motion into a single 0..1 shake level, then charge. Works on Ball2
 // samples (m/s², rad/s), phone motion, or a mouse/finger dragging the ball.
 function ballIntensity(a,g){
  const m=Math.hypot(a[0],a[1],a[2])/9.81,dyn=Math.abs(m-1),spd=Math.hypot(g[0],g[1],g[2]);
  return clamp(Math.max((dyn-.22)/1.1,(spd-2.5)/12),0,1);
 }
 function pointerIntensity(speed,radius){
  const v=speed/Math.max(40,radius||200); // ball radii per second
  return clamp((v-1.1)/6,0,1);
 }
 class ShakeCharge{
  constructor({fullSeconds=1.05,settleSeconds=.28,minCharge=.2,minActive=.3,overchargeSeconds=.9}={}){
   Object.assign(this,{fullSeconds,settleSeconds,minCharge,minActive,overchargeSeconds});this.reset();
  }
  reset(){this.level=0;this.charge=0;this.active=0;this.calm=0;this.full=0;this.peak=0;this.lowG=0;this.toss=false;this.tossed=false;this.phase='idle';}
  // m: measured gravity in g (only for real motion). Returns event names.
  step(x,dt,m){
   const events=[];
   if(!Number.isFinite(x)||!Number.isFinite(dt)||dt<=0)return events;
   dt=Math.min(dt,.05);x=clamp(x,0,1);
   // Envelope follower: quick attack, gentle release, so strokes join up.
   if(x>this.level)this.level+=(x-this.level)*Math.min(1,dt/.025);else this.level*=Math.exp(-dt/.16);
   // A toss is free fall, not a shake. Never answer for it.
   if(Number.isFinite(m)){this.lowG=m<.3?this.lowG+dt:0;if(this.lowG>=.09&&!this.toss){this.toss=true;events.push('toss');}}
   if(this.level>.16){
    if(this.phase!=='shaking'){this.phase='shaking';this.toss=false;events.push('start');}
    this.active+=dt;this.calm=0;this.peak=Math.max(this.peak,this.level);
    this.charge=Math.min(1,this.charge+this.level*dt/this.fullSeconds);
    if(this.charge>=1){this.full+=dt;if(this.full>=this.overchargeSeconds&&!this.toss)events.push(this.finish());}
   }else if(this.phase==='shaking'){
    this.calm+=dt;
    if(this.calm>=this.settleSeconds){
     if(!this.toss&&this.charge>=this.minCharge&&this.active>=this.minActive)events.push(this.finish());
     else{this.tossed=this.toss;this.phase='idle';this.active=0;this.full=0;this.peak=0;this.toss=false;events.push('fizzle');}
    }
   }else this.charge=Math.max(0,this.charge-dt*.9);
   return events;
  }
  finish(){
   this.power=clamp(this.charge*.85+this.peak*.15,0,1);
   this.phase='idle';this.charge=0;this.active=0;this.calm=0;this.full=0;this.peak=0;this.level=Math.min(this.level,.15);
   return 'reveal';
  }
 }

 // Collection book: which answers this player has discovered.
 function progress(found){
  const set=new Set(found||[]);
  const decks={};
  for(const id of DECK_ORDER){const list=DECKS[id].answers;decks[id]={found:list.filter(a=>set.has(a.id)).length,total:list.length};}
  return {found:ALL.filter(a=>set.has(a.id)).length,total:ALL.length,legendary:ALL.filter(a=>a.rarity==='legendary'&&set.has(a.id)).length,legendaryTotal:ALL.filter(a=>a.rarity==='legendary').length,decks};
 }
 function validSave(v){
  return !!v&&typeof v==='object'&&DECK_ORDER.includes(v.deck)&&Array.isArray(v.found)&&v.found.every(id=>byId.has(id))&&Number.isInteger(v.asked)&&v.asked>=0;
 }
 return {DECKS,DECK_ORDER,MOODS,ALL,byId:id=>byId.get(id)||null,rarityOdds,rollRarity,pick,ballIntensity,pointerIntensity,ShakeCharge,progress,validSave,clamp};
});
