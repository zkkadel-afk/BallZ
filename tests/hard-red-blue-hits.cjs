/* Synthetic regression built on recorded red and blue hits, scaled up. Hard
   side hits count once, whatever the ball does next. Not live hardware testing
   and not advice to strike the ball hard. */
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const {ImpactDetector:I,ShakeDetector:S}=require('../dist/motion-events.js'),Menu=require('../dist/console-controls/motion-menu-core.js');globalThis.BallZMenuMotion=Menu;
const {MotionInput}=require('../dist/internet-engine.js');
const caps=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname,'fixtures/prototype-round3-replay.json.gz')))).captures,G=9.81,dt=1/800;
const on={};for(const c of ['red','blue']){const rows=caps.find(x=>x.id===c).rows,t=new I('sensitive');on[c]={rows,at:[]};rows.forEach(r=>{const h=t.push(r.slice(0,3),r.slice(3,6));if(h)on[c].at.push(h.sample)})}
function hit(c,{k=2,off=0,float=0,spin=0,grab=0,move=0,lead=.5}={},n){const {rows,at}=on[c],o=at[n%at.length],L=off*Math.PI/180*(c==='red'?-1:1),fl=Math.round(float/dt),w=10,out=[];
 const base=rows.slice(o-60,o-20).reduce((v,r)=>v.map((q,j)=>q+r[j]/40),[0,0,0]);const az=n*1.3;
 for(let i=-Math.round(lead/dt);i<880;i++){let a=[...base],g=[.05,.02,.03];
  if(move){a=a.map((v,j)=>v+move*G*.25*Math.sin(w*i*dt+j));g=[move*1.5*Math.sin(w*i*dt),move,move*.8*Math.cos(w*i*dt)]}
  if(i>=-8&&i<60){let v=[0,1,2].map(j=>(rows[o+i][j]-base[j])*k);
   // lean the blow off the pole toward the groove
   const s=Math.sin(Math.abs(L)),q=Math.cos(L);v=[v[0]*q+Math.abs(v[1])*s*Math.cos(az),v[1]*q,v[2]*q+Math.abs(v[1])*s*Math.sin(az)];a=a.map((x,j)=>x+v[j])}
  if(fl&&i>=12&&i<12+fl)a=a.map((x,j)=>x-base[j]*.93*(i<18?(i-12)/6:1));
  if(spin&&i>=2){const s=spin*Math.exp(-Math.max(0,i-12-fl)*dt/.12);g=[s*.6,s*.3,s*.74]}
  if(grab&&i>=12+fl&&i<22+fl){const s=Math.sin(Math.PI*(i-12-fl+.5)/10);a=a.map((x,j)=>x+base[j]/G*grab*G*s)}
  out.push([a.map(v=>Math.max(-32*G,Math.min(32*G,v))),g])}
 return {wave:out,up:base.map(v=>v/Math.hypot(...base))}}
const menu=(p,{wave,up})=>{const n=new Menu.ButtonNavigation(new MotionInput({Impact:I,Shake:S}),S);n.setGameplayPause(p);n.start();const e=[];for(const[a,g]of wave){n.push(a,g,dt,up);const r=n.frame();if(r.action)e.push(r.action)}return e};
const game=({wave})=>{const m=new MotionInput({Impact:I,Shake:S,gameplayPause:true});m.start();const e=[];for(const[a,g]of wave){m.push(a,g,dt,'pole');for(const x of m.drain().events)e.push(x.color||x.type)}return e};
const cases={'as recorded':{k:1},'big hit':{},'huge hit':{k:4},'no pause first':{lead:.12},'while moving':{move:1},'jolt':{float:.06,spin:10},'pops out and is caught':{float:.15,spin:15,grab:8},'spins away':{spin:20},'30 degrees off the tip':{off:30},'everything at once':{move:1.6,float:.09,spin:14,grab:6,off:30}};
for(const [name,options] of Object.entries(cases))for(const color of ['red','blue'])for(let n=0;n<10;n++){
 const h=hit(color,options,n),red=color==='red';
 assert.deepEqual(menu(false,h),[red?'right':'left'],color+' menu: '+name);
 assert.deepEqual(menu(true,h),[red?'left':'right'],color+' in-game screen: '+name);
 assert.deepEqual(game(h),[color],color+' game: '+name);
}
console.log('Hard red and blue hits: scaled real hits count exactly once in menus, in-game screens and games; catching the ball afterwards never presses green.');
