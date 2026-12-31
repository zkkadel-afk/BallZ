/* Spin & Sing: the song list and rules behind the karaoke wheel.
   Spin the ball, the wheel lands on a song, someone sings it.
   Two kinds of song:
   - Sing-alongs: public-domain songs (published before 1929, or traditional).
     Their words show on screen line by line and the browser synth plays the
     tune. The melodies come from Rhythm Rescue (music/rhythm-songs.js).
   - Party hits: modern songs. Their words are copyrighted, so only the title
     and artist show, with a link that searches YouTube for a karaoke video.
     Never add lyrics of a copyrighted song here. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZSpinSingCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));

 // Sing-alongs. "from" is the Rhythm Rescue melody; each line is [bar, words],
 // where bar 0 is the first full bar after any pickup. "repeat" plays the tune
 // that many times (one more verse each time).
 const SINGALONGS=[
  {id:'auld',from:'auld',title:'Auld Lang Syne',by:'Traditional Scottish · words by Robert Burns, 1788',repeat:2,lines:[
   [0,'Should auld acquaintance be forgot, and never brought to mind?'],[4,'Should auld acquaintance be forgot, and days of auld lang syne?'],
   [8,'For auld lang syne, my dear, for auld lang syne,'],[12,"We'll take a cup of kindness yet, for auld lang syne."],
   [16,"And here's a hand, my trusty friend, and give a hand of thine,"],[20,"We'll take a cup of kindness yet, for auld lang syne."],
   [24,'For auld lang syne, my dear, for auld lang syne,'],[28,"We'll take a cup of kindness yet, for auld lang syne!"]]},
  {id:'jingle',from:'jingle',title:'Jingle Bells',by:'James Lord Pierpont, 1857',repeat:1,lines:[
   [0,'Jingle bells, jingle bells, jingle all the way!'],[4,'Oh, what fun it is to ride in a one-horse open sleigh, hey!'],
   [8,'Jingle bells, jingle bells, jingle all the way!'],[12,'Oh, what fun it is to ride in a one-horse open sleigh!']]},
  {id:'saints',from:'saints',title:'When the Saints Go Marching In',by:'Traditional spiritual',repeat:1,lines:[
   [0,'Oh, when the saints go marching in,'],[3,'Oh, when the saints go marching in,'],
   [7,'Oh Lord, I want to be in that number,'],[11,'When the saints go marching in!']]},
  {id:'yankee',from:'yankee',title:'Yankee Doodle',by:'Traditional American, 1700s',repeat:1,lines:[
   [0,'Yankee Doodle went to town, a-riding on a pony,'],[4,'Stuck a feather in his cap and called it macaroni.'],
   [8,'Yankee Doodle, keep it up, Yankee Doodle dandy,'],[12,'Mind the music and the step, and with the girls be handy!']]},
  {id:'deck',from:'deck',title:'Deck the Halls',by:'Welsh melody · English words, 1862',repeat:1,lines:[
   [0,'Deck the halls with boughs of holly,'],[2,'Fa la la la la, la la la la!'],[4,"'Tis the season to be jolly,"],[6,'Fa la la la la, la la la la!'],
   [8,'Don we now our gay apparel,'],[10,'Fa la la, la la la, la la la!'],[12,'Troll the ancient Yuletide carol,'],[14,'Fa la la la la, la la la la!']]},
  {id:'merry',from:'merry',title:'We Wish You a Merry Christmas',by:'Traditional English carol',repeat:2,lines:[
   [0,'We wish you a merry Christmas,'],[2,'We wish you a merry Christmas,'],[4,'We wish you a merry Christmas,'],[6,'And a happy New Year!'],
   [8,'Good tidings we bring'],[10,'To you and your kin;'],[12,'Good tidings for Christmas'],[14,'And a happy New Year!']]},
  {id:'joy',from:'joy',title:'Joy to the World',by:'Words by Isaac Watts, 1719',repeat:1,lines:[
   [0,'Joy to the world! The Lord is come;'],[4,'Let earth receive her King;'],[7,'Let every heart prepare Him room,'],
   [9,'And heaven and nature sing,'],[11,'And heaven and nature sing,'],[13,'And heaven, and heaven, and nature sing!']]},
  {id:'silent',from:'silent',title:'Silent Night',by:'Franz Gruber, 1818 · English words, 1859',repeat:1,lines:[
   [0,'Silent night, holy night,'],[4,'All is calm, all is bright'],[8,'Round yon virgin mother and child,'],
   [12,'Holy infant so tender and mild,'],[16,'Sleep in heavenly peace,'],[19,'Sleep in heavenly peace.']]},
  {id:'macdonald',from:'macdonald',title:'Old MacDonald Had a Farm',by:'Traditional',repeat:1,lines:[
   [0,'Old MacDonald had a farm, E-I-E-I-O!'],[4,'And on that farm he had a cow, E-I-E-I-O!'],
   [8,'With a moo moo here and a moo moo there,'],[10,'Here a moo, there a moo, everywhere a moo moo,'],[12,'Old MacDonald had a farm, E-I-E-I-O!']]},
  {id:'twinkle',from:'twinkle',title:'Twinkle, Twinkle, Little Star',by:'French melody, 1761 · words by Jane Taylor, 1806',repeat:1,lines:[
   [0,'Twinkle, twinkle, little star,'],[2,'How I wonder what you are.'],[4,'Up above the world so high,'],[6,'Like a diamond in the sky.'],
   [8,'Twinkle, twinkle, little star,'],[10,'How I wonder what you are.']]},
  {id:'row',from:'row',title:'Row, Row, Row Your Boat',by:'Traditional, 1852',repeat:2,lines:[
   [0,'Row, row, row your boat, gently down the stream.'],[4,'Merrily, merrily, merrily, merrily, life is but a dream.'],
   [8,'Row, row, row your boat, gently down the stream.'],[12,'Merrily, merrily, merrily, merrily, life is but a dream!']]},
  {id:'mary',from:'mary',title:'Mary Had a Little Lamb',by:'Words by Sarah Josepha Hale, 1830',repeat:2,lines:[
   [0,'Mary had a little lamb, little lamb, little lamb,'],[4,'Mary had a little lamb, its fleece was white as snow.'],
   [8,'Everywhere that Mary went, Mary went, Mary went,'],[12,'Everywhere that Mary went, the lamb was sure to go!']]},
  {id:'london',from:'london',title:'London Bridge',by:'Traditional English',repeat:2,lines:[
   [0,'London Bridge is falling down, falling down, falling down,'],[4,'London Bridge is falling down, my fair lady.'],
   [8,'Build it up with iron bars, iron bars, iron bars,'],[12,'Build it up with iron bars, my fair lady!']]},
  {id:'oldman',from:'oldman',title:'This Old Man',by:'Traditional',repeat:2,lines:[
   [0,'This old man, he played one,'],[2,'He played knick-knack on my thumb,'],[4,'With a knick-knack paddywhack, give a dog a bone,'],[6,'This old man came rolling home.'],
   [8,'This old man, he played two,'],[10,'He played knick-knack on my shoe,'],[12,'With a knick-knack paddywhack, give a dog a bone,'],[14,'This old man came rolling home!']]}
 ];

 // Party hits: title and artist only (facts, not lyrics).
 const HITS=[
  ["Don't Stop Believin'",'Journey'],['Bohemian Rhapsody','Queen'],["Don't Stop Me Now",'Queen'],['Sweet Caroline','Neil Diamond'],
  ["Livin' on a Prayer",'Bon Jovi'],['I Wanna Dance with Somebody','Whitney Houston'],['Mr. Brightside','The Killers'],['Wonderwall','Oasis'],
  ['Shallow','Lady Gaga & Bradley Cooper'],['Dancing Queen','ABBA'],['Mamma Mia','ABBA'],['I Will Survive','Gloria Gaynor'],
  ['Total Eclipse of the Heart','Bonnie Tyler'],['Africa','Toto'],['Girls Just Want to Have Fun','Cyndi Lauper'],['Shake It Off','Taylor Swift'],
  ['Uptown Funk','Mark Ronson ft. Bruno Mars'],['Hey Ya!','OutKast'],['Billie Jean','Michael Jackson'],['Rolling in the Deep','Adele'],
  ['Friends in Low Places','Garth Brooks'],['Wannabe','Spice Girls'],['Since U Been Gone','Kelly Clarkson'],['...Baby One More Time','Britney Spears'],
  ['Take On Me','a-ha'],['Piano Man','Billy Joel'],['September','Earth, Wind & Fire'],['Happy','Pharrell Williams'],
  ['Party in the U.S.A.','Miley Cyrus'],['Bye Bye Bye','NSYNC'],['Ring of Fire','Johnny Cash'],['Summer of 69','Bryan Adams'],
  ['Wagon Wheel','Darius Rucker'],['Before He Cheats','Carrie Underwood'],['Teenage Dream','Katy Perry'],['I Want It That Way','Backstreet Boys'],
  ['Let It Go','Idina Menzel'],['Sk8er Boi','Avril Lavigne'],['All Star','Smash Mouth'],['Respect','Aretha Franklin']
 ].map(([title,artist],i)=>({id:'hit'+i,title,artist}));

 const MIXES={all:'Everything',hits:'Party hits',sing:'Sing-alongs'};
 const entries=mix=>{
  const sing=SINGALONGS.map(s=>({key:'s:'+s.id,kind:'sing',title:s.title,by:s.by,song:s}));
  const hits=HITS.map(h=>({key:'h:'+h.id,kind:'hit',title:h.title,by:h.artist,hit:h}));
  return mix==='sing'?sing:mix==='hits'?hits:hits.concat(sing);
 };
 function shuffle(list,rand=Math.random){const a=list.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}

 // The wheel shows SLICES songs at a time. Songs come off a shuffled deck,
 // so nothing repeats until the whole mix has had a turn.
 const SLICES=10;
 function makeWheel(mix='all',rand=Math.random){
  const w={mix:MIXES[mix]?mix:'all',deck:[],slices:[],rand,played:0};
  w.deck=shuffle(entries(w.mix),rand);
  for(let i=0;i<SLICES;i++)w.slices.push(draw(w));
  return w;
 }
 function draw(w){
  if(!w.deck.length){const onWheel=new Set(w.slices.map(s=>s&&s.key));w.deck=shuffle(entries(w.mix).filter(e=>!onWheel.has(e.key)),w.rand);if(!w.deck.length)w.deck=shuffle(entries(w.mix),w.rand);}
  return w.deck.shift();
 }
 // After a song is picked, a fresh one takes its slice.
 function replace(w,index){w.slices[index]=draw(w);w.played++;return w.slices[index];}
 const pick=(w,rand=w.rand||Math.random)=>Math.floor(rand()*w.slices.length);

 // Spin power only changes how long the wheel runs; where it lands is luck.
 function spinPlan(power){const p=clamp(power);return {turns:3+Math.round(p*5),ms:Math.round(3000+p*3500)};}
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

 // A karaoke video search for a party hit, opened in a new tab.
 const videoURL=hit=>'https://www.youtube.com/results?search_query='+encodeURIComponent(hit.title+' '+hit.artist+' karaoke');

 // The tune for a sing-along: Rhythm Rescue's melody, played as many times as there are verses.
 function tuneFor(entry,Songs){const base=Songs&&Songs.byId&&Songs.byId[entry.from];if(!base)return null;const t=Object.assign({},base,{repeat:entry.repeat||1});delete t.speedUp;return t;}
 // Beat number of each line's first bar.
 const lineBeat=(tune,bar)=>(tune.pickup||0)+bar*tune.beats;
 // Song beat heard at time t (seconds), from a Rhythm Rescue time map.
 function beatAt(map,t){let s=map.spans[0];for(const x of map.spans)if(t>=x.t)s=x;return s.beat+(t-s.t)/s.spb;}
 // Which line is up at this beat: a line lights up a beat early (or at its pickup) so singers can read ahead.
 function lineAt(entry,tune,beat){
  const ahead=Math.max(1,tune.pickup||0);let k=-1;
  for(let i=0;i<entry.lines.length;i++)if(beat>=lineBeat(tune,entry.lines[i][0])-ahead)k=i;
  return k;
 }
 // How far through its line the song is (0 to 1), for the sweep and the bouncing ball.
 function lineProgress(entry,tune,beat,k,total){
  if(k<0)return 0;const a=lineBeat(tune,entry.lines[k][0]),b=k+1<entry.lines.length?lineBeat(tune,entry.lines[k+1][0]):total;
  return clamp((beat-a)/Math.max(1e-6,b-a));
 }

 return {SINGALONGS,HITS,MIXES,SLICES,entries,shuffle,makeWheel,draw,replace,pick,spinPlan,createSpinTrigger,videoURL,tuneFor,lineBeat,beatAt,lineAt,lineProgress};
});
