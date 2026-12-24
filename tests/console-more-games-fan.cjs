// The More Games shelf card shows a fanned hand of the newer games inside it, with a New badge.
const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync('dist/console-shell/console.css','utf8');
const js=fs.readFileSync('dist/console-shell/console.js','utf8');
const html=fs.readFileSync('dist/index.html','utf8');
const rule=sel=>{const i=css.indexOf(sel+'{');assert(i>=0,'missing rule '+sel);return css.slice(i,css.indexOf('}',i));};
const fan={left:'candy-olympics',mid:'eight-ballz',right:'earthball'};
for(const [side,art] of Object.entries(fan)){
  assert.match(rule('#bzConsole .bz-more-art .bz-fan-'+side),new RegExp('art/thumb/'+art+'\\.webp'),side+' card shows '+art);
  assert(fs.existsSync('dist/console-shell/art/thumb/'+art+'.webp'),art+' thumb exists');
  assert(fs.existsSync('dist/console-shell/art/'+art+'.webp')&&fs.existsSync('dist/console-shell/art/mobile/'+art+'.webp'),art+' hero art exists');
}
const moreRules=css.split('}').filter(r=>r.includes('bz-more-art')||r.includes('data-art="more-games"')).join('}');
assert(!/price-this|trivia/.test(moreRules),'More Games art no longer shows the Price This cart or the Trivia question mark');
for(const art of Object.values(fan))assert(moreRules.includes('art/'+art+'.webp')&&moreRules.includes('art/mobile/'+art+'.webp'),'backdrop shows '+art+' on TV and mobile');
const tile=html.slice(html.indexOf('data-game="more-games"'),html.indexOf('</button>',html.indexOf('data-game="more-games"')));
for(const side of Object.keys(fan))assert(tile.includes('bz-fan bz-fan-'+side),'static tile has '+side+' card');
assert(/<span class="bz-tile-new" aria-hidden="true">New<\/span>/.test(tile),'static tile has a New badge');
assert(/class="bz-tile-name">More Games</.test(tile),'title unchanged');
assert(/\['left','mid','right'\]/.test(js)&&js.includes("'bz-fan bz-fan-'+side"),'built tile gets the same fan');
assert(js.includes("fresh.className='bz-tile-new'")&&js.includes("fresh.textContent='New'"),'built tile gets the New badge');
assert(/hub!=='labs'/.test(js),'Labs keeps its own art');
console.log('console-more-games-fan ok');
