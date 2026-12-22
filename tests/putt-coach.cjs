const assert=require('node:assert/strict'),fs=require('node:fs');
for(const name of ['index','putt-club']){
 const html=fs.readFileSync('dist/'+name+'.html','utf8'),golf=html.slice(html.indexOf('<section id="golf"'),html.indexOf('<section id="price"'));
 assert(golf.indexOf('id="golfCoachTop"')<golf.indexOf('id="golfBottom"'));
 assert(golf.includes('golf-dot green"></span> Lock aim'));
 assert(!golf.includes('Next hole · blue tap'));assert(!golf.includes('Tap green to reset the shot'));
 for(const id of ['golfCoachTop','golfCoachTitle','golfCoachDetail','golfCoachAction','golfCoachMeter'])assert.equal((golf.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
}
const {steps}=require('../dist/console-controls/game-guides.js');
assert.equal(steps.golf.find(x=>x.kind==='lock').title,'Tap green to lock');
assert.equal(steps.golf.find(x=>x.kind==='putt').title,'Tap green to putt');
assert.equal(steps.price.find(x=>x.kind==='price-lock').title,'Tap green to lock');
const css=fs.readFileSync('dist/console-controls/putt-motion.css','utf8');
assert(css.includes('golf-coach-top:not([hidden])'));assert(css.includes('transform:rotate(-90deg)'));assert(css.includes('.golf-coach-action:not([hidden])'));
console.log('Both site entry points: top physical coach, unique control IDs, correct green action, pose visual, and matching optional tutorial labels.');
