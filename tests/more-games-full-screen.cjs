const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const css=fs.readFileSync('dist/console-controls/final-polish.css','utf8');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const sel='#bzPanel[data-panel=library]';
const rule=s=>{const i=css.indexOf(s+'{');assert(i>=0,'missing rule '+s);return css.slice(i,css.indexOf('}',i));};
// More Games and Labs are full-screen pages.
const page=rule(':root #bzConsole '+sel);
for(const bit of ['position:fixed','inset:0','width:100%','height:100%','max-width:none','max-height:none','border-radius:0'])assert(page.includes(bit),'full-screen page needs '+bit);
assert(!page.includes('display:flex'),'closed dialog must stay hidden');
assert(rule(':root #bzConsole '+sel+'[open]').includes('display:flex'),'only an open page is shown');
// The grid grows to fill the space and follows the number of covers.
const grid=rule(':root #bzConsole '+sel+' .bz-library-ready');
assert(grid.includes('--mg-cols:4')&&grid.includes('--mg-rows:2'));
assert(grid.includes('100cqw')&&grid.includes('100cqh')&&grid.includes('var(--mg-wide)')&&grid.includes('/ 1.3'));
assert(rule(':root #bzConsole '+sel+' #bzPanelBody').includes('container-type:size'));
assert(rule(':root #bzConsole '+sel+' .bz-library-ready:has(>:nth-child(9))').includes('--mg-cols:3;--mg-rows:3'),'nine covers: 3x3');
assert(rule(':root #bzConsole '+sel+' .bz-library-ready:not(:has(>:nth-child(4)))').includes('--mg-cols:3;--mg-rows:1'),'Labs: three in a row');
assert(css.includes('.bz-library-grid.bz-library-ready{--mg-cols:2;width:100%'),'phones scroll two big covers across');
for(const page of ['dist/index.html','dist/putt-club.html'])assert(fs.readFileSync(page,'utf8').includes('final-polish.css?v=targeted-layout-1-no-saved-race-1-full-more-games-2'),page+' refreshes final-polish.css');
// The Labs cover inside More Games opens Labs, and Back from there returns to More Games on the Labs cover.
assert(shell.includes("if(entry.library&&library){openPanel('library',button,entry.hub);return;}"));
const open=shell.slice(shell.indexOf("    libraryParent=name==='library'"),shell.indexOf('\n',shell.indexOf("    libraryParent=name==='library'")));
const ctx={panel:{open:true,dataset:{panel:'library',hub:'games'}},libraryParent:null};vm.createContext(ctx);
ctx.name='library';ctx.hub='labs';vm.runInContext(open,ctx);assert.equal(ctx.libraryParent,'games','Labs from More Games remembers its parent');
ctx.panel={open:false,dataset:{}};vm.runInContext(open,ctx);assert.equal(ctx.libraryParent,null,'Labs opened fresh has no parent');
ctx.panel={open:true,dataset:{panel:'library',hub:'labs'}};ctx.hub='games';vm.runInContext(open,ctx);assert.equal(ctx.libraryParent,null);
const bstart=shell.indexOf('  function backPanel(){'),back=shell.slice(bstart,shell.indexOf('\n  }\n',bstart)+4);
const calls=[],labsTile={focus(){calls.push('focus labs')}};
const bctx={panel:{open:true,dataset:{panel:'library',hub:'labs'},close(){calls.push('close')}},libraryParent:'games',tone(){},resumeParent:null,launcher:{querySelector:()=>null},openPanel:(n,o,h)=>calls.push([n,h]),panelBody:{querySelector:s=>s.includes('labs')?labsTile:null}};
vm.createContext(bctx);vm.runInContext(back+'backPanel();',bctx);assert.deepEqual(calls,[['library','games'],'focus labs']);
calls.length=0;bctx.libraryParent=null;vm.runInContext(back+'backPanel();',bctx);assert.deepEqual(calls,['close'],'More Games Back still goes home');
console.log('More Games and Labs: full-screen pages, covers fill the screen at laptop and TV sizes, Labs opens from More Games and Back returns there.');
