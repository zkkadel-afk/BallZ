/* Test the independent menu audio graph without creating an audio device. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {create,CUES}=require('../dist/console-shell/menu-sound.js');
let clock=0,enabled=true,audible=true,activated=false,contexts=[],resumeResolve=null;
const param=()=>({events:[],setValueAtTime(v,t){this.events.push([v,t]);},exponentialRampToValueAtTime(v,t){assert(v>0);this.events.push([v,t]);}});
class Audio {
 constructor(){this.state='suspended';this.currentTime=3;this.destination={};this.oscs=[];this.gains=[];this.pans=[];contexts.push(this);}
 createOscillator(){const o={frequency:param(),connect(){},disconnect(){},start(t){this.startAt=t;},stop(t){this.stopAt=t;assert(t>this.startAt);}};this.oscs.push(o);return o;}
 createGain(){const g={gain:param(),connect(){},disconnect(){}};this.gains.push(g);return g;}
 createStereoPanner(){const p={pan:{value:0},connect(){},disconnect(){}};this.pans.push(p);return p;}
 resume(){return new Promise(resolve=>resumeResolve=()=>{this.state='running';resolve();});}
}
(async()=>{
 const m=create({AudioContext:Audio,now:()=>clock,enabled:()=>enabled,audible:()=>audible,activated:()=>activated});
 m.play('right');assert.equal(contexts.length,0,'no untrusted autoplay');
 activated=true;m.unlock();assert.equal(contexts.length,1);m.play('right');resumeResolve();await Promise.resolve();
 const c=contexts[0];assert.equal(c.oscs.length,CUES.right.length,'first pending cue plays once after unlock');
 const first=c.oscs.length;m.play('right');assert.equal(c.oscs.length,first,'de-bounce');
 for(const kind of ['left','right','confirm','back','wake','open','unavailable','edge']){clock+=1000;const n=c.oscs.length;assert(m.play(kind));assert.equal(c.oscs.length-n,CUES[kind].length);const voices=c.oscs.slice(n);assert.equal(voices[0].frequency.events[0][0],CUES[kind][0][1]);assert(voices.every(o=>o.stopAt-o.startAt<.23));}
 assert(c.pans.some(p=>p.pan.value<0)&&c.pans.some(p=>p.pan.value>0),'quiet stereo direction cues');
 const arrivals=['golf','price','color','spin','twin'].map(id=>JSON.stringify(CUES['enter-'+id]));assert.equal(new Set(arrivals).size,5);assert(arrivals.every(Boolean));
 assert(CUES.left[0][2]<CUES.left[0][1]&&CUES.right[0][2]>CUES.right[0][1]);
 assert(CUES['trivia-correct'].length>=6&&CUES['trivia-wrong'].length>=2);assert.deepEqual(CUES.mistake,CUES['trivia-wrong']);assert.deepEqual(CUES.success.map(n=>n[1]),[523.25,659.25,783.99]);
 const beforeCelebration=c.oscs.length;assert(m.play('trivia-correct'),'winning cue is not suppressed by recent menu tone');assert(require('../dist/console-shell/menu-sound.js').TAKES['trivia-correct'].some(take=>take.length===c.oscs.length-beforeCelebration));
 assert(CUES.confirm.length>1&&CUES.back[0][2]<CUES.back[0][1]&&CUES.wake.length>1);
 // The signature must cut through a preceding ordinary menu click, yet
 // remain quiet and bounded. It uses exactly the existing ready event.
 const prePower=c.oscs.length;assert(m.play('power'));assert.equal(c.oscs.length-prePower,CUES.power.length);
 const end=Math.max(...CUES.power.map(x=>x[3]+x[4]));assert(end>1.5&&end<1.8);
 assert(CUES.power.every(x=>x[5]<=.06&&x[7]>0&&x[7]<x[4]*.58));
 assert(CUES.power.some(x=>x[6]<0)&&CUES.power.some(x=>x[6]>0));
 assert(CUES.power.some(x=>x[1]<150)&&CUES.power.some(x=>x[1]>1000));

 assert(c.gains.every(g=>Math.max(...g.gain.events.map(x=>x[0]))<=.075),'quiet cue envelopes');
 const n=c.oscs.length;clock+=1000;enabled=false;m.play('confirm');assert.equal(c.oscs.length,n);enabled=true;audible=false;m.play('confirm');assert.equal(c.oscs.length,n);audible=true;
 c.state='suspended';m.play('left');m.silence();resumeResolve();await Promise.resolve();assert.equal(c.oscs.length,n,'mute/hidden cancels pending cue');
 c.state='suspended';m.play('left');clock+=350;resumeResolve();await Promise.resolve();assert.equal(c.oscs.length,n,'stale cues not replayed');
 for(const page of ['index.html','putt-club.html']){const html=fs.readFileSync('dist/'+page,'utf8');assert(html.indexOf('menu-sound.js?v=')>=0 && html.indexOf('menu-sound.js?v=')<html.indexOf('console-shell/console.js?v='));assert(html.includes('id="bzBallControl" aria-pressed="false" disabled hidden'));assert(html.includes('data-art="putt-club"')); }
 const shell=fs.readFileSync('dist/console-shell/console.js','utf8'),controls=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
 assert(shell.includes("document.addEventListener('pointerdown',unlock,true)"));assert(shell.includes('selectGame(id,cue'));assert(shell.includes('choiceCue(selected)'));
 assert(controls.includes("selectGame(next.dataset.game,delta>0?'right':'left')"));assert(controls.includes('toggle.hidden=!ready'));
 const illumination=controls.slice(controls.indexOf(' function illuminate('),controls.indexOf(' const cue='));
 assert(!illumination.includes('BallZConsoleTone'),'visual feedback cannot trigger a duplicate sound');
 for(const p of ['dist/console-shell/console.js','dist/console-controls/menu-controls.js','dist/console-controls/remote-ui.js'])new vm.Script(fs.readFileSync(p,'utf8'));
 console.log('V41 menu feedback: directional, confirm, back, wake, blocked cues; quiet envelopes; user activation, delayed resume, mute, hidden/stale suppression, one cue path; static boot and syntax passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
