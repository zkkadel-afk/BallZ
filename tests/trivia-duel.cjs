const assert=require('node:assert/strict'),fs=require('node:fs');
const {Duel,deck,QUESTION_COUNT,answerForAction,ANSWER_ACTIONS}=require('../dist/trivia/trivia-game.js'),bank=require('../dist/trivia/trivia-data.js');
for(const mode of ['kids','adults']){
 assert(bank[mode].length>=25);
 for(const q of bank[mode]){assert.equal(q.options.length,4);assert.equal(new Set(q.options).size,4);assert(q.options.includes(q.answer));if(q.kind==='photo')assert(fs.existsSync('dist/trivia/photos/'+q.image+'.webp'));}
 for(let n=0;n<30;n++){const qs=deck(bank,mode);assert.deepEqual(qs.map(q=>q.kind),['photo','fact','memory','photo','fact','photo','fact','memory','photo','fact']);assert.equal(new Set(qs.filter(q=>q.kind==='photo').map(q=>q.image)).size,4);assert.equal(new Set(qs.filter(q=>q.kind==='fact').map(q=>q.prompt)).size,4);assert.equal(qs.length,QUESTION_COUNT);assert.equal(new Set(qs.map(q=>q.kind+':'+(q.image||q.prompt)+(q.clue||''))).size,10);assert(qs.every(q=>q.options[q.correct]===q.answer));}
}
assert.deepEqual(ANSWER_ACTIONS,['left','right','select','back']);
for(const [action,index] of ANSWER_ACTIONS.map((a,i)=>[a,i]))assert.equal(answerForAction(action),index);
for(const action of ['menu','fault',null,'__proto__'])assert.equal(answerForAction(action),null);
// New 10-question checkpoints survive late-game reloads; old five-question
// rounds are still resumable without extending their original game.
for(const length of [5,10]){
 const game=new Duel(deck(bank,'kids').slice(0,length),['ball-a']);let t=0;game.advance(t);
 for(let i=0;i<length-1;i++){t+=game.duration;game.tick(t);t+=3500;game.tick(t);}
 assert.equal(game.index,length-1);const saved=game.checkpoint(t),restored=Duel.restore(saved,t);
 assert(restored);assert.equal(restored.questions.length,length);assert.equal(restored.index,length-1);
 assert(restored.resume(t,['ball-a']));t+=restored.duration;restored.tick(t);t+=3500;restored.tick(t);assert.equal(restored.phase,'finished');
 assert.equal(Duel.restore({...saved,index:length},t),null);
}
const q={...bank.kids[0],correct:2},questions=[q,q,{...bank.kids.find(q=>q.kind==='memory'),correct:0},q,q];
const d=new Duel(questions,['ball-a','ball-b']);d.advance(0);
assert.deepEqual(d.guesses,[null,null]);assert(!d.guess(0,-1,50));assert(!d.guess(0,4,50));assert(!d.guess(0,null,50));
// Red immediately submits one wrong guess; green immediately wins.
assert(d.guess(0,answerForAction('left'),200));assert.deepEqual(d.guesses,[0,null]);assert.deepEqual(d.locked,[true,false]);assert.equal(d.phase,'question');assert(!d.guess(0,2,201));
assert(d.guess(1,answerForAction('select'),500));assert.equal(d.winner,1);assert.deepEqual(d.scores,[0,1]);assert(!d.guess(0,2,501));assert(!d.guess(1,2,502));
d.tick(4000);assert.equal(d.index,1);assert.deepEqual(d.locked,[false,false]);assert.deepEqual(d.guesses,[null,null]);
assert(d.pause(5000));const remaining=d.remaining(6000);assert(!d.guess(1,2,6000));assert(!d.tick(60000));assert(!d.resume(60000,['ball-a','different']));assert(d.resume(60000,['ball-a','ball-b']));assert.equal(d.remaining(60000),remaining);
d.guess(0,0,60100);d.guess(1,3,60110);assert.equal(d.phase,'reveal');assert.equal(d.winner,null);assert.deepEqual(d.scores,[0,1]);
d.tick(63610);assert.equal(d.question.kind,'memory');assert(!d.guess(0,0,63611));assert(d.guess(0,0,66610));assert.equal(d.winner,0);assert.deepEqual(d.scores,[1,1]);
d.tick(70110);assert.equal(d.index,3);d.tick(88110);assert.equal(d.winner,null);assert.equal(d.phase,'reveal');
d.tick(91610);assert.equal(d.index,4);d.tick(109610);d.tick(113110);assert.equal(d.phase,'finished');assert.equal(d.advance(114000),false);assert.deepEqual(d.scores,[1,1]);
// All four gestures can score without moving a cursor or selecting twice.
for(let i=0;i<4;i++){const s=new Duel([{...q,correct:i}],['ball-a']);s.advance(0);assert(s.guess(0,answerForAction(ANSWER_ACTIONS[i]),123));assert.equal(s.winner,0);assert.deepEqual(s.scores,[1]);assert(!s.guess(0,i,124));}
const solo=new Duel([q,q,questions[2],q,q],['ball-a']);solo.advance(0);
assert.deepEqual(solo.scores,[0]);assert(!solo.guess(1,2,10));assert(solo.guess(0,2,300));assert.equal(solo.winner,0);assert.deepEqual(solo.scores,[1]);
assert(!solo.guess(0,2,301));solo.tick(3800);assert.deepEqual(solo.guesses,[null]);assert.deepEqual(solo.locked,[false]);
solo.guess(0,0,3900);assert.equal(solo.phase,'reveal');assert.equal(solo.winner,null);assert.deepEqual(solo.scores,[1]);
solo.tick(7400);assert.equal(solo.question.kind,'memory');assert(!solo.guess(0,0,7401));assert(solo.pause(8000));assert(!solo.resume(10000,['ball-b']));assert(!solo.resume(10000,['ball-a','ball-b']));assert(solo.resume(10000,['ball-a']));
assert(!solo.guess(0,0,12399));assert(solo.guess(0,0,12400));assert.deepEqual(solo.scores,[2]);solo.tick(15900);solo.tick(33900);assert.equal(solo.winner,null);solo.tick(37400);solo.tick(55400);solo.tick(58900);assert.equal(solo.phase,'finished');assert.deepEqual(solo.scores,[2]);
for(const file of ['dist/index.html','dist/putt-club.html']){const html=fs.readFileSync(file,'utf8');assert(html.includes('data-page="trivia"'));assert(html.includes('id="trivia" class="page" hidden'));assert(html.includes('id="triviaStart" type="button" class="trivia-primary" disabled'));assert.deepEqual([...html.matchAll(/class="trivia-option" data-gesture="[^"]+" data-action="([^"]+)"/g)].map(m=>m[1]),ANSWER_ACTIONS);assert(html.includes('id="triviaResult"'));assert(!html.includes('data-cursor='));}
console.log('Trivia: solo and duel, separate banks, all local clues, varied shuffled ten-round matches, direct gesture answers, single guesses, first correct point, pause/resume identity, memory timing, timeouts and tie.');
