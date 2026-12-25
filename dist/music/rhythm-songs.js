/* Rhythm Rescue songs. Every melody here is a public-domain composition
   (published before 1929, or traditional), written out by hand as note data
   and played by the browser's own synth. No recordings, no samples.
   Notation: NOTE[:beats] separated by spaces, R is a rest, | marks a bar.
   A beat is the song's pulse (a dotted quarter in 6/8 songs). */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.BallZRhythmSongs=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const SONGS=[
  {id:'twinkle',title:'Twinkle, Twinkle, Little Star',voice:'twinkle, twinkle, little star',group:'kids',color:'#ffd84a',icon:'star',bpm:100,beats:4,style:'soft',
   source:'French melody, 1761; words by Jane Taylor, 1806',
   melody:'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2',
   chords:'C | F C | F C | G C | C F | C G | C F | C G | C | F C | F C | G C'},
  {id:'mary',title:'Mary Had a Little Lamb',voice:'mary had a little lamb',group:'kids',color:'#ff9ecf',icon:'heart',bpm:112,beats:4,style:'pop',repeat:2,
   source:'Words by Sarah Josepha Hale, 1830; melody by Lowell Mason',
   melody:'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4',
   chords:'C | C | G | C | C | C | G | C'},
  {id:'row',title:'Row, Row, Row Your Boat',voice:'row, row, row your boat',group:'kids',color:'#5ad1ff',icon:'wave',bpm:66,beats:2,style:'soft',repeat:2,
   source:'Traditional, first published 1852',
   melody:'C4 C4 | C4:2/3 D4:1/3 E4 | E4:2/3 D4:1/3 E4:2/3 F4:1/3 | G4:2 | C5:1/3 C5:1/3 C5:1/3 G4:1/3 G4:1/3 G4:1/3 | E4:1/3 E4:1/3 E4:1/3 C4:1/3 C4:1/3 C4:1/3 | G4:2/3 F4:1/3 E4:2/3 D4:1/3 | C4:2',
   chords:'C | C | C G | C | C | C | G | C'},
  {id:'macdonald',title:'Old MacDonald Had a Farm',voice:'old macdonald had a farm',group:'kids',color:'#8be36a',icon:'barn',bpm:120,beats:4,style:'pop',
   source:'Traditional, published 1917',
   melody:'G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:3 D4 | G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:3 D4:.5 D4:.5 | G4 G4 G4 D4:.5 D4:.5 | G4 G4 G4:2 | G4:.5 G4:.5 G4 G4:.5 G4:.5 G4 | G4:.5 G4:.5 G4:.5 G4:.5 G4 G4 | G4 G4 G4 D4 | E4 E4 D4:2 | B4 B4 A4 A4 | G4:4',
   chords:'G | C G | D | G | G | C G | D | G | G | G | G | G | G | C G | D | G'},
  {id:'london',title:'London Bridge',voice:'london bridge',group:'kids',color:'#c79bff',icon:'bridge',bpm:116,beats:4,style:'pop',repeat:2,
   source:'Traditional nursery rhyme, 1700s',
   melody:'G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4 E4 F4:2 | E4 F4 G4:2 | G4:1.5 A4:.5 G4 F4 | E4 F4 G4:2 | D4:2 G4:2 | E4 C4:3',
   chords:'C | C | G | C | C | C | G | C'},
  {id:'buns',title:'Hot Cross Buns',voice:'hot cross buns',group:'kids',color:'#ffb36b',icon:'bun',bpm:104,beats:4,style:'pop',repeat:3,
   source:'Traditional street cry, 1700s',
   melody:'E4 D4 C4:2 | E4 D4 C4:2 | C4:.5 C4:.5 C4:.5 C4:.5 D4:.5 D4:.5 D4:.5 D4:.5 | E4 D4 C4:2',
   chords:'C | C G | C G | C G C'},
  {id:'jacques',title:'Are You Sleeping?',voice:'are you sleeping',group:'kids',color:'#7fe0c4',icon:'bell',bpm:108,beats:4,style:'soft',repeat:2,
   source:'Traditional French round (Frère Jacques), 1700s',
   melody:'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | G4:.5 A4:.5 G4:.5 F4:.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2',
   chords:'C | C | C | C | C | C | C G C | C G C'},
  {id:'jingle',title:'Jingle Bells',voice:'jingle bells',group:'holiday',color:'#ff5b5b',icon:'bell',bpm:120,beats:4,style:'pop',
   source:'James Lord Pierpont, 1857',
   melody:'B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5:1.5 C5:.5 | C5 B4 B4 B4:.5 B4:.5 | B4 A4 A4 B4 | A4:2 D5:2 | B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:.5 | B4:4 | C5 C5 C5 C5 | C5 B4 B4 B4:.5 B4:.5 | D5 D5 C5 A4 | G4:4',
   chords:'G | G | G | G | C | G | A | D | G | G | G | G | C | G | D | G'},
  {id:'merry',title:'We Wish You a Merry Christmas',voice:'we wish you a merry christmas',group:'holiday',color:'#56d68a',icon:'tree',bpm:156,beats:3,pickup:1,style:'waltz',repeat:3,
   source:'Traditional English carol',
   melody:'D4 | G4 G4:.5 A4:.5 G4:.5 F#4:.5 | E4 C4 E4 | A4 A4:.5 B4:.5 A4:.5 G4:.5 | F#4 D4 D4 | B4 B4:.5 C5:.5 B4:.5 A4:.5 | G4 E4 D4:.5 D4:.5 | E4 A4 F#4 | G4:3',
   chords:'- | G | C | D | D | E | C | C D | G'},
  {id:'ode',title:'Ode to Joy',voice:'ode to joy',group:'everyone',color:'#ffe08a',icon:'sun',bpm:112,beats:4,style:'classical',
   source:'Ludwig van Beethoven, Symphony No. 9, 1824',
   melody:'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2 | D4 D4 E4 C4 | D4 E4:.5 F4:.5 E4 C4 | D4 E4:.5 F4:.5 E4 D4 | C4 D4 G3:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2',
   chords:'C | G | C | G | C | G | C | G C | G C | G C | G Am | D G | C | G | C | G C'},
  {id:'elise',title:'Für Elise',voice:'für elise',group:'everyone',color:'#9fb8ff',icon:'piano',bpm:132,beats:3,pickup:1,style:'piano',repeat:2,
   source:'Ludwig van Beethoven, 1810',
   melody:'E5:.5 D#5:.5 | E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 | A4 R:.5 C4:.5 E4:.5 A4:.5 | B4 R:.5 E4:.5 G#4:.5 B4:.5 | C5 R:.5 E4:.5 E5:.5 D#5:.5 | E5:.5 D#5:.5 E5:.5 B4:.5 D5:.5 C5:.5 | A4 R:.5 C4:.5 E4:.5 A4:.5 | B4 R:.5 E4:.5 C5:.5 B4:.5 | A4:2 R',
   chords:'- | - | Am | E | Am | - | Am | E | Am'},
  {id:'cancan',title:'The Can-Can',voice:'the can-can',group:'everyone',color:'#ff7ab8',icon:'skirt',bpm:138,beats:4,style:'gallop',repeat:2,
   source:'Jacques Offenbach, Orpheus in the Underworld, 1858',
   melody:'C4:2 D4:.5 F4:.5 E4:.5 D4:.5 | G4 G4 G4:.5 A4:.5 E4:.5 F4:.5 | D4 D4 D4:.5 F4:.5 E4:.5 D4:.5 | C4:.5 C5:.5 B4:.5 A4:.5 G4:.5 F4:.5 E4:.5 D4:.5 | C4:2 D4:.5 F4:.5 E4:.5 D4:.5 | G4 G4 G4:.5 A4:.5 E4:.5 F4:.5 | D4 D4 D4:.5 F4:.5 E4:.5 D4:.5 | C4:.5 G4:.5 D4:.5 E4:.5 C4:2',
   chords:'C | G | G | C G | C | G | G | G C'},
  {id:'mountain',title:'In the Hall of the Mountain King',voice:'in the hall of the mountain king',group:'everyone',color:'#b07cff',icon:'mountain',bpm:92,beats:4,style:'march',repeat:4,speedUp:[1,1.2,1.42,1.66],
   source:'Edvard Grieg, Peer Gynt, 1875',
   melody:'A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4 | D#4:.5 B3:.5 D#4 D4:.5 A#3:.5 D4 | A3:.5 B3:.5 C4:.5 D4:.5 E4:.5 C4:.5 E4:.5 A4:.5 | G4:.5 E4:.5 C4:.5 E4:.5 G4:2',
   chords:'Am | E | Am | C E'},
  {id:'saints',title:'When the Saints Go Marching In',voice:'when the saints go marching in',group:'everyone',color:'#ffc04d',icon:'trumpet',bpm:126,beats:4,pickup:3,style:'march',
   source:'Traditional spiritual, published 1896',
   melody:'C4 E4 F4 | G4:4 | R C4 E4 F4 | G4:4 | R C4 E4 F4 | G4:2 E4:2 | C4:2 E4:2 | D4:4 | R E4 E4 D4 | C4:3 C4 | E4:2 G4 G4 | F4:3 E4:.5 F4:.5 | G4:2 E4:2 | C4:2 D4:2 | C4:4',
   chords:'- | C | C | C | C | C | C | G | G | C | C | F | C | G | C'},
  {id:'tell',title:'The William Tell Overture',voice:'the william tell overture',group:'everyone',color:'#6be0ff',icon:'arrow',bpm:132,beats:4,style:'gallop',repeat:4,
   source:'Gioachino Rossini, 1829 (finale, simplified)',
   melody:'G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 | G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 E4:.5 D4:.5 B3:.5 | G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 C5:.5 D5:.5 E5:.5 | G4:.25 G4:.25 G4:.5 G4:.25 G4:.25 G4:.5 E5:.5 D5:.5 B4:.5 C5:.5',
   chords:'C | G | C | G C'},
  {id:'entertainer',title:'The Entertainer',voice:'the entertainer',group:'everyone',color:'#ffd36b',icon:'hat',bpm:84,beats:2,pickup:.5,style:'rag',repeat:2,
   source:'Scott Joplin, 1902',
   melody:'D4:.25 D#4:.25 | E4:.25 C5:.5 E4:.25 C5:.5 E4:.25 C5:.25 | C5:1.25 C5:.25 D5:.25 D#5:.25 | E5:.25 C5:.25 D5:.25 E5:.5 B4:.25 D5:.5 | C5:1.5 D4:.25 D#4:.25 | E4:.25 C5:.5 E4:.25 C5:.5 E4:.25 C5:.25 | C5:1.5 A4:.25 G4:.25 | F#4:.25 A4:.25 C5:.25 E5:.5 D5:.25 C5:.25 A4:.25 | D5:2',
   chords:'- | C | C | G | C | C | C | D | G'},
  {id:'yankee',title:'Yankee Doodle',voice:'yankee doodle',group:'everyone',color:'#ff6b6b',icon:'hat',bpm:132,beats:4,style:'march',
   source:'Traditional American, 1700s',
   melody:'C4 C4 D4 E4 | C4 E4 D4 G3 | C4 C4 D4 E4 | C4:2 B3:2 | C4 C4 D4 E4 | F4 E4 D4 C4 | B3 G3 A3 B3 | C4:2 C4:2 | A4:1.5 B4:.5 A4 G4 | A4 B4 C5:2 | G4:1.5 A4:.5 G4 F4 | E4:2 G4:2 | A4:1.5 B4:.5 A4 G4 | A4 B4 C5 A4 | G4 C5 B4 D5 | C5:2 C5:2',
   chords:'C | C G | C | C G | C | F | G | C | F | F C | C G | C | F | F | G | C'},
  {id:'deck',title:'Deck the Halls',voice:'deck the halls',group:'holiday',color:'#ff8f5a',icon:'tree',bpm:120,beats:4,style:'pop',
   source:'Traditional Welsh carol, 1500s; English words 1862',
   melody:'G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4 B3 C4:2 | G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | D4:.5 E4:.5 F4:.5 D4:.5 E4:1.5 D4:.5 | C4 B3 C4:2 | D4:1.5 E4:.5 F4 D4 | E4:1.5 F4:.5 G4 D4 | E4:.5 F#4:.5 G4 A4:.5 B4:.5 C5 | B4 A4 G4:2 | G4:1.5 F4:.5 E4 D4 | C4 D4 E4 C4 | A4:.5 A4:.5 A4:.5 A4:.5 G4:1.5 F4:.5 | E4 D4 C4:2',
   chords:'C | C | G C | G C | C | C | G C | G C | G | C | C D | G | C | C | F C | G C'},
  {id:'joy',title:'Joy to the World',voice:'joy to the world',group:'holiday',color:'#ffd36b',icon:'star',bpm:104,beats:4,style:'classical',
   source:'Words by Isaac Watts, 1719; tune arranged by Lowell Mason, 1839',
   melody:'C5:2 B4:1.5 A4:.5 | G4:3 F4 | E4:2 D4:2 | C4:3 G4 | A4:3 A4 | B4:3 B4 | C5:3 C5 | C5 B4 A4 G4 | G4:1.5 F4:.5 E4 C5 | C5 B4 A4 G4 | G4:1.5 F4:.5 E4 E4 | E4 E4 E4 E4:.5 F4:.5 | G4:3 F4:.5 E4:.5 | D4 D4 D4 D4:.5 E4:.5 | F4:3 E4:.5 D4:.5 | C4 C5:2 A4 | G4:1.5 F4:.5 E4 F4 | E4:2 D4:2 | C4:4',
   chords:'C | C | G | C | F | G | C | C | C | C | C | C | C | G | G | C F | C | G | C'},
  {id:'silent',title:'Silent Night',voice:'silent night',group:'holiday',color:'#8fb6ff',icon:'star',bpm:168,beats:6,style:'lull',
   source:'Franz Gruber, 1818',
   melody:'G4:3 A4:1 G4:2 | E4:6 | G4:3 A4:1 G4:2 | E4:6 | D5:4 D5:2 | B4:6 | C5:4 C5:2 | G4:6 | A4:4 A4:2 | C5:3 B4:1 A4:2 | G4:3 A4:1 G4:2 | E4:6 | A4:4 A4:2 | C5:3 B4:1 A4:2 | G4:3 A4:1 G4:2 | E4:6 | D5:4 D5:2 | F5:3 D5:1 B4:2 | C5:6 | E5:6 | C5:3 G4:1 E4:2 | G4:3 F4:1 D4:2 | C4:6',
   chords:'C | C | C | C | G | G | C | C | F | F | C | C | F | F | C | C | G | G | C | C | C | G | C'},
  {id:'auld',title:'Auld Lang Syne',voice:'auld lang syne',group:'holiday',color:'#e6c2ff',icon:'bell',bpm:92,beats:4,pickup:1,style:'soft',
   source:'Traditional Scottish; words by Robert Burns, 1788',
   melody:'C4 | F4:1.5 F4:.5 F4 A4 | G4:1.5 F4:.5 G4 A4:.5 G4:.5 | F4:1.5 F4:.5 A4 C5 | D5:3 D5 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4:.5 G4:.5 | F4:1.5 D4:.5 D4 C4 | F4:3 D5 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 D5 | C5:1.5 A4:.5 A4 C5 | D5:3 F5 | C5:1.5 A4:.5 A4 F4 | G4:1.5 F4:.5 G4 A4:.5 G4:.5 | F4:1.5 D4:.5 D4 C4 | F4:3 R',
   chords:'- | F | C | F | Bb | F | C | Bb C | F | F | C | F | Bb | F | C | Bb C | F'},
  {id:'brahms',title:"Brahms' Lullaby",voice:"brahms' lullaby",group:'kids',color:'#b9d8ff',icon:'heart',bpm:84,beats:3,pickup:1,style:'lull',
   source:'Johannes Brahms, 1868',
   melody:'E4:.5 E4:.5 | G4:2 E4:.5 E4:.5 | G4:2 E4:.5 G4:.5 | C5 B4:1.5 A4:.5 | A4 G4 D4:.5 E4:.5 | F4 D4 D4:.5 E4:.5 | F4:2 D4:.5 F4:.5 | B4:.5 A4:.5 G4 B4 | C5:2 C4:.5 C4:.5 | C5:2 A4:.5 F4:.5 | G4:2 E4:.5 C4:.5 | F4 G4 A4 | G4:2 C4:.5 C4:.5 | C5:2 A4:.5 F4:.5 | G4:2 E4:.5 C4:.5 | F4 E4 D4 | C4:2 R',
   chords:'- | C | C | C G | G | G | G | G | C | F | C | G | C | F | C | G | C'},
  {id:'nacht',title:'Eine Kleine Nachtmusik',voice:"mozart's little night music",group:'everyone',color:'#7fd1c4',icon:'piano',bpm:132,beats:4,style:'classical',repeat:2,
   source:'Wolfgang Amadeus Mozart, 1787',
   melody:'G4 R:.5 D4:.5 G4 R:.5 D4:.5 | G4:.5 D4:.5 G4:.5 B4:.5 D5:2 | C5 R:.5 A4:.5 C5 R:.5 A4:.5 | C5:.5 A4:.5 F#4:.5 A4:.5 D4:2 | G4 R:.5 D4:.5 G4 R:.5 D4:.5 | G4:.5 D4:.5 G4:.5 B4:.5 D5:2 | C5 R:.5 A4:.5 C5 R:.5 A4:.5 | C5:.5 A4:.5 F#4:.5 A4:.5 G4:2',
   chords:'G | G | D | D | G | G | D | D G'},
  {id:'turkish',title:'Turkish March',voice:'turkish march',group:'everyone',color:'#ff9f43',icon:'piano',bpm:112,beats:2,style:'piano',repeat:3,
   source:'Wolfgang Amadeus Mozart, 1783',
   melody:'B4:.25 A4:.25 G#4:.25 A4:.25 C5 | D5:.25 C5:.25 B4:.25 C5:.25 E5 | F5:.25 E5:.25 D#5:.25 E5:.25 B5:.25 A5:.25 G#5:.25 A5:.25 | B5:.25 A5:.25 G#5:.25 A5:.25 C6 | A5:.5 B5:.5 C6:.5 B5:.5 | A5:.5 G#5:.5 A5:.5 E5:.5 | F5:.5 D5:.5 C5:.5 B4:.5 | A4:2',
   chords:'Am | Am | Am E | Am | Am | E Am | Dm E | Am'},
  {id:'minuet',title:'Minuet in G',voice:'minuet in g',group:'everyone',color:'#c3f07a',icon:'piano',bpm:120,beats:3,style:'piano',
   source:'Christian Petzold, 1725 (from the Anna Magdalena Bach notebook)',
   melody:'D5 G4:.5 A4:.5 B4:.5 C5:.5 | D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 | G5 G4 G4 | C5 D5:.5 C5:.5 B4:.5 A4:.5 | B4 C5:.5 B4:.5 A4:.5 G4:.5 | F#4 G4:.5 A4:.5 B4:.5 G4:.5 | A4:3 | D5 G4:.5 A4:.5 B4:.5 C5:.5 | D5 G4 G4 | E5 C5:.5 D5:.5 E5:.5 F#5:.5 | G5 G4 G4 | C5 D5:.5 C5:.5 B4:.5 A4:.5 | B4 C5:.5 B4:.5 A4:.5 G4:.5 | A4 B4:.5 A4:.5 G4:.5 F#4:.5 | G4:3',
   chords:'G | G | C | G | C | G | D | D | G | G | C | G | C | G | D | G'},
  {id:'weasel',title:'Pop Goes the Weasel',voice:'pop goes the weasel',group:'kids',color:'#ffb3d1',icon:'star',bpm:200,beats:6,style:'jig',repeat:2,
   source:'Traditional English, 1850s',
   melody:'C4:2 C4:1 D4:2 D4:1 | E4:1 G4:1 E4:1 C4:3 | C4:2 C4:1 D4:2 D4:1 | E4:3 C4:3 | C4:2 C4:1 D4:2 D4:1 | E4:1 G4:1 E4:1 C4:3 | A4:3 D4:2 F4:1 | E4:3 C4:3',
   chords:'C | C | C | C | C | C | F G | C'},
  {id:'oldman',title:'This Old Man',voice:'this old man',group:'kids',color:'#9be7ff',icon:'hat',bpm:116,beats:4,style:'pop',repeat:2,
   source:'Traditional English, published 1906',
   melody:'G4 E4 G4:2 | G4 E4 G4:2 | A4 G4 F4 E4 | D4 E4 F4:2 | E4 F4 G4 C4 | C4:.5 C4:.5 C4 C4:.5 D4:.5 E4:.5 F4:.5 | G4 D4 D4:.5 F4:.5 E4:.5 D4:.5 | C4:4',
   chords:'C | C | F | G | C | C | G | C'},
  {id:'greensleeves',title:'Greensleeves',voice:'greensleeves',group:'everyone',color:'#6fdc8c',icon:'heart',bpm:132,beats:3,pickup:1,style:'classical',
   source:'Traditional English, 1500s',
   melody:'A4 | C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:2 A4 | C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:1.5 B4:.5 A4 | G#4:1.5 F#4:.5 G#4 | A4:3 | A4:3 | G5:3 | G5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:3 | G5:3 | G5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4 | C5:1.5 B4:.5 A4 | G#4:1.5 F#4:.5 G#4 | A4:2 R',
   chords:'- | Am | C | G | Em | Am | E | E | E | Am | C | G | Em | Am | E | Am | Am | C | C | G | Em | Am | E | E | E | C | C | G | Em | Am | E | Am'},
  {id:'bride',title:'Here Comes the Bride',voice:'here comes the bride',group:'everyone',color:'#fff0f6',icon:'bell',bpm:72,beats:4,pickup:1,style:'classical',
   source:'Richard Wagner, Lohengrin, 1850',
   melody:'C4 | F4:1.5 F4:.5 F4:1.5 C4:.5 | G4:1.5 E4:.5 F4:1.5 C4:.5 | F4:1.5 Bb4:.5 Bb4:1.5 A4:.5 | G4:1.5 F4:.5 E4:1.5 F4:.5 | G4:3 C4 | F4:1.5 F4:.5 F4:1.5 C4:.5 | G4:1.5 E4:.5 F4:1.5 C4:.5 | F4:1.5 Bb4:.5 A4:1.5 G4:.5 | F4:1.5 E4:.5 F4:2',
   chords:'- | F | C F | Bb F | C F | C | F | C F | Bb C | C F'}
 ];

 const NAMES={C:0,D:2,E:4,F:5,G:7,A:9,B:11};
 // MIDI number for a note name like C4, F#4 or Bb3.
 function midi(name){
  const m=/^([A-G])([#b]?)(-?\d)$/.exec(name);if(!m)throw Error('Bad note '+name);
  return 12*(+m[3]+1)+NAMES[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0);
 }
 function duration(text){
  if(text==null||text==='')return 1;
  if(text.includes('/')){const [a,b]=text.split('/').map(Number);return a/b;}
  const v=Number(text);if(!(v>0))throw Error('Bad duration '+text);return v;
 }
 // Parse a melody into notes with start beat, length and MIDI pitch.
 // Bars are returned too, so tests can check that every bar adds up.
 function parseMelody(text){
  const notes=[],bars=[[]];let beat=0;
  for(const token of text.trim().split(/\s+/)){
   if(token==='|'){bars.push([]);continue;}
   const [name,len]=token.split(':'),beats=duration(len);
   bars[bars.length-1].push(beats);
   if(name!=='R')notes.push({beat,beats,midi:midi(name)});
   beat+=beats;
  }
  return {notes,length:beat,bars:bars.map(b=>b.reduce((s,x)=>s+x,0))};
 }
 const CHORD_ROOTS={C:0,'C#':1,Db:1,D:2,'D#':3,Eb:3,E:4,F:5,'F#':6,Gb:6,G:7,'G#':8,Ab:8,A:9,'A#':10,Bb:10,B:11};
 // A chord symbol like C, Am, G7 or F#m as pitch classes; '-' is no chord.
 function chordTones(symbol){
  if(!symbol||symbol==='-')return null;
  const m=/^([A-G][#b]?)(m?)(7?)$/.exec(symbol);if(!m)throw Error('Bad chord '+symbol);
  const root=CHORD_ROOTS[m[1]],minor=!!m[2];
  const tones=[root,root+(minor?3:4),root+7];if(m[3])tones.push(root+10);
  return {root,tones:tones.map(t=>t%12),minor};
 }
 // Chords per bar: "C | F C" -> list of {beat,beats,chord}.
 function parseChords(text,song){
  const out=[],bars=text.split('|').map(s=>s.trim().split(/\s+/).filter(Boolean));
  let beat=0;
  bars.forEach((bar,i)=>{
   const span=i===0&&song.pickup?song.pickup:song.beats,each=span/bar.length;
   bar.forEach((symbol,k)=>out.push({beat:beat+k*each,beats:each,chord:chordTones(symbol)}));
   beat+=span;
  });
  return out;
 }
 // One full play-through as a timeline in beats, repeats included.
 function arrange(song){
  const melody=parseMelody(song.melody),chords=parseChords(song.chords,song);
  const reps=song.repeat||1,lead=song.pickup||0,notes=[],harmony=[],sections=[];
  // A repeat's pickup sits in the room the last bar leaves, so bars line up.
  const span=melody.length-lead;let offset=0;
  for(let r=0;r<reps;r++){
   sections.push({beat:offset,speed:song.speedUp?.[r]||1});
   for(const n of melody.notes)notes.push({...n,beat:n.beat+offset,section:r});
   for(const c of chords)harmony.push({...c,beat:c.beat+offset});
   offset+=span;
  }
  return {notes,harmony,sections,length:offset+lead,lead};
 }
 // Seconds for each beat, following any per-repeat speed up.
 function timeMap(song,tempoScale=1){
  const arr=arrange(song),base=60/(song.bpm*tempoScale);
  const spans=arr.sections.map((s,i)=>({beat:s.beat,end:arr.sections[i+1]?.beat??arr.length,spb:base/s.speed}));
  let t=0;for(const s of spans){s.t=t;t+=(s.end-s.beat)*s.spb;}
  const at=beat=>{let s=spans[0];for(const x of spans)if(beat>=x.beat)s=x;return s.t+(beat-s.beat)*s.spb;};
  return {at,spans,total:t,arrangement:arr,secondsPerBeat:b=>{let s=spans[0];for(const x of spans)if(b>=x.beat)s=x;return s.spb;}};
 }
 const byId=Object.fromEntries(SONGS.map(s=>[s.id,s]));
 return {SONGS,byId,midi,parseMelody,parseChords,chordTones,arrange,timeMap};
});
