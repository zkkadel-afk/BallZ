const assert=require('node:assert/strict'),fs=require('node:fs');
const {mount,lessons}=require('../dist/console-controls/putt-space-prompt.js');
const {RollLabInput,pose}=require('../dist/roll-lab-core.js');
class Node{
 constructor(){this.dataset={};this.attrs={};this.open=false;this.listeners={};this.isConnected=true;this.children=[];this.nodes={};this.classList={toggle(){}};}
 setAttribute(k,v){this.attrs[k]=v;} focus(){} addEventListener(k,fn){this.listeners[k]=fn;} click(){this.onclick?.();}
 showModal(){this.open=true;} close(){this.open=false;}
 querySelector(s){return this.nodes[s]??=new Node();}
 append(...n){this.children.push(...n);} replaceChildren(){this.children=[];}
}
const dialog=new Node(),doc={createElement:tag=>tag==='dialog'?dialog:new Node(),activeElement:new Node(),body:new Node()};
let current='compact',selections=[];
const spaces={get:()=>current,set:v=>{current=v}};
let clock=0;const {create:gate}=require('../dist/console-controls/instruction-gate.js');
const prompt=mount({BallZInstructionGate:{create:o=>gate({...o,now:()=>clock})},BallZRollLab:{RollLabInput,pose},BallZPuttMotion:require('../dist/putt-motion.js')},doc,spaces);
function show(){assert(prompt.show(s=>selections.push({...s})));assert(prompt.open);clock+=2300;}
function select(){clock+=2300;assert(prompt.action('select'));}
function finish(style){for(let i=0;i<lessons(style).length;i++){assert(prompt.open);assert.equal(selections.length,0);const instruction=dialog.dataset.instruction;prompt.action('select');assert.equal(dialog.dataset.instruction,instruction,'immediate green cannot advance');select();}assert(!prompt.open);}
show();assert.equal(selections.length,0);assert.equal(dialog.dataset.step,'mode');select();assert.equal(dialog.dataset.step,'lesson');
finish('roll');assert.deepEqual(selections.pop(),{style:'roll'});
show();clock+=2300;prompt.action('menu');assert(prompt.open&&dialog.dataset.step==='mode','undisplayed shake cannot leave setup');prompt.action('right');select();finish('toss');assert.deepEqual(selections.pop(),{style:'toss'});
show();select();prompt.action('back');assert.equal(dialog.dataset.step,'ready','caught toss skips immediately during lesson narration');assert.equal(selections.length,0,'a skip never launches');dialog.querySelector('[data-space-cancel]').onclick();assert.equal(dialog.dataset.step,'mode');clock+=2300;prompt.action('back');assert(!prompt.open);
show();prompt.observe('home',true);assert(!prompt.open);show();prompt.observe('golf',false);assert(!prompt.open);
// Tutorial and gameplay share the same detector and useful readiness/retry cues.
show();prompt.action('right');select();for(let i=0;i<3;i++){select();}
clock+=2300;const feedback=dialog.querySelector('.bz-space-feedback');
function tossSamples(a,seconds){for(let i=0;i<Math.ceil(seconds*800);i++)prompt.sample(a,[0,0,0],[1,0,0,0],1/800);}
assert.equal(feedback.textContent,'Toss gently.');
tossSamples([0,9.81,0],.19);assert.equal(feedback.textContent,'Ready — toss gently.');
tossSamples([0,11.81,0],.08);tossSamples([0,0,0],.05);assert.match(feedback.textContent,/not counted/);
tossSamples([0,9.81,0],.19);assert.equal(feedback.textContent,'Try tossing again.');
tossSamples([0,13.81,0],.11);tossSamples([0,0,0],.05);assert.equal(feedback.textContent,'Toss registered!');
tossSamples([0,0,0],.05);tossSamples([0,28,0],.01);tossSamples([0,9.81,0],.34);
assert.equal(feedback.textContent,'Toss registered!');assert.equal(feedback.dataset.detected,'true');const held=dialog.dataset.instruction;prompt.action('select');assert.equal(dialog.dataset.instruction,held,'rebound green cannot advance');clock+=5000;assert.equal(dialog.dataset.instruction,held,'no automatic advance after a successful toss');prompt.action('select');assert.notEqual(dialog.dataset.instruction,held);prompt.observe('home',true);
for(const f of ['index','putt-club']){
 const html=fs.readFileSync('dist/'+f+'.html','utf8');assert(html.includes('putt-space-prompt.js?'));assert(html.indexOf('putt-space-prompt.js?')<html.indexOf('menu-controls.js?'));
}
console.log('ROLL/TOSS, controls, all full-screen instructions, manual continuation, back, disconnect and route isolation passed.');

// New explicit seated mode and saved-round protection, including guest demos.
show();prompt.action('right');prompt.action('right');select();finish('seated');assert.deepEqual(selections.pop(),{style:'twist',space:'seated'});
assert(prompt.show(s=>selections.push(s),{physical:false,replace:true}));assert.equal(dialog.dataset.step,'replace');prompt.observe('golf',false,'guest');assert(prompt.open);select();assert(!prompt.open);assert.equal(selections.length,0);
assert(prompt.show(s=>selections.push(s),{physical:false,replace:true}));clock+=2300;prompt.action('right');select();assert(!prompt.open);assert.equal(selections.pop(),null);
assert(prompt.show(s=>selections.push(s),{physical:true,replace:true}));clock+=2300;prompt.action('right');select();assert.equal(dialog.dataset.step,'mode');assert.equal(selections.length,0);clock+=2300;prompt.action('back');assert(!prompt.open);
console.log('Seated uses precision only; new-round confirmation defaults to keeping saved progress for both guest and connected players.');

show();prompt.action('right');select();select();select();
const before=dialog.dataset.instruction;clock+=2300;prompt.action('left');assert.notEqual(dialog.dataset.instruction,before);assert.equal(dialog.dataset.step,'lesson');
const rewound=dialog.dataset.instruction;prompt.action('left');assert.equal(dialog.dataset.instruction,rewound,'a repeated tap cannot rewind again until new step is readable');
clock+=2300;prompt.action('left');assert.equal(dialog.dataset.instruction,'lesson:0');
clock+=2300;prompt.action('left');assert.equal(dialog.dataset.step,'mode');assert(prompt.open);
console.log('Putt Club physical red Back rewinds a lesson, then returns to play-style choices without closing.');

clock+=2300;prompt.action('select');assert.equal(dialog.dataset.step,'lesson');select();const prior=dialog.dataset.instruction;clock+=2300;prompt.action('menu');assert.notEqual(dialog.dataset.instruction,prior,'shake rewinds one lesson');clock+=2300;prompt.action('back');assert.equal(dialog.dataset.step,'ready','one toss skips to ready');assert.equal(selections.length,0,'skip does not launch');prompt.observe('home',true);

// Real toss lesson and menu use separate timers: a valid menu Back must
// not wait for, or be eaten by, the slower practice detector.
show();prompt.action('right');select();for(let i=0;i<3;i++)select();clock+=2300;
assert.equal(dialog.dataset.instruction,'lesson:3');
tossSamples([0,9.81,0],.20);tossSamples([0,13.81,0],.11);tossSamples([0,0,0],.12);tossSamples([0,21,0],.018);tossSamples([0,9.81,0],.17);
assert.equal(dialog.querySelector('.bz-space-feedback').textContent,'Toss registered!');
assert(prompt.canSkip);prompt.action('back');assert.equal(dialog.dataset.step,'ready');assert.equal(selections.length,0);prompt.observe('home',true);
console.log('Caught menu toss skips even while the independent toss-power tutorial is waiting for recovery.');
