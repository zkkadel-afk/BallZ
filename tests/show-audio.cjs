const assert=require('node:assert/strict'),fs=require('node:fs'),{ShowAudio}=require('../dist/show-audio.js');
let time=0,now=0,tim=0,starts=[],stops=[],timers=new Map(),params=[];
function param(name){return {value:0,cancelScheduledValues(){},setTargetAtTime(v){this.value=v;},setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v},exponentialRampToValueAtTime(v){this.value=v}}}
function node(){return {gain:param('gain'),connect(){},disconnect(){}}}
const context={get currentTime(){return time},state:'running',destination:{},resume:()=>Promise.resolve(),createGain:node,createDynamicsCompressor(){return {...node(),threshold:param(),knee:param(),ratio:param(),attack:param(),release:param()}},createOscillator(){return {frequency:param('freq'),type:'sine',connect(){},disconnect(){},start(t){starts.push({t,freq:this.frequency.value,type:this.type})},stop(t){stops.push(t)}}}};
function make(opts={}){return new ShowAudio({contextFactory:()=>context,clock:()=>now,setTimer:fn=>{timers.set(++tim,fn);return tim},clearTimer:id=>timers.delete(id),...opts})}
const a=make();assert.equal(a.scene,'off');assert.equal(starts.length,0);a.setScene('play');assert.equal(starts.length,0);assert(a.unlock());assert.equal(timers.size,1);assert(a.master.gain.value<.4);assert(a.musicBus.gain.value<.6);assert(starts.length>0);
const before=starts.length;assert(a.tick(500,525));assert(!a.tick(525,550));assert(!a.tick(525,525));now=110;assert(a.tick(550,575));assert.equal(starts.length,before+2);
a.setScene('reveal');assert.equal(timers.size,0);assert.equal(a.musicBus.gain.value,0);const reveal=starts.length;let heard=reveal;for(const kind of ['success','miss','perfect']){a.cue(kind);const n=starts.length-heard;heard=starts.length;assert(require('../dist/show-audio.js').TAKES[kind].some(take=>take.length===n),kind+' plays one whole take')}
a.setScene('play');assert.equal(timers.size,1);a.configure({muted:true});assert.equal(timers.size,0);assert.equal(a.master.gain.value,0);const quiet=starts.length;a.cue('success');assert.equal(starts.length,quiet);
a.configure({muted:false,music:false});assert.equal(timers.size,0);a.cue('lock');const locked=starts.length;assert([2,3].includes(locked-quiet));
a.setScene('off');a.cue('lock');assert.equal(a.master.gain.value,0);assert.equal(starts.length,locked);
const ui=fs.readFileSync('dist/price-ui.js','utf8'),html=fs.readFileSync('dist/index.html','utf8');
assert(!/speechSynthesis|SpeechSynthesisUtterance|priceSpeak/.test(ui));assert(!html.includes('id="priceVoice"'));assert(html.includes('show-audio.js'));
console.log('ShowAudio: gesture unlock, restrained gains, tick throttling, music, correct/incorrect/exact cues, mute and music-off independence, stop on exit, and no synthetic voice passed.');
let speaking;
global.BallZVoice={subscribe(fn){speaking=fn;fn(false)}};
const shared=make();shared.setScene('play');assert(shared.unlock());
const musicVolume=shared.musicBus.gain.value,fxVolume=shared.fxBus.gain.value;
speaking(true);assert(shared.musicBus.gain.value<musicVolume&&shared.fxBus.gain.value<fxVolume);assert(shared.fxBus.gain.value>0);
speaking(false);assert.equal(shared.musicBus.gain.value,musicVolume);assert.equal(shared.fxBus.gain.value,fxVolume);
shared.setScene('off');speaking(true);speaking(false);assert.equal(shared.musicBus.gain.value,0);assert.equal(shared.master.gain.value,0);delete global.BallZVoice;
console.log('Shared host-state ducking restores gains without restarting music or playing in an inactive scene.');
const external=make();external.setScene('play');external.unlock();assert.equal(timers.size,1);
external.setExternalMusic(true);assert.equal(timers.size,0,'shared playlist disables procedural beat only');assert.equal(external.musicEnabled,true,'local preference preserved');assert.equal(external.musicBus.gain.value,0);
const cheer=starts.length;external.cue('success');assert(starts.length>=cheer+3,'game cues still sound');
external.configure({music:false});external.setExternalMusic(false);assert.equal(timers.size,0,'local music off survives ownership change');
external.configure({music:true});assert.equal(timers.size,1);external.setScene('off');
assert(fs.readFileSync('dist/release/worldtour-1/show-audio.js','utf8').includes('setExternalMusic(value)'));
console.log('External licensed soundtrack owns the music layer without altering cues or game-local audio preferences.');
