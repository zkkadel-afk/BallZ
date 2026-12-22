const assert=require('node:assert/strict'),fs=require('node:fs');
const Tour=require('../dist/golf-tour.js');require('../dist/golf-track.js');const W=require('../dist/golf-world.js');
const {X,Z,rollBasis,sinkPose,sandLift}=W.math;
const same=(a,b,t=1e-5)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
let basis=[[1,0,0],[0,1,0],[0,0,1]];
const rotated=rollBasis(basis,.30*Math.PI/2,0);
same(rotated[1][0],1);same(rotated[1][1],0);same(rotated[0][1],-1);
for(let i=0;i<2000;i++)basis=rollBasis(basis,.025*Math.sin(i*.07),.031*Math.cos(i*.12));
for(let i=0;i<3;i++)for(let j=0;j<3;j++)same(basis[i].reduce((s,v,k)=>s+v*basis[j][k],0),i===j?1:0);
assert.deepEqual(rollBasis(basis,15,3),basis,'teleport must not spin the ball');
const from=[1,0,1],cup=[1.5,0,1.5];
same(sinkPose(from,cup,0)[1],.30);same(sinkPose(from,cup,.18)[0],1.5);assert(sinkPose(from,cup,.37)[1]<-.30);
assert(fs.statSync('dist/golf-textures/turf.webp').size>150000);
function inside(data,j,x,z){
 const a=[data[j],data[j+2]],b=[data[j+10],data[j+12]],c=[data[j+20],data[j+22]];
 const o=(p,q)=>(q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0]);const p=o(a,b),q=o(b,c),r=o(c,a);return p>1e-8&&q>1e-8&&r>1e-8||p< -1e-8&&q< -1e-8&&r< -1e-8;
}
let samples=0,max=0;
for(let w=0;w<5;w++)for(let i=0;i<18;i++){
 const course=Tour.hole(w,i,'club'),{mesh}=W.scene(course),data=mesh.data;assert(data.every(Number.isFinite));max=Math.max(max,data.length/10);
 for(const [kind,list] of [['sand',course.sand],['water',course.water]]){
  for(const h of list)for(const f of [-.4723,.1317,.4831]){
   let x=h.x+h.rx*f,y=h.y+h.ry*.12;const l=course.lane(x);if(x<40||x>600||y<l.lo+2||y>l.hi-2||course.bridge||course.loop&&Math.abs(x-course.loop.x)<90)continue;
   // True cutout; nothing in the playable grass or fringe crosses this point.
   const xx=X(x),zz=Z(y);let covered=false,basin=false;
   for(let j=0;j<data.length;j+=30){const mat=data[j+9];if(![1,3,4,30].includes(mat)||!inside(data,j,xx,zz))continue;
    if(Math.max(data[j+1],data[j+11],data[j+21])<-.31)continue;
    if(mat===1||mat===30)covered=true;
    if(mat===3||mat===4)basin=true;
   }
   assert(!covered,course.name+' '+kind+' covered by turf');assert(basin,course.name+' '+kind+' has no actual hazard surface at '+x+','+y);samples++;
   if(kind==='sand')assert(sandLift(course,x,y)<0);
  }
 }
}
assert(max<270000);
for(const name of ['golf-track.js','golf-world.js'])assert.equal(fs.readFileSync('dist/'+name,'utf8'),fs.readFileSync('dist/release/worldtour-1/'+name,'utf8'));
console.log('V27 rendering: '+samples+' hazard surface checks, 90 scenes; '+max+' max vertices; spherical rolling basis, sink animation, real textured surface and release files correct.');
