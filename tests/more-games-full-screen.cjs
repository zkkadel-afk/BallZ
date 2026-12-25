const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync('dist/console-controls/final-polish.css','utf8');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const sel='#bzPanel[data-panel=library][data-hub=games]';
const rule=s=>{const i=css.indexOf(s+'{');assert(i>=0,'missing rule '+s);return css.slice(i,css.indexOf('}',i));};
// More Games (hub "games") is the only library hub that becomes a full page; Labs keeps its box.
assert(shell.includes("if(name==='library')panel.dataset.hub=hub"),'library panel records its hub');
const page=rule(':root #bzConsole '+sel);
for(const bit of ['position:fixed','inset:0','width:100%','height:100%','max-width:none','max-height:none','border-radius:0'])assert(page.includes(bit),'full-screen page needs '+bit);
assert(rule(':root #bzConsole '+sel+'[open]').includes('display:flex'),'only an open page is shown');
assert(!/#bzPanel\[data-panel=library\]\[data-hub=games\]\{[^}]*display:flex/.test(css),'closed dialog must stay hidden');
// The grid grows to fill the space: four across, two rows, cover shape between 1.45 and 1.3.
const grid=rule(':root #bzConsole '+sel+' .bz-library-ready');
assert(grid.includes('--mg-cols:4')&&grid.includes('--mg-rows:2'));
assert(grid.includes('100cqw')&&grid.includes('100cqh')&&grid.includes('* 1.45')&&grid.includes('/ 1.3'));
assert(rule(':root #bzConsole '+sel+' #bzPanelBody').includes('container-type:size'));
assert(css.includes('--mg-cols:3;--mg-rows:3'),'medium windows use three across');
assert(css.includes('--mg-cols:2;width:100%'),'phones scroll two big covers across');
assert(!css.includes('[data-hub=labs]{position:fixed'),'Labs is unchanged');
for(const page of ['dist/index.html','dist/putt-club.html'])assert(fs.readFileSync(page,'utf8').includes('final-polish.css?v=targeted-layout-1-no-saved-race-1-full-more-games-1'),page+' refreshes final-polish.css');
console.log('More Games: full-screen page, covers fill the screen at laptop and TV sizes, Labs unchanged.');
