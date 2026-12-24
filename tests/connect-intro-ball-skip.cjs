/* Execute the real tutorial dispatcher and reading-window helper. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {create}=require('../dist/console-controls/instruction-gate.js');
const source=fs.readFileSync('dist/console-controls/menu-controls.js','utf8'),fn=source.slice(source.indexOf(' function advancePractice(){'),source.indexOf(' // One bounded focus path'));
function setup(index=0){
 const events=[],nodes=new Map(),practice={open:true,dataset:{}},timers=new Map();
 let clock=0,visible=true,epoch=0,nextTimer=0;
 const practiceRead=create({now:()=>clock,visible:()=>visible,epoch:()=>epoch});
 let discarded=0;
 const ctx={document:{get hidden(){return !visible}},window:{BallZVoice:{discard(channel){assert.equal(channel,'practice');discarded++}}},practice,practiceRead,practiceMoves:[['left','Tap blue'],['right','Tap red'],['select','Tap green'],['menu','Shake'],['back','Toss & catch']],step:index,practiceAdvancing:false,practiceAdvanceTimer:0,practiceRun:1,
 finishPractice(){practice.open=false;events.push('finish')},cue:x=>events.push(x),clearTimeout:id=>timers.delete(id),setTimeout:(fn,ms)=>{timers.set(++nextTimer,{fn,at:clock+ms});return nextTimer},stopPracticeVoice(){},get:id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)},paintCharge:n=>events.push(n),showPracticeStep(){practiceRead.reset();delete practice.dataset.success},session:{resetPipeline(){}},now:()=>clock};
 vm.createContext(ctx);vm.runInContext(fn,ctx);
 return {ctx,events,practice,get discarded(){return discarded},act:x=>ctx.practiceAction(x),wait(ms){const end=clock+ms;for(const [id,t] of [...timers])if(t.at<=end){timers.delete(id);clock=t.at;t.fn()}clock=end;},hide:val=>{visible=!val;epoch++}};
}
{
 const t=setup();t.act('left');t.act('menu');assert.equal(t.ctx.step,0);assert(t.practice.open);assert.deepEqual(t.events,[]);
 t.wait(2200);t.act('right');assert(!t.ctx.practiceAdvancing,'wrong red tap cannot complete blue lesson');t.act('left');assert.equal(t.discarded,1,'success discards only waiting narration');assert(t.ctx.practiceAdvancing);assert.equal(t.ctx.step,0);
 t.act('select');t.wait(599);assert.equal(t.ctx.step,0,'brief success feedback');t.wait(1);assert.equal(t.ctx.step,1,'one blue tap advances automatically');
 t.act('right');assert(!t.ctx.practiceAdvancing,'new step blocks queued taps');
 t.wait(2200);t.act('select');assert.equal(t.ctx.step,1,'green never bypasses the red demo');
 t.act('left');assert(!t.ctx.practiceAdvancing,'wrong blue tap cannot complete red lesson');t.act('right');t.wait(600);assert.equal(t.ctx.step,2,'one red tap advances');
 t.hide(true);t.wait(10000);t.hide(false);t.act('select');assert(!t.ctx.practiceAdvancing,'hidden time cannot count');
 t.wait(2200);t.act('select');t.wait(600);assert.equal(t.ctx.step,3,'one green tap advances');
 t.wait(2200);t.act('menu');assert.equal(t.ctx.get('bzPracticeFeedback').textContent,'Nice!');t.wait(599);assert.equal(t.ctx.step,3);t.wait(1);assert.equal(t.ctx.step,4,'one shake advances without green');
 t.wait(2200);t.act('back');assert(!t.practice.open,'final toss finishes without extra green');
}
for(const index of [1,2,4]){
 const t=setup(index);t.wait(2200);t.act('menu');assert(t.practice.open);assert.equal(t.ctx.step,index-1,'shake goes back one instruction');
}
{
 const t=setup(3);t.wait(2200);t.act('right');assert.equal(t.ctx.step,2,'red backs out of the shake demonstration');
}
for(const index of [0,1,2,3,4]){
 const t=setup(index);t.act('back');assert(!t.practice.open,'caught toss skips or finishes even during narration');
 const h=setup(index);h.hide(true);h.act('back');assert(h.practice.open,'hidden tab cannot skip');h.hide(false);h.wait(2200);h.act('back');assert(!h.practice.open);
}
{const t=setup();t.wait(2200);t.act('left');t.hide(true);t.wait(600);assert.equal(t.ctx.step,0,'never auto-advance while hidden');t.hide(false);t.ctx.schedulePracticeAdvance();t.wait(600);assert.equal(t.ctx.step,1,'resume success beat automatically when visible');}
console.log('Tutorial: single deliberate taps, one shake advances automatically, read gate, shake to rewind and one-toss skip.');

assert(source.includes("['menu','Shake','Menu','Shake.']"));assert(source.includes("['back','Toss','Open BallZ'"));assert(!source.includes('Tap green to continue.'));

assert(source.includes("'Toss to open BallZ':'Toss to skip'"),'tutorial skip label stays concise');assert(source.includes("'Toss to skip tutorial'"),'accessible skip label matches');
