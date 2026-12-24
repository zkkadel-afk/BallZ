const assert=require('node:assert/strict'),fs=require('node:fs');
const C=require('../dist/putt-camera');
const data=[];
function tri(a,b,c){for(const p of [a,b,c])data.push(...p,0,0,0,1,1,1,0)}
tri([2,.8,.04],[2,1.5,.04],[2,1.5,.17]);
tri([2,.8,.04],[2,1.5,.17],[2,.8,.17]);
const idx=C.visibilityIndex(data),eye=[0,2,0],ball=[4,.3,0],look=[4,.3,0];
assert(!C.obstructed(idx,eye,ball));
assert(C.obstructed(idx,eye,[4,.3,.19]),'post covers the edge of the ball');
const corrected=C.clearView(idx,eye,look,ball,{margin:.19,shoulder:true});
assert(!corrected.blocked);assert.notDeepEqual(corrected.eye,eye);
assert(!C.obstructed(idx,corrected.eye,ball));
assert.deepEqual(C.clearView(idx,eye,look,ball).eye,eye,'unobstructed non-address shot unchanged');
const css=fs.readFileSync('dist/putt-experience.css','utf8');
assert.match(css,/not\(\[data-paused=true\]\).*\[data-medal=ace\]:not\(\[hidden\]\)\{\s*position:absolute;inset:0;width:100%;height:100%/);
assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
const connectCss=fs.readFileSync('dist/console-controls/connection-ux.css','utf8');
assert.match(connectCss,/inset:50% auto auto 50%;transform:translate\(-50%,-50%\)/);
assert.match(connectCss,/#calibration:not\(\[hidden\]\)\) > \.bar \.bz-connection-ux\{visibility:hidden\}/);
// The connection intro deliberately restored optional short speech. Keep
// actual game guides silent, and verify practice voice honors mute/visibility.
const menu=fs.readFileSync('dist/console-controls/menu-controls.js','utf8'),guides=fs.readFileSync('dist/console-controls/game-guides.js','utf8');
assert(!/speechSynthesis|SpeechSynthesisUtterance|Hear the instruction/.test(guides));
const voice=fs.readFileSync('dist/console-shell/ballz-voice.js','utf8');assert(menu.includes("window.BallZVoice?.speak(words,{channel:'practice'")&&voice.includes('hidden:()=>doc.hidden')&&voice.includes('muted:()=>!!win.BallZMasterSound'));
assert(menu.includes('if(muted)stopPracticeVoice()'));
assert(menu.includes('stopPracticeVoice(finishToss);if(practice.open)practice.close();'));
assert(menu.includes('paintCharge(step);speakPractice(move[3])'));
require('../dist/putt-sound');const a=PuttSound.sample('crowd');
assert.equal(a.length,Math.round(PuttSound.rate*2.05));
assert(a.every(Number.isFinite));assert(a.some(x=>Math.abs(x)>.03));assert(Math.abs(a.at(-1))<.02);
console.log('V81 partial post clearance, full-stage ace-only styling, centered pairing, silent game guides and mute-aware practice voice, distant applause envelope passed.');
