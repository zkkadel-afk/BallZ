const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('dist/trivia/trivia-ui.js','utf8');
const slice=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to));
const fns=slice(' function selectMode(',' function focusMode(');
const buttons=['kids','adults'].map(m=>({dataset:{triviaMode:m},attrs:{},setAttribute(k,v){this.attrs[k]=v;}}));
const calls=[];let ready=false;
const sandbox={root:{querySelectorAll:()=>buttons},sound:s=>calls.push('sound:'+s),showBest(){},requiredReady:()=>ready,start:()=>calls.push('start')};
vm.createContext(sandbox);
vm.runInContext('let mode="kids",loading=false;'+fns+';this.play=playMode;this.mode=()=>mode;',sandbox);
sandbox.play('adults');
assert.equal(sandbox.mode(),'adults');assert.deepEqual(calls,['sound:move'],'without a ready ball the card only picks the questions');
calls.length=0;ready=true;sandbox.play('kids');
assert.equal(sandbox.mode(),'kids');assert.deepEqual(calls,['start'],'one tap on a card starts the game');
assert.equal(buttons[0].attrs['aria-pressed'],'true');
assert(source.includes("b.addEventListener('click',()=>playMode(b.dataset.triviaMode))"));
for(const file of ['dist/index.html','dist/putt-club.html']){
 const html=fs.readFileSync(file,'utf8');
 assert(!html.includes('trivia-rules'),'start screen shows no scoring chips');
 assert(!html.includes('id="triviaNote"'),'start screen has no scoring note');
 assert(html.includes('id="triviaStart" type="button" class="trivia-primary" disabled hidden'),'no separate Play button');
}
assert(!fs.readFileSync('dist/trivia/trivia-look.css','utf8').includes("'Your pick'"));
console.log('Trivia one tap: Easy or Challenging starts the game in one tap, with no Play button or scoring list.');
