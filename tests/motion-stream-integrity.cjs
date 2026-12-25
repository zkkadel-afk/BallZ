/* A lost or repeated Bluetooth packet (or a header resent mid-stream) used to
   scramble the compressed Ball2 stream for good without any error: a still
   ball spun wildly on screen and no reconnect started. The decoder now
   refuses a scrambled stream, the engine restarts it, and a resting ball
   re-measures its gyro bias so it never turns on screen by itself. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');

// Minimal encoder for the same version-3 format the decoder reads.
function header(first=0xdc){const h=new Uint8Array(63);h.set([first,3,0,0,0,0x82,0x82,0x82,0,0x82,0x82,0x82,0,0x82,0x82,0x82,7]);return h;}
function encode(seconds,signal){
 const h=header(),cfg=[5,6,7,9,10,11,13,14,15].map(i=>h[i]),intervals=[h[8],h[12],h[16]],dv=new DataView(h.buffer);
 const state=Array.from({length:9},(_,i)=>[dv.getInt16(27+i*4,true),dv.getInt16(29+i*4,true)]);
 let slot=h[21],kind=h[22],bits=[],buf=[];const chunks=[h];
 const write=(n,v)=>{for(let i=n-1;i>=0;i--)bits.push((v>>i)&1);};
 const advance=()=>{for(;;){if(++kind>2){kind=0;slot=(slot+1)&255;}const s=intervals[kind];if(s!==255&&!(slot&((1<<s)-1)))return;}};
 const record=(k,values)=>{
  write(1,1);
  values.forEach((value,i)=>{
   const idx=k*3+i,shift=cfg[idx]&15,limit=cfg[idx]>>>4;let [q,d1]=state[idx];
   let d=Math.round(value/(1<<shift))-q-d1;d=Math.max(1-limit,Math.min(limit-1,d));
   if(d===0)write(1,1);else{write(Math.abs(d),0);write(1,1);write(1,d<0?1:0);}
   d1=(d1+d)<<16>>16;q=(q+d1)<<16>>16;state[idx]=[q,d1];
  });
  advance();
 };
 for(let n=0;n<seconds*800;n++){
  const [g,a]=signal(n/800);
  while(kind!==0)record(kind,[0,0,0]);
  record(0,g);record(1,a);
  const whole=bits.length>>3,bytes=new Uint8Array(whole);
  for(let i=0;i<whole*8;i++)bytes[i>>3]|=bits[i]<<(7-(i&7));
  bits=bits.slice(whole*8);buf.push(...bytes);
  while(buf.length>=20)chunks.push(Uint8Array.from(buf.splice(0,20)));
 }
 return chunks;
}
const clip=x=>Math.max(-32767,Math.min(32767,Math.round(x)));
const signals={
 still:t=>[[Math.round(Math.sin(t*50)*12),5,Math.round(Math.cos(t*37)*12)],[20,-10,1030+Math.round(Math.sin(t*90)*14)]],
 held:t=>[[Math.round(Math.sin(t*2)*400+Math.sin(t*61)*20),Math.round(Math.cos(t*1.3)*300),Math.round(Math.sin(t*47)*15)],[Math.round(Math.sin(t*.7)*300),Math.round(Math.cos(t*.9)*200),1000+Math.round(Math.sin(t*33)*25)]],
 // Spins at the gyro's limit (it saturates, never wraps) must stay valid.
 fullSpin:t=>[[clip(36000*Math.sin(t*.5)),clip(-36000*Math.sin(t*.4)),clip(20000*Math.sin(t*.9))],[clip(25000*Math.sin(t*.6)),clip(36000*Math.cos(t*.3)),1000]]
};
for(const file of ['../dist/decoder.js','../dist/release/worldtour-1/decoder.js']){
 const Decoder=require(file);
 const run=chunks=>{let n=0;const d=new Decoder(()=>n++);try{for(const c of chunks)d.feed(c);}catch(e){return {n,error:e.message};}return {n,error:null};};
 for(const [name,signal] of Object.entries(signals)){
  const clean=encode(name==='fullSpin'?40:20,signal),ok=run(clean);
  assert.equal(ok.error,null,file+' '+name+': a healthy stream decodes');assert(ok.n>15000);
  if(name==='fullSpin')continue;
  for(const at of [50,120,200,333]){
   const before=Math.round(at*20/1.05);
   const faults={dropped:c=>c.splice(at,1),repeated:c=>c.splice(at,0,c[at]),'header again':c=>c.splice(at,0,header())};
   for(const [fault,apply] of Object.entries(faults)){
    const chunks=clean.slice();apply(chunks);const r=run(chunks);
    assert.equal(r.error,'Motion stream scrambled',`${file} ${name}: a ${fault} packet is caught`);
    assert(r.n-before<8000,`${file} ${name}: ${fault} packet caught within 10 s of play (${r.n-before} samples)`);
    if(fault==='header again')assert(r.n-before<100,'a header in the middle of the stream is caught at once');
   }
  }
 }
}

// Engine: a scrambled stream restarts the link; rest re-measures the bias.
const read=f=>fs.readFileSync(f,'utf8');
function engine(){
 const nodes=new Map();
 const ctx=vm.createContext({navigator:{},document:{getElementById:id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:true});return nodes.get(id)},addEventListener(){}},window:{addEventListener(){}},localStorage:{getItem:()=>null,setItem(){},removeItem(){}},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},performance:{now:()=>0},console});
 vm.runInContext(read('dist/release/worldtour-1/calibration-profile.js')+'\n'+read('dist/release/worldtour-1/motion-events.js'),ctx);
 vm.runInContext(read('dist/engine.js'),ctx);
 const run=s=>vm.runInContext(s,ctx);
 run("var reasons=[];recoverLink=r=>{reasons.push(r);started=false;};device={id:'x',gatt:{connected:true,disconnect(){}}};wanted=true;started=true;armed=true;calDone=true;autoPending=false;q=[1,0,0,0];");
 return {run,ctx};
}
// Raw counts: rawGyro maps [g0,-g2,g1] to the body axes; rawAccel maps [a0,-a2,a1].
const GYRO=0.00244346;
const counts=rad=>Math.round(rad/GYRO);
{
 // A ball resting on a table, with the true gyro bias on the body y axis.
 const e=engine(),trueBias=[.012,.21,-.03];
 e.run('bias=[0.012,-0.12,-0.03]'); // wrong by 0.33 rad/s, as after a quick recovery taken while turning
 let seed=1;const noise=()=>((seed=(seed*16807)%2147483647)/2147483647-.5)*.05;
 const restRaw=()=>[[counts(trueBias[0]+noise()),counts(trueBias[2]+noise()),counts(-(trueBias[1]+noise()))],[0,0,-Math.round(9.81/.009535537)]];
 e.ctx.restRaw=restRaw;
 e.run('for(let i=0;i<799;i++){const [g,a]=restRaw();sample(g,a);}');
 const turning=e.run('Math.hypot(...gyro)');assert(turning>.25,'before the fix a still ball reads as turning');
 e.run('for(let i=0;i<10;i++){const [g,a]=restRaw();sample(g,a);}');
 assert(e.run('Math.hypot(...gyro)')<.06,'after one second of rest the still ball stops turning on screen');
 assert.equal(e.run('connectionReport().health.biasRefinements'),1);
 const before=e.run('q.slice()');e.run('for(let i=0;i<1600;i++){const [g,a]=restRaw();sample(g,a);}');
 const after=e.run('q');assert(Math.abs(before[0]*after[0]+before[1]*after[1]+before[2]*after[2]+before[3]*after[3])>.9999,'the on-screen ball holds still');
 assert.deepEqual([...e.run('reasons')],[]);
}
{
 // Held in a hand (tremor) or slowly turned: the bias is left alone.
 const e=engine();e.run('bias=[0,0,0]');
 e.ctx.held=i=>{const t=i/800;return [[counts(.4*Math.sin(t*9)),counts(.3*Math.cos(t*7)),counts(.5)],[Math.round(Math.sin(t*11)*40),-1020,Math.round(Math.cos(t*13)*40)]];};
 e.run('for(let i=0;i<4000;i++){const [g,a]=held(i);sample(g,a);}');
 assert.deepEqual([...e.run('bias')],[0,0,0],'a moving ball never becomes the bias');
 assert.equal(e.run('connectionReport().health.biasRefinements'),0);
}
{
 // Scrambled acceleration far from gravity for 4 s restarts the stream;
 // every recorded real movement (tosses, catches, rolls, hard hits, shakes)
 // passes through gravity often enough and never does.
 const e=engine(),zlib=require('node:zlib');
 const S=[0.009460614,0.009535537,0.0096242045];
 e.ctx.toRaw=r=>[[r[3]/GYRO,r[5]/GYRO,-r[4]/GYRO],[r[0]/S[0],r[2]/S[2],-r[1]/S[1]]];
 let rows=0;
 for(const f of ['prototype-flight-movement.json.gz','prototype-round3-replay.json.gz','prototype-sensitive-validation.json.gz']){
  for(const c of JSON.parse(zlib.gunzipSync(fs.readFileSync('tests/fixtures/'+f))).captures){
   e.ctx.rows=c.rows;rows+=c.rows.length;e.run('for(const r of rows){const [g,a]=toRaw(r);sample(g,a);}');
  }
 }
 assert(rows>100000);
 assert.deepEqual([...e.run('reasons')],[],'real play never looks scrambled');
 e.run('for(let i=0;i<3200;i++)sample([12278,0,0],[20000,-15000,9000]);');
 assert.deepEqual([...e.run('reasons')],['motion-stream-scrambled']);
}
{
 // The engine names a decoder's scrambled stream when it restarts the link.
 const e=engine();
 e.run("decoder={feed(){throw Error('Motion stream scrambled')}};");
 e.ctx.ev={target:{uuid:e.run('D'),value:new DataView(new Uint8Array([1,2,3]).buffer)}};
 e.run('packet(ev)');
 assert.deepEqual([...e.run('reasons')],['motion-stream-scrambled']);
}
console.log('Motion stream integrity: dropped, repeated and resent-header packets are caught, scrambled streams restart, and a resting ball stops turning.');
