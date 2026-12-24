// The More Games shelf card and its backdrop use its own rendered cover, with a New badge.
const fs=require('node:fs'),assert=require('node:assert/strict');
const css=fs.readFileSync('dist/console-shell/console.css','utf8');
const js=fs.readFileSync('dist/console-shell/console.js','utf8');
for(const page of ['dist/index.html','dist/putt-club.html']){
  const html=fs.readFileSync(page,'utf8');
  const tile=html.slice(html.indexOf('data-game="more-games"'),html.indexOf('</button>',html.indexOf('data-game="more-games"')));
  assert(tile.includes('<span class="roadmap-art bz-more-art" aria-hidden="true"></span>'),page+': tile keeps its art span');
  assert(/class="bz-tile-name">More Games</.test(tile),page+': title unchanged');
  assert(tile.includes('<span class="bz-tile-new" aria-hidden="true">New</span>'),page+': New badge');
}
for(const f of ['','mobile/','thumb/'])assert(fs.existsSync('dist/console-shell/art/'+f+'more-games.webp'),f+'more-games.webp exists');
const moreRules=css.split('}').filter(r=>r.includes('bz-more-art')||r.includes('data-art="more-games"')).join('}');
assert(moreRules.includes('art/thumb/more-games.webp'),'tile uses the cover thumb');
assert(moreRules.includes('art/more-games.webp')&&moreRules.includes('art/mobile/more-games.webp'),'backdrop uses the cover on TV and phone');
assert(!/price-this|trivia/.test(moreRules),'no more Price This cart / Trivia question mark split');
assert(js.includes("fresh.className='bz-tile-new'")&&js.includes("fresh.textContent='New'"),'built tile gets the New badge');
console.log('console-more-games-cover ok');
