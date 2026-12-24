const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const source=shell.slice(shell.indexOf('  function savedGame('),shell.indexOf("  play.addEventListener('click',launch)"));
function harness(id,{saved=true,library=false}={}){
 const calls=[],buttons=[],title={},close={setAttribute(){}},panel={style:{setProperty(){},removeProperty(){}},open:library,dataset:{panel:library?'library':''},querySelector:()=>close,showModal(){this.open=true},close(){this.open=false}};
 const game={hasSaved:saved,resumeSaved:()=>calls.push('continue:'+id),discardSaved:()=>calls.push('new:'+id),startDemo:()=>calls.push('demo:'+id)};
 const window={BallZDevDemo:false,BallZBowlingEntry:game,BallZRacing:game,BallZBasketball:game,BallZPlatform:{resumeLabel:()=>saved?'Continue':null,invoke:(key,action)=>calls.push(action+':'+key)}};
 const current={id,title:id};const context=vm.createContext({current,window,panel,panelBody:{replaceChildren(){buttons.length=0},append(...xs){buttons.push(...xs)}},document:{activeElement:{}},pendingFocus:null,stopPairUpdates:null,retiredIds:new Set(),$:key=>key==='bzPanelTitle'?title:true,tone(){},quickPuttAvailable:()=>false,quickPriceAvailable:()=>false,connectionUI:()=>({ready:true}),go:id=>calls.push('go:'+id),menuButton:(label,description,click)=>({label,description,click,dataset:{},focus(){}})});
 vm.runInContext(source,context);
 return {calls,buttons,panel,open:()=>context.launch({entry:current,skipQuickDemo:library})};
}
for(const id of ['golf','bowling','racing','basketball','court-games','price','trivia','trivia-duel']){
 const one=harness(id,{library:['price','trivia','trivia-duel'].includes(id)});one.open();
 assert.deepEqual(one.calls,[],id+' does not open or resume prematurely');
 assert.deepEqual(one.buttons.map(b=>b.label),['Keep playing','New game']);
 assert.match(one.buttons[1].description,/Replaces/);
 one.buttons[0].click();assert.deepEqual(one.calls,['go:'+id,(['bowling','racing','basketball'].includes(id)?'continue:':'continueGame:')+id]);
 const two=harness(id);two.open();two.buttons[1].click();assert.deepEqual(two.calls,[(['bowling','racing','basketball'].includes(id)?'new:':'newGame:')+id,'go:'+id]);
 const three=harness(id,{saved:false});three.open();assert.equal(three.buttons.length,0);assert.equal(three.calls.at(-1),'go:'+id);
}
console.log('Saved game entry: all eight routes show Keep playing / New game only with progress; continue resumes, new resets only that route, fresh entry skips the prompt.');
