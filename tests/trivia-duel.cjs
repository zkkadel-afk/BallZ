const assert=require('node:assert/strict'),fs=require('node:fs');
const {Duel,deck,QUESTION_COUNT,answerForAction,ANSWER_ACTIONS}=require('../dist/trivia/trivia-game.js'),bank=require('../dist/trivia/trivia-data.js');
for(const mode of ['kids','adults']){
 assert(bank[mode].length===100);
 for(const q of bank[mode]){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert(q.options.includes(q.answer));if(q.kind==='photo')assert(fs.existsSync('dist/trivia/photos/'+q.image+'.webp'));}
 for(let n=0;n<30;n++){const qs=deck(bank,mode);assert.deepEqual(qs.map(q=>q.kind),['fact','photo','fact','fact','memory','fact','fact','fact','fact','fact']);assert.equal(new Set(qs.filter(q=>q.kind==='photo').map(q=>q.image)).size,1);assert.equal(new Set(qs.filter(q=>q.kind==='fact').map(q=>q.prompt)).size,8);assert.equal(qs.length,QUESTION_COUNT);assert.equal(new Set(qs.map(q=>q.kind+':'+(q.image||q.prompt)+(q.clue||''))).size,10);assert(qs.every(q=>q.options[q.correct]===q.answer));}
}
for(const mode of ['kids','adults']){
 const facts=bank[mode].filter(q=>q.kind==='fact');assert.equal(new Set(facts.map(q=>q.prompt)).size,facts.length,'no question is written twice');
 assert(facts.every(q=>q.prompt.length<=72&&q.options.every(o=>o.length<=20)));
 // New games bring new questions until every fact has been played.
 const seen=new Set(),played=[];for(let n=0;n<Math.floor(facts.length/8);n++)played.push(...deck(bank,mode,Math.random,seen).filter(q=>q.kind==='fact').map(q=>q.prompt));
 assert.equal(new Set(played).size,played.length);for(let n=0;n<40;n++)assert.equal(deck(bank,mode,Math.random,seen).length,QUESTION_COUNT);
}
// Easy words always come with a picture, so children who can't read can answer.
for(const q of bank.kids)for(const o of q.options)assert(/^\d+$/.test(o)||bank.pictures[o],o+' needs a picture');
assert.deepEqual(ANSWER_ACTIONS,['left','right','select','back']);
for(const [action,index] of ANSWER_ACTIONS.map((a,i)=>[a,i]))assert.equal(answerForAction(action),index);
for(const action of ['menu','fault',null,'__proto__'])assert.equal(answerForAction(action),null);
const {Duel:D2,award,speedBonus,streakBonus,stars,LEVELS,REVEAL_MS,WATCH_MS}=require('../dist/trivia/trivia-game.js');
// Speed points: a right answer earns 500 plus a draining speed bonus, never less than 500.
assert.equal(speedBonus(0,'kids'),500);assert.equal(speedBonus(LEVELS.kids.grace,'kids'),500);assert.equal(speedBonus(LEVELS.kids.duration,'kids'),0);
assert.equal(speedBonus(LEVELS.adults.grace,'adults'),500);assert(speedBonus(9000,'adults')<speedBonus(4000,'adults'));
assert.equal(award(LEVELS.kids.duration,'kids',1,false).total,500,'slow right answers still score');
assert.equal(award(0,'kids',1,false).total,1000);assert.equal(award(0,'kids',2,false).total,1100);assert.equal(award(0,'kids',9,false).total,1300,'streak bonus caps at 300');
assert.equal(award(0,'kids',1,true).total,2000,'final question doubles');assert.equal(streakBonus(0),0);
assert.deepEqual([stars(10),stars(9),stars(6),stars(1),stars(0)],[3,3,2,1,0]);
// New 10-question checkpoints survive late-game reloads; five-question rounds are still resumable.
for(const length of [5,10]){
 const game=new Duel(deck(bank,'kids').slice(0,length),['ball-a'],0,'kids');let t=0;game.advance(t);
 for(let i=0;i<length-1;i++){t+=game.watchFor()+game.duration;game.tick(t);t+=REVEAL_MS;game.tick(t);}
 assert.equal(game.index,length-1);const saved=game.checkpoint(t),restored=Duel.restore(saved,t);
 assert(restored);assert.equal(restored.questions.length,length);assert.equal(restored.index,length-1);assert.equal(restored.level,'kids');
 assert(restored.resume(t,['ball-a']));t+=restored.watchFor()+restored.duration;restored.tick(t);t+=REVEAL_MS;restored.tick(t);assert.equal(restored.phase,'finished');
 assert.equal(Duel.restore({...saved,index:length},t),null);assert.equal(Duel.restore({...saved,version:1},t),null,'old one-point saves start fresh');
}
const q={...bank.kids[0],correct:2},memoryQ={...bank.kids.find(q=>q.kind==='memory'),correct:0},questions=[q,q,memoryQ,q,q];
const d=new Duel(questions,['ball-a','ball-b'],0,'adults');d.advance(0);
assert.deepEqual(d.guesses,[null,null]);assert(!d.guess(0,-1,50));assert(!d.guess(0,4,50));assert(!d.guess(0,null,50));
// Red submits one wrong guess; the other player still answers and scores by speed.
assert(d.guess(0,answerForAction('left'),200));assert.deepEqual(d.guesses,[0,null]);assert.deepEqual(d.locked,[true,false]);assert.equal(d.phase,'question');assert(!d.guess(0,2,201));
assert(d.guess(1,answerForAction('select'),500));assert.equal(d.winner,1);assert.equal(d.phase,'reveal');assert.deepEqual(d.scores,[0,1000]);assert.equal(d.awards[0].total,0);assert(!d.guess(0,2,501));
d.tick(500+REVEAL_MS);assert.equal(d.index,1);assert.deepEqual(d.locked,[false,false]);assert.deepEqual(d.guesses,[null,null]);
// Both right: each scores by their own time; the faster player is first.
assert(d.guess(1,2,4500+2000));assert.equal(d.phase,'question','a right answer waits for the other player');assert(d.guess(0,2,4500+8000));
assert.equal(d.winner,1);assert(d.awards[1].total>d.awards[0].total);assert.equal(d.awards[1].streak,100,'second right answer in a row');
const afterTwo=[...d.scores];d.tick(12500+REVEAL_MS);assert.equal(d.question.kind,'memory');
assert(d.pause(16100));const remaining=d.remaining(17000);assert(!d.guess(1,0,17000));assert(!d.tick(60000));assert(!d.resume(60000,['ball-a','different']));assert(d.resume(60000,['ball-a','ball-b']));assert.equal(d.remaining(60000),remaining);
assert(d.watching(60000));assert(!d.guess(0,0,60100),'memory watch window blocks answers');
const opens=d.opens;assert(d.guess(0,0,opens));assert.equal(d.awards[0].total,1100);d.tick(d.deadline);assert.equal(d.phase,'reveal');assert.equal(d.streak[1],0,'timeout ends a streak');
d.tick(d.deadline);assert.equal(d.index,3);d.tick(d.deadline);assert.equal(d.winner,null);assert.equal(d.phase,'reveal');
d.tick(d.deadline);assert.equal(d.index,4);assert(d.isFinal);assert(d.guess(0,2,d.opens));assert.equal(d.awards[0].total,2000,'final question is double');d.tick(d.deadline);d.tick(d.deadline);assert.equal(d.phase,'finished');assert.equal(d.advance(1e9),false);
assert.deepEqual(d.scores,[afterTwo[0]+1100+2000,afterTwo[1]]);assert.equal(d.leader(),0);assert.deepEqual(d.correct,[3,2]);assert.deepEqual(d.bestStreak,[2,2]);
// All four gestures can score without moving a cursor or selecting twice.
for(let i=0;i<4;i++){const s=new Duel([{...q,correct:i}],['ball-a']);s.advance(0);assert(s.guess(0,answerForAction(ANSWER_ACTIONS[i]),123));assert.equal(s.winner,0);assert.equal(s.scores[0],2000);assert(!s.guess(0,i,124));}
const solo=new Duel([q,q,memoryQ,q,q],['ball-a'],0,'kids');solo.advance(0);
assert.deepEqual(solo.scores,[0]);assert(!solo.guess(1,2,10));assert(solo.guess(0,2,300));assert.equal(solo.phase,'reveal','solo reveals at once');assert.deepEqual(solo.scores,[1000]);
assert(!solo.guess(0,2,301));solo.tick(300+REVEAL_MS);assert.deepEqual(solo.guesses,[null]);
solo.guess(0,0,4000);assert.equal(solo.phase,'reveal');assert.equal(solo.winner,null);assert.deepEqual(solo.scores,[1000]);assert.equal(solo.streak[0],0);
assert.equal(new Duel([q],['a'],0,'nonsense').level,'kids');
for(const file of ['dist/index.html','dist/putt-club.html']){const html=fs.readFileSync(file,'utf8');assert(html.includes('data-page="trivia"'));assert(html.includes('id="trivia" class="page" hidden'));assert(html.includes('id="triviaStart" type="button" class="trivia-primary" disabled'));assert.deepEqual([...html.matchAll(/class="trivia-option" data-gesture="[^"]+" data-action="([^"]+)"/g)].map(m=>m[1]),ANSWER_ACTIONS);assert(html.includes('id="triviaResult"'));assert(!html.includes('data-cursor='));}
console.log('Trivia Show: solo and duel, separate banks, local clues, shuffled ten-round matches, direct gesture answers, single guesses, speed points, streaks, double final, pause/resume identity, memory timing and timeouts.');
