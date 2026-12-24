const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync('dist/trivia/trivia-ui.js','utf8');
const rules=source.slice(source.indexOf(' function ids()'),source.indexOf(' function guestCard('));
const presentation=source.slice(source.indexOf(' function refreshCards()'),source.indexOf(' function refreshConnections('));
const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,{dataset:{}});return elements.get(id)};
const primaryState={id:'p',ready:false,phase:'disconnected',supported:true},guestState={id:'s',ready:false,connected:false,supported:true};
const sandbox={primary:()=>primaryState,link:{snapshot:()=>guestState},$ :get,document:{querySelectorAll:()=>[]},text:(el,value)=>el.textContent=value};
vm.createContext(sandbox);
vm.runInContext('let multiplayer=false,loading=false,match=null;'+rules+presentation+';this.check=(multi)=>{multiplayer=multi;refreshCards();return {ids:activeIds(),ready:requiredReady()};}',sandbox);
function verify(multi,primaryReady,guestReady,expectedReady,guestVisible){
 primaryState.ready=primaryReady;guestState.ready=guestReady;
 const info=sandbox.check(multi);
 assert.equal(info.ready,expectedReady);
 assert.equal(get('triviaStart').disabled,!expectedReady);
 assert.equal(get('triviaGuestSlot').hidden,!guestVisible);
 assert.equal(get('triviaPairing').hidden,!multi&&primaryReady,'ready solo card is redundant; retain connection recovery and duel setup');
 if(!multi){assert.equal(info.ids.length,1);assert(!/two balls|ball 2/i.test(get('triviaLobbyStatus').textContent));}
 else assert.equal(info.ids.length,2);
}
verify(false,false,false,false,false);
verify(false,true,false,true,false);
verify(false,true,true,true,false);
verify(true,false,false,false,true);
verify(true,false,true,false,true);
verify(true,true,false,false,true);
verify(true,true,true,true,true);
for(const path of ['dist/index.html','dist/putt-club.html']){
 const html=fs.readFileSync(path,'utf8');
 assert(html.includes('data-multiplayer="true" data-multi-page="trivia-duel"'));
 assert(html.includes('data-bz-panel="multiplayer"'));
 assert(html.includes('id="triviaGuestSlot" hidden'));
}
primaryState.ready=true;guestState.ready=true;guestState.id='p';assert.equal(sandbox.check(true).ready,false,'duel never accepts the same ball twice');
assert.equal(get('triviaStart').disabled,true);guestState.id='s';
primaryState.ready=false;sandbox.check(true);assert.match(get('triviaLobbyStatus').textContent,/1\. Connect Player 1/);assert.equal(get('triviaConnect1').textContent,'Connect ball 1');
primaryState.ready=true;sandbox.check(true);assert.match(get('triviaLobbyStatus').textContent,/Both players ready/);assert.equal(get('triviaStart').textContent,'Let’s play!');
console.log('Solo-first Trivia: solo accepts one ball; duel shows both player slots, guides setup in order and requires two distinct ready balls.');
