/* Every screen of the Dec 24 games can be worked with Ball2 alone.
   Wiring checks for the ball paths added on top of the shared reader
   (red = next, blue = back, green = choose, toss = back). Behaviour was also
   checked with synthetic Ball2 samples in a browser-like page; a real Ball2
   still needs a human try. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dist=path.join(__dirname,'..','dist'),read=f=>fs.readFileSync(path.join(dist,f),'utf8');
const between=(s,a,b)=>{const i=s.indexOf(a);assert(i>=0,'missing '+a);const j=s.indexOf(b,i+a.length);return s.slice(i,j<0?undefined:j);};

// Science Lab: a ring over every bench button, taps only count after the ball rested.
{
 const s=read('science/science-lab.js');
 assert(s.includes('new Menu.ButtonNavigation(')&&s.includes('ballButtons(a,g,dt||1/C.HZ)'),'Science Lab reads Ball2 taps');
 const targets=between(s,'function navTargets','function paintNavFocus');
 for(const sel of ['.sci-bench [data-sci-go]','[data-sci-quake-start]','[data-sci-record]','[data-sci-finish]','[data-sci-guess-open]','[data-sci-notebook-open]','[data-sci-home]','[data-sci-guess] [data-sci-guess]','[data-sci-notebook-close]','[data-sci-report-close]'])
  assert(targets.includes(sel),'the ring reaches '+sel);
 const gate=between(s,'function ballButtons','\n }');
 assert(/navMoving>\.06/.test(gate)&&/navCalm\[0\]/.test(gate),'a tap counts only when the ball was resting before it');
 assert(/handlers\.quake\.running/.test(gate),'the quake hunt keeps its taps');
 const act=between(s,'function navAction','function ballButtons');
 assert(/action==='back'/.test(act)&&!/showPage/.test(act),'a toss never leaves the bench (it is the Toss experiment)');
 assert(s.includes('data-sci-ball-keys')&&read('science/science.css').includes('.sci-ball-focus'),'ring and tap key are drawn');
}

// Big Catch: the toss that closes the menu does not cast; the fish book scrolls.
{
 const s=read('big-catch/game.js'),a=between(s,'function navAction','// ---------- frame');
 assert(/action==='back'\)\{closeOverlays\(\);[^}]*lastNavAt=now\(\)\+1\.2/.test(a),'closing the menu with a toss holds off the cast');
 assert(/bc-book/.test(a)&&/scrollBy/.test(a),'red and blue scroll the fish book');
 assert(s.includes("ready:['cast','menu']")&&s.includes("{id:'book',label:'Fish book'")&&s.includes("{id:'home',label:'Leave'"),'the ready key says toss opens the menu, which holds the fish book and Home');
}

// Smash Shop: toss for Home on the front door, toss for the menu on every smash screen.
{
 const s=read('smash-shop/game.js');
 assert(/TOSS_SCREENS=\['front','intro','ready','count','play','result','board'\]/.test(s));
 const a=between(s,'function navAction','function resize');
 assert(/if\(screen==='front'\)goHome\(\);else openPause\(\);/.test(a),'toss: Home from the front, menu elsewhere');
 assert(/smashQuietUntil=now\(\)\+1/.test(s)&&/now\(\)<smashQuietUntil/.test(s),'the catch after a resume is not a smash');
 assert(s.includes("'Toss for Home'")&&s.includes("'Toss for the menu'"));
}

// 2-Ball Racing: paused and results buttons take the ring; align goes back with blue twice.
{
 const s=read('racing/duo.js'),a=between(s,' function action(a,from){',' function keyAxis');
 assert(/race-duo-actions button/.test(a)&&/dataset\.focus/.test(a),'red and blue move between Keep racing and Quit race, Race again and Pick a track');
 assert(/state==='align'\)overlay\.querySelector\('\.race-duo-actions button'\)\?\.click\(\)/.test(a),'blue twice on the align screen goes back');
 assert(read('racing/duo.css').includes('[data-focus=true]'));
}

// The changed files load with fresh cache versions in both entry pages.
const html=read('index.html');assert.equal(html,read('putt-club.html'));
for(const [f,v] of [['science/science-lab.js','ball-ring-1'],['science/science.css','ball-ring-1'],['big-catch/game.js','catch-portrait-motion-12-fight-phase'],['smash-shop/game.js','ball-only-1'],['racing/duo.js','ball-only-1'],['racing/duo.css','ball-only-1']])
 assert(new RegExp(f.replace(/[./]/g,'\\$&')+'\\?v=[^"]*'+v).test(html),f+' cache version');
console.log('Ball-only screens: Science Lab ring, Big Catch toss and book, Smash Shop toss menu, 2-Ball Racing paused and results verified.');
