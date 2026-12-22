const assert=require('node:assert/strict'),fs=require('node:fs');
const Tour=require('../dist/golf-tour.js');require('../dist/golf-track.js');const W=require('../dist/golf-world.js');
for(const n of ['architecture','vegetation'])assert(fs.statSync('dist/golf-textures/'+n+'.webp').size>200000);
let maxVertices=0,plants=0;
function inside(a,b,c,x,z){const orient=(p,q)=>(q[0]-p[0])*(z-p[2])-(q[2]-p[2])*(x-p[0]);const p=orient(a,b),q=orient(b,c),r=orient(c,a);return (p>1e-7&&q>1e-7&&r>1e-7)||(p< -1e-7&&q< -1e-7&&r< -1e-7)}
for(let w=0;w<5;w++)for(let i=0;i<18;i++){
 const h=Tour.hole(w,i,'relaxed'),{mesh}=W.scene(h),data=mesh.data;
 assert(mesh.plants>25,h.name+' missing photo vegetation');plants+=mesh.plants;
 assert.equal(data.length%30,0);assert(data.every(Number.isFinite));
 maxVertices=Math.max(maxVertices,data.length/10);let covering=0;
 // A true cutout: no turf triangle may cover the cup center, nor any
 // turf triangle cover a point just inside the puttable cup ring.
 const cx=W.math.X(h.cup.x),cz=W.math.Z(h.cup.y),sample=[[cx,cz],[cx+.19,cz+.08],[cx-.12,cz-.12]];
 for(let j=0;j<data.length;j+=30)if(data[j+9]===1){
  const a=data.slice(j,j+3),b=data.slice(j+10,j+13),c=data.slice(j+20,j+23);
  if(Math.min(a[0],b[0],c[0])>cx+.3||Math.max(a[0],b[0],c[0])<cx-.3||Math.min(a[2],b[2],c[2])>cz+.3||Math.max(a[2],b[2],c[2])<cz-.3)continue;
  for(const [x,z] of sample)if(inside(a,b,c,x,z))covering++;
 }
 assert.equal(covering,0,h.name+' turf covers real cup');
}
assert(maxVertices<270000,'scene geometry budget exceeded: '+maxVertices);
console.log('V26: all 90 tour cups clear, '+plants+' original foliage cards; max '+maxVertices+' vertices per hole, architecture and vegetation textures present.');
