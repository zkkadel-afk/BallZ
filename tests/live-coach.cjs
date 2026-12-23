const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {create,draw,gestures}=require('../dist/console-controls/live-coach.js');
for(const name of ['toss-plain','twist-only','tilt','red-floor','tap-green-up','pass'])assert(gestures.has(name),name);
let paths=0;
const ctx=new Proxy({},{
 get(o,k){if(k==='createRadialGradient')return()=>({addColorStop(){}});
  if(k in o)return o[k];return(...args)=>{for(const n of args.filter(x=>typeof x==='number'))assert(Number.isFinite(n),k);paths++}},
 set(o,k,v){o[k]=v;return true}
});
for(const gesture of gestures)for(const time of [0,330,800,1100,1700,2100])for(const reduced of [true,false])draw(ctx,gesture,time,reduced,gesture==='success');
assert(paths>1000,'all supported gestures draw valid finite geometry, including reduced motion');
let time=0,id=0,queue=new Map(),spoken=[],hidden=false,rootHidden=false;
const env={document:{get hidden(){return hidden},createElement(){return{setAttribute(){},getContext(){return ctx}}},querySelector(){return null}},
 performance:{now:()=>time},requestAnimationFrame(fn){queue.set(++id,fn);return id},cancelAnimationFrame(i){queue.delete(i)},
 matchMedia(){return{matches:false}},BallZVoice:{speak(words,opts){assert(opts.valid());spoken.push({words,opts});return true}}};
const coach=create(env),host={dataset:{},children:[],append(n){this.children.push(n)},closest(sel){return rootHidden?{}:null}};
let round={},playing=true;const opt={session:round,channel:'court-games',words:"Let's play.",valid:()=>playing};
coach.show(host,'dribble',opt);
assert.equal(host.dataset.bzCoaching,'dribble');assert.equal(host.children.length,1);assert.equal(queue.size,1);assert.equal(spoken.length,1);
for(let i=0;i<20;i++)coach.show(host,'dribble',opt);
assert.equal(host.children.length,1);assert.equal(queue.size,1);assert.equal(spoken.length,1,'no packet-rate voice or animation duplication');
coach.show(host,'up',{...opt,words:''});assert(!spoken[0].opts.valid(),'stale queued pose never plays');
coach.show(host,'dribble',{...opt,words:'You did it.',voiceKey:'dribble-success',success:true});assert.equal(spoken.length,2);assert.equal(host.dataset.bzCoaching,'dribble');
coach.hide(host);assert(host.children[0].hidden);assert(!('bzCoaching'in host.dataset));assert.equal(queue.size,0);assert(!spoken[1].opts.valid());
coach.show(host,'dribble',opt);assert.equal(spoken.length,2,'resume does not re-narrate the learned step');
coach.show(host,'dribble',{...opt,session:{}});assert.equal(spoken.length,3,'fresh game may coach again');
let callbacks=[...queue.values()];queue.clear();rootHidden=true;time+=40;callbacks.forEach(fn=>fn(time));assert.equal(queue.size,0,'hidden game does not animate');assert(!spoken[2].opts.valid());
rootHidden=false;coach.show(host,'left',{...opt,words:'Turn left.'});playing=false;
callbacks=[...queue.values()];queue.clear();time+=40;callbacks.forEach(fn=>fn(time));assert.equal(queue.size,0,'stopped game does not animate');assert(!spoken.at(-1).opts.valid());
const clipContext={window:{}};vm.runInNewContext(fs.readFileSync('dist/console-shell/voice-pack.js','utf8'),clipContext);
const pack=clipContext.window.BallZVoicePack;
for(const words of ["Let's play.",'You did it.','Keep Ball2 steady in your hands.','Tap blue.','Tap green.','Roll the ball.','A tiny toss, and catch.','Tip red down. Turn left.','Tip blue down. Turn right.','Hold your ball level.'])assert(pack[words.toLowerCase().replace(/[.!?]+$/,'')],'recorded Ryan cue '+words);
const entry=fs.readFileSync('dist/index.html','utf8');assert.equal(entry,fs.readFileSync('dist/putt-club.html','utf8'));
assert(entry.indexOf('console-controls/live-coach.js')<entry.indexOf('court-games/game.js'));
assert(entry.includes('console-controls/live-coach.css'));
for(const path of ['court-games/game.js','racing/game.js','bowling/game.js','release/worldtour-1/golf-ui.js'])assert(fs.readFileSync('dist/'+path,'utf8').includes('BallZLiveCoach'),path);
console.log('Live coach: valid animated/reduced-motion gestures, single visual per host, once-per-step local Ryan cues, success and stale/hidden/pause cleanup across all four wired games.');

assert.match(fs.readFileSync('dist/console-controls/guided-setup.js','utf8'),/BallZLiveCoach.show\(host,gesture/);
assert.match(fs.readFileSync('dist/console-controls/putt-space-prompt.js','utf8'),/toss:'toss-plain'/);
