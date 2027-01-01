/* Spin & Sing: the song list and rules behind the karaoke wheel.
   Spin the ball, the wheel lands on a party song, someone sings it.
   Songs are title and artist only (facts, not lyrics). Never add lyrics of a
   copyrighted song here. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZSpinSingCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));

 // Well-known karaoke party songs across the decades: [title, artist, decade].
 const RAW=[
  // 1950s and 60s
  ['Jailhouse Rock','Elvis Presley','50s'],['Great Balls of Fire','Jerry Lee Lewis','50s'],['Johnny B. Goode','Chuck Berry','50s'],
  ['Twist and Shout','The Beatles','60s'],['Hey Jude','The Beatles','60s'],['Build Me Up Buttercup','The Foundations','60s'],
  ['Respect','Aretha Franklin','60s'],['Sweet Caroline','Neil Diamond','60s'],['Brown Eyed Girl','Van Morrison','60s'],
  ['I Want to Hold Your Hand','The Beatles','60s'],['(I Can\'t Get No) Satisfaction','The Rolling Stones','60s'],['Ring of Fire','Johnny Cash','60s'],
  ['Stand by Me','Ben E. King','60s'],['My Girl','The Temptations','60s'],['Ain\'t No Mountain High Enough','Marvin Gaye & Tammi Terrell','60s'],
  // 1970s
  ['Piano Man','Billy Joel','70s'],['Dancing Queen','ABBA','70s'],['Mamma Mia','ABBA','70s'],['Waterloo','ABBA','70s'],['Bohemian Rhapsody','Queen','70s'],
  ['Don\'t Stop Me Now','Queen','70s'],['We Will Rock You','Queen','70s'],['Killer Queen','Queen','70s'],['I Will Survive','Gloria Gaynor','70s'],['September','Earth, Wind & Fire','70s'],
  ['Stayin\' Alive','Bee Gees','70s'],['Go Your Own Way','Fleetwood Mac','70s'],['Dreams','Fleetwood Mac','70s'],['Hotel California','Eagles','70s'],
  ['Take Me Home, Country Roads','John Denver','70s'],['Rocket Man','Elton John','70s'],['Tiny Dancer','Elton John','70s'],['Crocodile Rock','Elton John','70s'],
  ['Y.M.C.A.','Village People','70s'],['Le Freak','Chic','70s'],['Hot Stuff','Donna Summer','70s'],['You\'re the One That I Want','John Travolta & Olivia Newton-John','70s'],
  ['Sweet Home Alabama','Lynyrd Skynyrd','70s'],['Lean on Me','Bill Withers','70s'],['Dream On','Aerosmith','70s'],['Jolene','Dolly Parton','70s'],
  ['Hooked on a Feeling','Blue Swede','70s'],['Mr. Blue Sky','Electric Light Orchestra','70s'],['Don\'t Stop \'Til You Get Enough','Michael Jackson','70s'],
  // 1980s
  ['Don\'t Stop Believin\'','Journey','80s'],['Livin\' on a Prayer','Bon Jovi','80s'],['You Give Love a Bad Name','Bon Jovi','80s'],
  ['I Wanna Dance with Somebody','Whitney Houston','80s'],['Girls Just Want to Have Fun','Cyndi Lauper','80s'],['Time After Time','Cyndi Lauper','80s'],['Total Eclipse of the Heart','Bonnie Tyler','80s'],
  ['Africa','Toto','80s'],['Billie Jean','Michael Jackson','80s'],['Beat It','Michael Jackson','80s'],['Thriller','Michael Jackson','80s'],
  ['Take On Me','a-ha','80s'],['Summer of \'69','Bryan Adams','80s'],['Footloose','Kenny Loggins','80s'],['Like a Prayer','Madonna','80s'],
  ['Material Girl','Madonna','80s'],['Sweet Child O\' Mine','Guns N\' Roses','80s'],['Pour Some Sugar on Me','Def Leppard','80s'],['Here I Go Again','Whitesnake','80s'],
  ['Jessie\'s Girl','Rick Springfield','80s'],['Come On Eileen','Dexys Midnight Runners','80s'],['Don\'t You Want Me','The Human League','80s'],['Walking on Sunshine','Katrina and the Waves','80s'],
  ['Never Gonna Give You Up','Rick Astley','80s'],['Islands in the Stream','Kenny Rogers & Dolly Parton','80s'],['9 to 5','Dolly Parton','80s'],['I Love Rock \'n\' Roll','Joan Jett & the Blackhearts','80s'],
  ['Eye of the Tiger','Survivor','80s'],['Karma Chameleon','Culture Club','80s'],['Wake Me Up Before You Go-Go','Wham!','80s'],['Faith','George Michael','80s'],
  ['Under Pressure','Queen & David Bowie','80s'],['Another One Bites the Dust','Queen','80s'],['Shout','Tears for Fears','80s'],['Everybody Wants to Rule the World','Tears for Fears','80s'],
  ['I\'m Gonna Be (500 Miles)','The Proclaimers','80s'],['Love Shack','The B-52\'s','80s'],['Kiss','Prince','80s'],['Purple Rain','Prince','80s'],
  ['Dancing in the Dark','Bruce Springsteen','80s'],['Born in the U.S.A.','Bruce Springsteen','80s'],['Down Under','Men at Work','80s'],['Celebration','Kool & the Gang','80s'],
  ['Hungry Like the Wolf','Duran Duran','80s'],['It\'s Raining Men','The Weather Girls','80s'],
  // 1990s
  ['Wannabe','Spice Girls','90s'],['...Baby One More Time','Britney Spears','90s'],['I Want It That Way','Backstreet Boys','90s'],['Everybody (Backstreet\'s Back)','Backstreet Boys','90s'],
  ['Wonderwall','Oasis','90s'],['Don\'t Look Back in Anger','Oasis','90s'],['Smells Like Teen Spirit','Nirvana','90s'],['Friends in Low Places','Garth Brooks','90s'],
  ['Man! I Feel Like a Woman!','Shania Twain','90s'],['You Oughta Know','Alanis Morissette','90s'],['Ironic','Alanis Morissette','90s'],['Torn','Natalie Imbruglia','90s'],
  ['No Scrubs','TLC','90s'],['Waterfalls','TLC','90s'],['Gangsta\'s Paradise','Coolio','90s'],['Ice Ice Baby','Vanilla Ice','90s'],
  ['U Can\'t Touch This','MC Hammer','90s'],['Macarena','Los del Río','90s'],['Mambo No. 5','Lou Bega','90s'],['Livin\' la Vida Loca','Ricky Martin','90s'],
  ['Genie in a Bottle','Christina Aguilera','90s'],['I Will Always Love You','Whitney Houston','90s'],['My Heart Will Go On','Celine Dion','90s'],['All I Want for Christmas Is You','Mariah Carey','90s'],
  ['Semi-Charmed Life','Third Eye Blind','90s'],['All Star','Smash Mouth','90s'],['MMMBop','Hanson','90s'],['Barbie Girl','Aqua','90s'],
  ['Tubthumping','Chumbawamba','90s'],['What\'s Up?','4 Non Blondes','90s'],['Zombie','The Cranberries','90s'],['Losing My Religion','R.E.M.','90s'],
  ['Basket Case','Green Day','90s'],['Say My Name','Destiny\'s Child','90s'],['Believe','Cher','90s'],['Kiss from a Rose','Seal','90s'],
  ['I\'ll Be There for You','The Rembrandts','90s'],['Vogue','Madonna','90s'],['Achy Breaky Heart','Billy Ray Cyrus','90s'],['Mr. Jones','Counting Crows','90s'],
  // 2000s
  ['Bye Bye Bye','NSYNC','00s'],['Mr. Brightside','The Killers','00s'],['Hey Ya!','OutKast','00s'],['Since U Been Gone','Kelly Clarkson','00s'],['Breakaway','Kelly Clarkson','00s'],
  ['Toxic','Britney Spears','00s'],['Oops!... I Did It Again','Britney Spears','00s'],['Crazy in Love','Beyoncé','00s'],['Single Ladies (Put a Ring on It)','Beyoncé','00s'],
  ['Irreplaceable','Beyoncé','00s'],['Umbrella','Rihanna','00s'],['I Gotta Feeling','The Black Eyed Peas','00s'],['Poker Face','Lady Gaga','00s'],
  ['Bad Romance','Lady Gaga','00s'],['Just Dance','Lady Gaga','00s'],['Hips Don\'t Lie','Shakira','00s'],['Complicated','Avril Lavigne','00s'],
  ['Sk8er Boi','Avril Lavigne','00s'],['Before He Cheats','Carrie Underwood','00s'],['Love Story','Taylor Swift','00s'],['You Belong with Me','Taylor Swift','00s'],
  ['Party in the U.S.A.','Miley Cyrus','00s'],['The Climb','Miley Cyrus','00s'],['Hot n Cold','Katy Perry','00s'],['Yeah!','Usher','00s'],
  ['In da Club','50 Cent','00s'],['Hollaback Girl','Gwen Stefani','00s'],['Crazy','Gnarls Barkley','00s'],['Seven Nation Army','The White Stripes','00s'],
  ['Chasing Cars','Snow Patrol','00s'],['Viva la Vida','Coldplay','00s'],['Yellow','Coldplay','00s'],['Beautiful Day','U2','00s'],
  ['Bring Me to Life','Evanescence','00s'],['SexyBack','Justin Timberlake','00s'],['Cry Me a River','Justin Timberlake','00s'],['Hey There Delilah','Plain White T\'s','00s'],
  ['I\'m Yours','Jason Mraz','00s'],['Wagon Wheel','Old Crow Medicine Show','00s'],['The Middle','Jimmy Eat World','00s'],['Sugar, We\'re Goin Down','Fall Out Boy','00s'],
  ['Misery Business','Paramore','00s'],['Don\'t Cha','The Pussycat Dolls','00s'],['Tik Tok','Kesha','00s'],['Fireflies','Owl City','00s'],
  ['Bleeding Love','Leona Lewis','00s'],['Valerie','Amy Winehouse','00s'],['Rehab','Amy Winehouse','00s'],
  // 2010s and 20s
  ['Rolling in the Deep','Adele','10s'],['Someone Like You','Adele','10s'],['Hello','Adele','10s'],['Shallow','Lady Gaga & Bradley Cooper','10s'],
  ['Uptown Funk','Mark Ronson ft. Bruno Mars','10s'],['Shake It Off','Taylor Swift','10s'],['Blank Space','Taylor Swift','10s'],['Cruel Summer','Taylor Swift','10s'],
  ['Call Me Maybe','Carly Rae Jepsen','10s'],['Happy','Pharrell Williams','10s'],['Teenage Dream','Katy Perry','10s'],['Firework','Katy Perry','10s'],
  ['Roar','Katy Perry','10s'],['Let It Go','Idina Menzel','10s'],['Shut Up and Dance','Walk the Moon','10s'],['Can\'t Stop the Feeling!','Justin Timberlake','10s'],
  ['Moves Like Jagger','Maroon 5 ft. Christina Aguilera','10s'],['Party Rock Anthem','LMFAO','10s'],['Dynamite','Taio Cruz','10s'],['Just the Way You Are','Bruno Mars','10s'],
  ['Locked Out of Heaven','Bruno Mars','10s'],['Shape of You','Ed Sheeran','10s'],['Thinking Out Loud','Ed Sheeran','10s'],['Old Town Road','Lil Nas X','10s'],
  ['Bad Guy','Billie Eilish','10s'],['Royals','Lorde','10s'],['Dancing On My Own','Robyn','10s'],['Timber','Pitbull ft. Kesha','10s'],
  ['Wrecking Ball','Miley Cyrus','10s'],['Stronger (What Doesn\'t Kill You)','Kelly Clarkson','10s'],['Titanium','David Guetta ft. Sia','10s'],['Chandelier','Sia','10s'],
  ['Counting Stars','OneRepublic','10s'],['Pumped Up Kicks','Foster the People','10s'],['Ho Hey','The Lumineers','10s'],['Somebody That I Used to Know','Gotye','10s'],
  ['Despacito','Luis Fonsi ft. Daddy Yankee','10s'],['Dance Monkey','Tones and I','10s'],['Love On Top','Beyoncé','10s'],['Tennessee Whiskey','Chris Stapleton','10s'],
  ['Truth Hurts','Lizzo','10s'],['Juice','Lizzo','10s'],['Shotgun','George Ezra','10s'],['Blinding Lights','The Weeknd','10s'],
  ['Don\'t Start Now','Dua Lipa','10s'],['Levitating','Dua Lipa','20s'],['Watermelon Sugar','Harry Styles','20s'],['As It Was','Harry Styles','20s'],
  ['drivers license','Olivia Rodrigo','20s'],['good 4 u','Olivia Rodrigo','20s'],['Flowers','Miley Cyrus','20s'],['Anti-Hero','Taylor Swift','20s'],
  ['Espresso','Sabrina Carpenter','20s'],['Good Luck, Babe!','Chappell Roan','20s'],['Pink Pony Club','Chappell Roan','20s']
 ];
 // One entry per title and artist.
 const HITS=[];const seen=new Set();
 for(const [title,artist,decade] of RAW){const k=(title+'|'+artist).toLowerCase();if(seen.has(k))continue;seen.add(k);HITS.push({id:'s'+HITS.length,title,artist,decade});}

 function shuffle(list,rand=Math.random){const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

 // The wheel shows SLICES songs at a time. Songs come off a shuffled deck,
 // so nothing repeats until the whole list has had a turn.
 const SLICES=12;
 function makeWheel(rand=Math.random){
  const w={deck:shuffle(HITS,rand),slices:[],rand,played:0};
  for(let i=0;i<SLICES;i++)w.slices.push(draw(w));
  return w;
 }
 function draw(w){
  if(!w.deck.length){const onWheel=new Set(w.slices.map(s=>s&&s.id));w.deck=shuffle(HITS.filter(h=>!onWheel.has(h.id)),w.rand);}
  return w.deck.shift();
 }
 // After a song is sung, a fresh one takes its slice.
 function replace(w,index){w.slices[index]=draw(w);w.played++;return w.slices[index];}
 const pick=(w,rand=w.rand||Math.random)=>Math.floor(rand()*w.slices.length);

 // Spin power only changes how long the wheel runs and how many turns; where it lands is luck.
 function spinPlan(power){const p=clamp(power);return {turns:4+Math.round(p*6),ms:Math.round(4200+p*3800)};}
 // The wheel's path: a fast start, a long slow crawl past the last pegs,
 // a tiny overshoot, then it settles back onto the slice.
 function ease(u){u=clamp(u);if(u<.94){const x=u/.94;return 1.004*(1-Math.pow(1-x,3.6));}const x=(u-.94)/.06;return 1.004-.004*(1-Math.pow(1-x,2));}
 // Ball spin read from the gyro: starts above ~60 RPM, power from the peak.
 const mag=v=>Math.hypot(v[0]||0,v[1]||0,v[2]||0);
 function createSpinTrigger(){
  let high=0,peak=0;
  const power=()=>clamp((peak-6.3)/(40-6.3));
  return {push(w,dt){
   if(!Array.isArray(w)||!w.every(Number.isFinite))return null;const om=mag(w);
   if(om>6.3){high+=dt;peak=Math.max(peak,om);if(high>=.4){const f={peak,power:power()};high=0;peak=0;return f;}}
   else if(high>0&&om<4){const f=high>=.15?{peak,power:power()}:null;high=0;peak=0;return f;}
   return null;
  },reset(){high=0;peak=0;}};
 }

 return {HITS,SLICES,shuffle,makeWheel,draw,replace,pick,spinPlan,ease,createSpinTrigger};
});
