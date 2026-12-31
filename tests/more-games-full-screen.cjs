const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const css=fs.readFileSync('dist/console-controls/final-polish.css','utf8');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const sel=':root #bzConsole #bzPanel[data-panel=library]';
const rule=s=>{const i=css.indexOf(s+'{');assert(i>=0,'missing rule '+s);return css.slice(i,css.indexOf('}',i));};
// More Games and Labs are full-screen pages in the home page's style.
const page=rule(sel);
for(const bit of ['position:fixed','inset:0','width:100%','height:100%','max-width:none','max-height:none','border-radius:0'])assert(page.includes(bit),'full-screen page needs '+bit);
assert(!page.includes('display:flex'),'closed dialog must stay hidden');
assert(rule(sel+'[open]').includes('display:flex'),'only an open page is shown');
// Every cover shows at once: two rows of five for nine covers, one row of three for Labs.
assert(page.includes('--cols:4;--rows:2')&&page.includes('--tw:min(')&&page.includes('--gh:'));
assert(rule(sel+':has(.bz-library-ready>:nth-child(9))').includes('--cols:5;--rows:2'));
assert(rule(sel+':not(:has(.bz-library-ready>:nth-child(4)))').includes('--cols:3'));
assert(rule(sel+' .bz-library-ready').includes('grid-template-columns:repeat(var(--cols),var(--tw))'));
assert(rule(sel+' .bz-tile').includes('aspect-ratio:16/9'));
// The art stops where the covers begin and fades out, so nothing in it hides behind them.
const hero=rule(sel+' .bz-library-hero');
assert(hero.includes('height:calc(100% - var(--gh) - var(--key-h)')&&hero.includes('mask-image:linear-gradient('));
assert(css.includes("content:'●  TAP GREEN'"),'the chosen cover says Tap green, as on home');
assert(rule(sel+' :is(.bz-panel-keys,.bz-quick-key)').includes('display:none'),'the home ball key replaces the panel key');
assert(css.includes('--cols:2!important'),'phones scroll two covers across');
for(const page of ['dist/index.html','dist/putt-club.html']){const html=fs.readFileSync(page,'utf8');assert(html.includes('final-polish.css?v=targeted-layout-1-no-saved-race-1-full-more-games-3-home-look-1-more-tidy-1'),page+' refreshes final-polish.css');assert(html.includes('labs-in-more-1-home-look-1-more-tidy-1'),page+' refreshes console.js');}
// The page shows the chosen game's art, name and line, the BallZ header and the home key (Home and Back), with no "1 of 9".
assert(shell.includes("hero.className='bz-library-hero'")&&shell.includes("copy.className='bz-library-copy'"));
assert(shell.includes("const heroName=entry.library?entry.id:entry.image||'more-games';heroArt.src=art(heroName);heroArt.style.objectPosition=heroFocus[heroName]||'';")&&shell.includes('heroTitle.textContent=entry.title')&&shell.includes("heroDesc.textContent=entry.desc||''"));
assert(shell.includes("label('menu','Home');label('back','Back')"));
// One Back on the page: the key's Back takes a click, and the header's Back is hidden here.
assert(shell.includes("backStep.addEventListener('click',backPanel)"),'the key Back works with a click');
assert(rule(sel+' .bz-close').includes('display:none'),'no second Back in the header');
// Every cover's subject is framed above the covers.
for(const n of ['ball-pet','trivia','price-this','eight-ballz','big-catch','earthball','pass-party','smash-shop','grown-ups','labs'])assert(new RegExp("['\\s{,]"+n.replace('-','\\-')+"'?:'63% \\d+%'").test(shell),n+' hero focus');
assert(shell.includes("brand.className='bz-panel-brand'")&&shell.includes("status.className='bz-panel-status'"));
assert(!/ OF ' *\+|' of '\s*\+\s*list/.test(shell),'no position count');
assert(shell.includes("libraryWatch=new MutationObserver(show)")&&shell.includes('libraryWatch?.disconnect();libraryWatch=null;\n    panelBody.replaceChildren();\n    if(name===\'library\')'),'art follows the ball cursor and stops watching when the page changes');
// The Labs cover inside More Games opens Labs, and Back from there returns to More Games on the Labs cover.
assert(shell.includes("if(entry.library&&library){openPanel('library',button,entry.hub);return;}"));
assert(shell.includes("hub==='labs'?(libraryParent?'More Games  ›  Labs':'Labs')"));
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
console.log('More Games and Labs: home-style full-screen pages, every cover on one screen, art above the covers, home key, Labs inside More Games with Back to it.');
