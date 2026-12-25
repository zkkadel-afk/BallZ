const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const catalog=shell.slice(shell.indexOf('  const flagshipIds='),shell.indexOf('  if(!entries.length)return;'));
function getCatalog(added=[],roadmap=[]){
 const base=['golf','price','color','spin','twin'],ids=new Set([...base,...added.map(x=>x.id),'lab']);
 const card=(title,id,art,meta={})=>({dataset:{page:id,art,...meta},querySelector(sel){return sel.includes('h')?{textContent:title}:null;}});
 const home={querySelectorAll(sel){return sel==='button[data-page]'?[card('Motion Lab','lab'),card('Color Rush','color'),card('Spin Vault','spin'),...added.map(e=>card(e.title,e.id,e.art,e))]:roadmap.map(e=>card(e.title,null,e.art,e));}};
 return vm.runInNewContext(catalog+'\n({entries,planned,featured,libraryEntries,soloEntries,multiEntries,multiPlanned})',{home,$:id=>ids.has(id)});
}
const ids=xs=>Array.from(xs,e=>e.id);
const live=[{id:'bowling',title:'Bowling Club',art:'bowling'},{id:'racing',title:'Racing',art:'racing'},{id:'court-games',title:'Basketball',art:'basketball'},{id:'trivia',title:'Trivia',art:'trivia',multiplayer:'true',multiPage:'trivia-duel'}];
const now=getCatalog(live,[{title:'Sky Strike'},{title:'Basketball'}]);
const expected=['golf','racing','court-games','bowling','more-games'];
assert.deepEqual(ids(now.featured),expected);
assert.deepEqual(Array.from(now.featured,e=>e.title),['Putt Club','Racing','Basketball','Bowling','More Games']);
assert.deepEqual(ids(now.libraryEntries),['trivia','price','labs'],'Labs is the last cover in More Games');
assert(!ids(now.entries).includes('color'));assert(!ids(now.entries).includes('spin'));
assert.deepEqual(ids(now.multiEntries),['trivia']);assert.equal(now.multiEntries[0].multiPage,'trivia-duel');
assert(!now.planned.some(e=>e.title==='Basketball'));
const future=getCatalog([...live,{id:'new-game',title:'New game'},{id:'duel',title:'Duel',multiplayerOnly:'true'}],[{title:'Another future game'}]);
assert.deepEqual(ids(future.featured),expected);assert.deepEqual(ids(future.libraryEntries),['trivia','price','new-game','labs']);
assert.deepEqual(ids(future.multiEntries),['trivia','duel']);
for(const file of ['index','putt-club']){
 const html=fs.readFileSync('dist/'+file+'.html','utf8'),shelf=html.slice(html.indexOf('id="bzShelf"'),html.indexOf('id="bzBallControlHint"'));
 assert.deepEqual([...shelf.matchAll(/data-game="([^"]+)"/g)].map(m=>m[1]),expected);
 assert(!html.includes('data-page="color"'));assert(!html.includes('data-page="spin"'));assert(!html.includes('data-bz-panel="library"'));
 assert(!html.match(/valid=\[[^\]]*'(?:color|spin)'/));
}
const launch=shell.slice(shell.indexOf('  function savedGame('),shell.indexOf("  play.addEventListener('click',launch)"));
const calls=[],current=now.featured.at(-1),panel={open:true,close(){this.open=false;calls.push('close')}};
const ctx={current,panel,retiredIds:new Set(['color','spin']),shelf:{querySelector(){return 'folder'}},play:'play',openPanel:(name,origin)=>calls.push([name,origin]),$:()=>true,connectionUI:()=>({ready:true}),window:{},quickPuttAvailable:()=>false,quickPriceAvailable:()=>false,tone:()=>{},go:id=>calls.push(id)};
vm.createContext(ctx);vm.runInContext(launch,ctx);ctx.launch();assert.deepEqual(calls,[['library','folder']]);
ctx.launch({entry:now.libraryEntries[0],skipQuickDemo:true});assert.deepEqual(calls.at(-1),'trivia');assert.equal(ctx.current.id,'more-games');
ctx.launch({entry:now.libraryEntries[1],skipQuickDemo:true});assert.equal(calls.at(-1),'price');assert.equal(ctx.current.id,'more-games');
const before=calls.length;ctx.launch({entry:{id:'color'}});ctx.launch({entry:{id:'spin'}});assert.equal(calls.length,before);
console.log('Fixed five-slot shelf, Labs inside More Games, two-game library, future extras, multiplayer, first paint, direct launch, return selection and retired routes verified.');
