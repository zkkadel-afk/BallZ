const assert=require('node:assert/strict');
const {parse,face}=require('../dist/console-controls/menu-key.js');
for(const [entry,out] of [
 ['Tap red · Previous',['red','Previous']],
 ['Blue Next',['blue','Next']],
 ['Tap green Choose',['green','Choose']],
 ['Shake or tiny toss · Back',['both','Back']],
 ['Shake or toss · Back',['both','Back']],
 ['Toss & catch · Back',['toss','Back']],
 ['Shake to close · Toss to go back',['shake+toss','']],
 ['Shake · Options',['shake','Options']],
 ['Tiny toss · Back',['toss','Back']],
 ['Shake to close · Tiny toss to go back',['shake+toss','']],
 ['← → / ↑ ↓ Choose',['key','Browse','← → / ↑ ↓']],
 ['Enter · Select',['key','Choose','Enter']],
 ['Esc · Back',['key','Back','Esc']],
 ['Tap red · Game setup',['red','Game setup']],
 ['Tap green · Bonus',['green','Bonus']]
])assert.deepEqual(parse(entry),out);
assert.equal(parse('Small toss · 1 spin any direction'),null,'gameplay cues stay unchanged');
assert.match(face('red','Previous'),/Tap red/);
assert.match(face('toss','Back'),/<b>Back<\/b><small>Toss<\/small>/);
assert.doesNotMatch(face('both','Back'),/tiny/i);
assert.match(face('red','Previous'),/bz-gesture-ball/);
assert.match(face('key','Choose','Enter'),/Enter/);
assert.match(face('blue','<test>'),/&lt;test&gt;/);
console.log('Shared Ball2 menu key: accurate color/gesture mapping, keyboard fallback, gameplay untouched, safe markup.');
