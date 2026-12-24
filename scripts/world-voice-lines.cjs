// Spin the World: every Ryan line the game can say, in a fixed order.
// `text` is what the screen shows and the cue key; `say` is the exact words
// sent to the voice model (accents spelled plainly so Ryan reads them well).
// Usage: node scripts/world-voice-lines.cjs  > lines.json
const path=require('path'),root=path.join(__dirname,'..');
require(path.join(root,'dist/world/world-geo-data.js'));
const W=require(path.join(root,'dist/world/places.js'));
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ø/g,'o').replace(/Ø/g,'O');
const slug=s=>plain(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,48);
const GENERIC=[
 ['spin','Spin your ball!'],
 ['zoom','Tap red to zoom in. Tap blue to zoom out.'],
 ['shake','Shake to fly back to space!'],
 ['space','Back to space!'],
 ['stop','Where will it stop?'],
 ['closer','Tap green to look closer.']
];
function lines(){
 const out=[],seen=new Set();
 const add=(kind,text)=>{const key=text.toLowerCase();if(seen.has(key))return;seen.add(key);const n=out.length+1;out.push({n,kind,text,say:plain(text),asset:'ryan-world-'+String(n).padStart(3,'0')+'-'+slug(text.replace(/^You found /,''))+'.mp3'});};
 for(const [,t] of GENERIC)add('coach',t);
 for(const p of W.places)add('found','You found '+W.spoken(p)+'!');
 for(const r of globalThis.BallZWorldGeoData.regions)add('found','You found '+r[0]+'!');
 // Recorded later, for free flight, so the numbered clips above keep their names.
 out.push({n:901,kind:'coach',text:'Lean the ball to fly!',say:'Lean the ball to fly!',asset:'ryan-world-fly-lean.mp3'},{n:902,kind:'coach',text:'Tap green to visit!',say:'Tap green to visit!',asset:'ryan-world-fly-visit.mp3'});
 return out;
}
module.exports={lines,GENERIC,plain};
if(require.main===module)process.stdout.write(JSON.stringify(lines(),null,1)+'\n');
