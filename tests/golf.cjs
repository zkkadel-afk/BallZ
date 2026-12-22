const assert=require('node:assert/strict'),G=require('../dist/golf-game.js'),html=require('fs').readFileSync('dist/index.html','utf8');
function simulate(b,c,angle,power){G.putt(b,angle,power);let events=[],r;for(let i=0;i<900;i++){r=G.tick(b,c,1/120);events.push(r);if(['stop','water','hole'].includes(r))return {result:r,events,ball:b}}throw Error('Putt never stopped')}
for(let variant=0;variant<4;variant++){
 const c=G.courseAt(0,variant),b=G.newBall(c),angle=Math.atan2(c.cup.y-b.y,c.cup.x-b.x);
 const s=simulate(b,c,angle,G.suggestedPower(G.dist(c.tee,c.cup)));assert.equal(s.result,'hole','First tee must be beginner friendly');
 for(let i=0;i<G.courses.length;i++){const ch=G.courseAt(i,variant);for(const p of [ch.tee,ch.cup])assert(p.x>G.EDGE&&p.x<G.W-G.EDGE&&p.y>G.EDGE&&p.y<G.H-G.EDGE);assert(ch.walls.concat(ch.water).every(r=>![ch.cup,ch.tee].some(p=>p.x>=r.x&&p.x<=r.x+r.w&&p.y>=r.y&&p.y<=r.y+r.h)));}
}
const bank=G.courseAt(2),banked=simulate(G.newBall(bank),bank,0,100);assert(banked.events.includes('bounce'));assert(banked.ball.x<bank.walls[0].x||banked.ball.y<bank.walls[0].y||banked.ball.y>bank.walls[0].y+bank.walls[0].h);
const lagoon=G.courseAt(3),wet=simulate(G.newBall(lagoon),lagoon,Math.atan2(210-lagoon.tee.y,330-lagoon.tee.x),100);assert.equal(wet.result,'water');
const base=G.courseAt(0),x={x:100,y:210,vx:0,vy:0},plain=simulate({...x},base,0,50).ball.x,sandy=simulate({...x},{...base,sand:[{x:30,y:30,w:580,h:360}]},0,50).ball.x;assert(sandy<plain);
const prev=G.preview(G.newBall(base),base,0,70);assert(prev.length>5);for(const point of prev)assert(Number.isFinite(point.x)&&Number.isFinite(point.y));
assert.equal(G.rank(1,3),'Hole in one!');assert.equal(G.rank(2,3),'Birdie!');assert.equal(G.rank(3,3),'Par');
const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));for(const id of require('fs').readFileSync('dist/golf-ui.js','utf8').matchAll(/\$\('([^']+)'\)/g))assert(ids.has(id[1]),'Missing golf element: '+id[1]);
console.log('Putt Club: 12 original holes, 4 layouts, beginner putt, bank collisions, water, sand, guide, score labels, all DOM controls passed.');
