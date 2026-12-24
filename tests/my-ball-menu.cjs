const {asset,before}=require('./helpers/versioned-assets.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const shell=fs.readFileSync('dist/console-shell/console.js','utf8');
const controller=shell.slice(shell.indexOf("}else if(name==='controller'){"),shell.indexOf("      const sound=menuButton"));
const controls=fs.readFileSync('dist/console-controls/menu-controls.js','utf8');
assert(controller.includes("slot.textContent='Your ball'"));
assert(controller.includes('slots.append(connection)'));
assert(!controller.includes('mountGuest'),'single-ball My Ball has no second-ball connection slot');
assert(shell.includes('controllers.hidden=!show')&&shell.includes('show=!!(snapshot?.primary.ready||snapshot?.secondary.busy)')&&shell.includes('if(show&&controllers.hidden)controllers.open=true')&&shell.includes('controllers.open&&!controllers.hidden'),'2-Ball pairing needs ball 1, then opens ready to use');
assert(!controller.includes('Future multiplayer'),'no unavailable second slot');
assert(!controller.includes('navigator.bluetooth.requestDevice'));
assert(controller.includes("$('recenter').click()")&&controller.includes("$('changeBall')?.click()"));
assert(controller.includes("navigator.userActivation?.isActive===false"));
assert(controller.includes('cancelSwitch.focus'));
assert(controller.includes("document.createElement('details')")&&controller.includes("summary.textContent='Grown-ups'"));
for(const route of ['studio','lab','remote'])assert(controller.includes("()=>route('"+route+"')"));
assert(controller.includes("window.BallZMyBall?.nickname()")&&controls.includes("profileStore?.read(playerProfile()).nickname"));
assert(controls.includes("['console','settings','my-ball','controller','multiplayer','resume'].includes(shellPanel.dataset.panel)"));
assert(controls.includes("details:not([open])")&&controls.includes("list.indexOf(get('bzPanelBody').querySelector('[data-bz-practice]'))"));
assert(controls.includes("startPractice();}else{shellPanel.close();openGuide(null);}"));
for(const file of ['index.html','putt-club.html']){
 const html=fs.readFileSync('dist/'+file,'utf8');
 assert(html.includes('</span> My Ball</button>'));
 for(const file of ['console-shell/console.css','console-shell/console.js','console-controls/menu-controls.js','console-controls/menu-controls.css','console-controls/player-profile.js','console-controls/connection-ux.js','console-controls/connection-ux.css'])asset(html,file);
}
new vm.Script(shell);new vm.Script(controls);
console.log('My Ball: simple primary actions, existing connection and alignment delegates, nickname, collapsed advanced routes, safe motion focus, opt-in second-ball slot restricted to multiplayer, mirrored releases.');
