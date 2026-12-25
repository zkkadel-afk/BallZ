/* BallZ Math Lab: problem makers for ages 4 to 12+, rounds and scorecards,
   end-of-round celebrations and the three Ball2 motion readers (shake strokes,
   toss and catch, spin to roll). Pure logic with no DOM, audio or Bluetooth,
   so it runs the same in the page and in tests. Every answer is computed
   from the numbers shown, never typed in by hand. */
(function(root,factory){
 const api=factory();
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.BallZMathCore=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const G=9.81;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const AGES=Object.freeze([4,5,6,7,8,9,10,11,12]);
 const ageLabel=a=>a>=12?'12+':String(a);
 const normAge=a=>clamp(Math.round(Number(a)||4),4,12);
 // little 4-6, middle 7-9, big 10-12+
 const band=a=>{a=normAge(a);return a<=6?'little':a<=9?'middle':'big';};
 const ROUND=10;

 function rng(seed){let s=(seed>>>0)||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296;};}
 const int=(r,a,b)=>a+Math.floor(r()*(b-a+1));
 const pick=(r,list)=>list[Math.floor(r()*list.length)%list.length];
 const MINUS='\u2212',TIMES='\u00d7',DIVIDE='\u00f7';
 const neg=n=>n<0?MINUS+Math.abs(n):String(n);
 const SUP='⁰¹²³⁴⁵⁶⁷⁸⁹',sup=n=>String(n).split('').map(c=>SUP[+c]).join('');
 const gcd=(a,b)=>{a=Math.abs(a);b=Math.abs(b);while(b){[a,b]=[b,a%b];}return a||1;};
 // Exact fraction label: 5/4 -> "1 1/4", 2/4 -> "1/2", -3/2 -> "−1 1/2"
 function frac(n,d){
  if(d<0){n=-n;d=-d;}
  const g=gcd(n,d);n/=g;d/=g;
  if(d===1)return neg(n);
  const sign=n<0?MINUS:'',a=Math.abs(n),whole=Math.floor(a/d),rest=a%d;
  return sign+(whole?whole+' ':'')+rest+'/'+d;
 }
 const tenths=k=>{const s=k<0?MINUS:'',a=Math.abs(k);return s+Math.floor(a/10)+(a%10?'.'+(a%10):'');};
 const halves=k=>{const s=k<0?MINUS:'',a=Math.abs(k);return s+Math.floor(a/2)+(a%2?'.5':'');};

 // Ryan says whole numbers he has recordings for.
 const NUMBER_WORDS=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
 const TENS={30:'thirty',40:'forty',50:'fifty',60:'sixty',70:'seventy',80:'eighty',90:'ninety',100:'one hundred'};
 function numberCue(v){
  if(!Number.isInteger(v))return null;
  if(v>=0&&v<=20)return NUMBER_WORDS[v];
  return TENS[v]||null;
 }

 const ICONS=['star','apple','fish','heart','rocket','cookie'];

 // ---------- answers ----------
 // Ages 4 to 7 dial small whole-number answers (Ryan says each number);
 // everything else is a choice of 3 or 4 answers in number order, so blue
 // always means smaller and red always means bigger.
 function dial(p,age,answer){
  return {...p,mode:'dial',answer,min:0,max:age<=5&&answer<=10?10:20,start:0,label:v=>String(v)};
 }
 function choices(r,answer,{count=4,near=[1,2,10],min=-Infinity,fmt=String,value=v=>v}={}){
  const set=new Set([answer]);
  const offs=[];for(const n of near)offs.push(n,-n);
  let guard=0;
  while(set.size<count&&guard++<200){
   const o=offs.length?offs.splice(Math.floor(r()*offs.length),1)[0]:(int(r,1,9)*(r()<.5?-1:1));
   const v=answer+o;if(v>=min&&!set.has(v))set.add(v);
  }
  const list=[...set].sort((a,b)=>value(a)-value(b));
  return {choices:list.map(v=>({label:fmt(v),value:v})),answer:list.indexOf(answer)};
 }
 function choice(r,p,age,answer,opts={}){
  const c=choices(r,answer,{count:age<=6?3:4,...opts});
  return {...p,mode:'choice',...c};
 }
 function answerFor(r,p,age,answer,opts={}){
  return age<=7&&Number.isInteger(answer)&&answer>=0&&answer<=20&&!opts.forceChoice?dial(p,age,answer):choice(r,p,age,answer,opts);
 }
 function side(p,left,right,answer){
  return {...p,mode:'choice',layout:'side',choices:[{label:left,value:'left'},{label:right,value:'right'}],answer:answer==='left'?0:1};
 }
 // The label a scorecard shows for any answer value.
 function labelOf(p,value){
  if(p.mode==='dial')return p.label(value);
  if(p.mode==='hop')return p.unit(value);
  return p.choices[value]?.label??'';
 }
 const answerLabel=p=>labelOf(p,p.answer);

 // ---------- Shake: shakes build the problem, then answer it ----------
 function shakeProblem(age,r){
  age=normAge(age);const icon=pick(r,ICONS);
  if(age<=5){
   const n=age===4?int(r,2,5):int(r,4,10);
   return dial({game:'shake',q:'Shake '+n+' times. How many?',prompt:'',cue:'how many',icon,start:0,
    phases:[{shakes:n,effect:'one',cue:'shake the ball and count'}],shown:'count'},age,n);
  }
  if(age<=7){
   const a=age===6?int(r,1,5):int(r,3,10),b=age===6?int(r,1,Math.min(5,10-a)):int(r,2,9);
   return answerFor(r,{game:'shake',q:a+' + '+b,prompt:a+' + '+b,cue:'how many',icon,start:0,
    phases:[{shakes:a,effect:'one',cue:'shake the ball and count'},{shakes:b,effect:'one',cue:'now shake some more'}]},age,a+b);
  }
  if(age<=9){
   const s=age===8?pick(r,[2,3,5,10]):int(r,3,9),g=age===8?int(r,2,5):int(r,2,6);
   return choice(r,{game:'shake',q:g+' '+TIMES+' '+s,prompt:g+' '+TIMES+' '+s,sub:g+' groups of '+s,cue:'shake the ball and count',icon,start:0,
    phases:[{shakes:g,effect:'group',size:s,cue:'shake the ball and count'}]},age,g*s,{near:[s,-s,1,2].map(Math.abs),min:0});
  }
  if(age<=11){
   const s=age===10?int(r,3,8):int(r,4,12),g=age===10?int(r,3,8):int(r,3,9),T=g*s;
   return choice(r,{game:'shake',q:T+' '+DIVIDE+' '+s,prompt:T+' '+DIVIDE+' '+s,sub:'Each shake takes away '+s,cue:'shake the ball and count',icon,start:T,
    phases:[{shakes:g,effect:'take',size:s,cue:'shake the ball and count'}]},age,g,{near:[1,2,3],min:1});
  }
  const base=pick(r,[2,2,3]),n=base===2?int(r,3,7):int(r,2,4),ans=base**n;
  return choice(r,{game:'shake',q:base+sup(n),prompt:base+'<sup>'+n+'</sup>',sub:'Each shake '+(base===2?'doubles':'triples'),cue:'shake the ball and count',icon,start:1,
   phases:[{shakes:n,effect:base===2?'double':'triple',cue:'shake the ball and count'}]},age,ans,{near:[base**(n-1),base**(n+1)-ans,base,2].map(Math.abs).filter(Boolean),min:1});
 }
 // What the screen holds after k shakes of a phase list (for the picture).
 function shakeValue(p,done){
  let v=p.start||0,left=done;
  for(const ph of p.phases){
   const k=Math.min(left,ph.shakes);left-=k;
   for(let i=0;i<k;i++){
    if(ph.effect==='one')v+=1;else if(ph.effect==='group')v+=ph.size;else if(ph.effect==='take')v-=ph.size;
    else if(ph.effect==='double')v*=2;else if(ph.effect==='triple')v*=3;
   }
  }
  return v;
 }
 const shakesNeeded=p=>p.phases.reduce((s,ph)=>s+ph.shakes,0);

 // ---------- Toss: each catch shows the next number; what comes next? ----------
 function tossProblem(age,r){
  age=normAge(age);
  let terms,fmt=String,ans,rule;
  const arith=(a,s,k=3)=>{terms=Array.from({length:k},(_,i)=>a+i*s);ans=a+k*s;rule=(s>0?'+':MINUS)+Math.abs(s);};
  if(age===4)arith(int(r,0,3),1);
  else if(age===5)arith(int(r,2,12),1);
  else if(age===6){const s=pick(r,[2,2,10]);arith(s===10?pick(r,[0,10]):pick(r,[0,2,4,6,8,10]),s);}
  else if(age===7){const s=pick(r,[2,5,10]);arith(s*int(r,0,3),s);}
  else if(age===8){const s=pick(r,[3,4,5]);arith(s*int(r,0,4),s);}
  else if(age===9){const s=pick(r,[6,7,8,9]);arith(s*int(r,0,3),s);}
  else if(age===10){const s=pick(r,[11,12,15,20,25]);arith(s*int(r,0,3),s);}
  else if(age===11){
   if(r()<.5){const s=pick(r,[3,4,6,7]),a=s*int(r,5,9);arith(a,-s);}
   else{const a=int(r,1,6),s=1;arith(a,s);fmt=halves;rule='+0.5';} // working in halves
  }else{
   if(r()<.5){const s=int(r,2,5),a=s*int(r,1,2);arith(a,-s);fmt=neg;}
   else{const m=pick(r,[2,3]),a=pick(r,m===2?[1,2,3]:[1,2]);terms=[a,a*m,a*m*m];ans=a*m*m*m;rule=TIMES+m;}
  }
  const q=terms.map(fmt).join(', ')+', ?';
  const p={game:'toss',q,prompt:'',cue:'toss and catch to count',terms,fmt,rule,tosses:terms.length};
  if(age<=7&&ans>=0&&ans<=20&&Number.isInteger(ans))return {...dial(p,age,ans),label:fmt};
  const step=Math.abs((terms[1]-terms[0]))||1;
  return choice(r,p,age,ans,{fmt,near:[step,2*step,1].filter((v,i,a)=>a.indexOf(v)===i)});
 }

 // ---------- Hop: move along a number line, tap green to land ----------
 function hopProblem(age,r){
  age=normAge(age);
  let lo=0,hi=10,unit=String,start=0,ans,q,prompt,step=1;
  const addSub=(a,d,sym)=>{start=a;ans=sym==='+'?a+d:a-d;};
  if(age===4){ans=int(r,1,10);start=0;q='Hop to '+ans;prompt=String(ans);}
  else if(age<=7){
   hi=age===7?20:10;const plus=age===5||r()<.5;
   if(plus){const a=int(r,0,hi-2),d=int(r,1,Math.min(age===7?9:5,hi-a));addSub(a,d,'+');q=a+' + '+d;}
   else{const a=int(r,3,hi),d=int(r,1,Math.min(age===7?9:5,a));addSub(a,d,'-');q=a+' '+MINUS+' '+d;}
   prompt=q;
  }else if(age<=9){
   // line counts in tens (8) or fives (9); positions are stored as ticks
   step=age===8?10:5;hi=100/step;unit=k=>String(k*step);
   const plus=r()<.5,a=int(r,plus?0:3,plus?hi-3:hi),d=int(r,1,Math.min(age===8?6:9,plus?hi-a:a));
   addSub(a,d,plus?'+':'-');q=unit(a)+' '+(plus?'+':MINUS)+' '+unit(d);prompt=q;
  }else if(age===10){
   lo=-10;hi=10;unit=neg;
   const a=int(r,-8,8),d=int(r,2,9),plus=a<0?true:a>2?false:r()<.5;
   const end=plus?a+d:a-d;if(end<lo||end>hi)return hopProblem(age,r);
   addSub(a,d,plus?'+':'-');q=neg(a)+' '+(plus?'+':MINUS)+' '+d;prompt=q;
  }else if(age===11){
   lo=0;hi=20;unit=tenths;
   const plus=r()<.6,a=int(r,plus?1:6,plus?12:19),d=int(r,1,Math.min(9,plus?hi-a:a));
   addSub(a,d,plus?'+':'-');q=tenths(a)+' '+(plus?'+':MINUS)+' '+tenths(d);prompt=q;
  }else{
   lo=0;hi=8;unit=k=>frac(k,4); // quarters from 0 to 2
   const plus=r()<.6,d=pick(r,[1,2,3]),a=plus?int(r,0,hi-d):int(r,d,hi);
   addSub(a,d,plus?'+':'-');q=frac(a,4)+' '+(plus?'+':MINUS)+' '+frac(d,4);prompt=q;
  }
  return {game:'hop',mode:'hop',q,prompt,cue:age<=5?'tap red to hop forward. tap blue to hop back':null,lo,hi,start,answer:ans,unit,step};
 }

 // ---------- Dice: spin to roll, then use the dice ----------
 const diceCount=age=>{age=normAge(age);return age===4?1:age<=6||age===8||age===10?2:age===12?4:3;};
 function rollDice(age,r){
  const n=diceCount(age);
  for(let guard=0;guard<50;guard++){
   const d=Array.from({length:n},()=>int(r,1,6));
   if(normAge(age)===12&&d[0]*d[3]===d[2]*d[1])continue; // fractions must differ
   return d;
  }
  return n===4?[1,2,1,3]:Array.from({length:n},()=>1);
 }
 function diceProblem(age,dice,r){
  age=normAge(age);const d=dice.slice();
  const base={game:'dice',dice:d,cue:'spin the ball to roll the dice'};
  if(age===4)return dial({...base,q:'Dots on the die',prompt:'',cue:'how many'},age,d[0]);
  if(age<=6)return dial({...base,q:d[0]+' + '+d[1],prompt:d[0]+' + '+d[1]},age,d[0]+d[1]);
  if(age===7){
   const big=Math.max(d[0],d[1]),small=Math.min(d[0],d[1]);
   return r()<.5?dial({...base,q:big+' '+MINUS+' '+small,prompt:big+' '+MINUS+' '+small},age,big-small)
    :dial({...base,q:d.join(' + '),prompt:d.join(' + ')},age,d[0]+d[1]+d[2]);
  }
  if(age===8)return choice(r,{...base,q:d[0]+' '+TIMES+' '+d[1],prompt:d[0]+' '+TIMES+' '+d[1]},age,d[0]*d[1],{near:[d[0],d[1],1],min:0});
  if(age===9)return choice(r,{...base,q:d[0]+' '+TIMES+' '+d[1]+' + '+d[2],prompt:d[0]+' '+TIMES+' '+d[1]+' + '+d[2]},age,d[0]*d[1]+d[2],{near:[d[2],d[0],1,2],min:0});
  if(age===10){
   const n=d[0]*10+d[1],ans=Math.round(n/10)*10; // 45 rounds up to 50
   return choice(r,{...base,q:'Round '+n+' to the nearest 10',prompt:String(n),sub:'Round to the nearest 10'},age,ans,{near:[10,20],min:0});
  }
  if(age===11){
   const sum=d[0]+d[1]+d[2],ans=sum; // answers kept in thirds so they stay exact
   return choice(r,{...base,q:'Average of '+d.join(', '),prompt:'('+d.join(' + ')+') '+DIVIDE+' 3',sub:'Average'},age,ans,{near:[1,2,3],min:3,fmt:v=>frac(v,3)});
  }
  const L=d[0]/d[1],R=d[2]/d[3];
  return side({...base,q:'Bigger: '+d[0]+'/'+d[1]+' or '+d[2]+'/'+d[3],prompt:'',sub:'Which is bigger?',cue:'which one is bigger',fractions:[[d[0],d[1]],[d[2],d[3]]]},
   d[0]+'/'+d[1],d[2]+'/'+d[3],L>R?'left':'right');
 }

 // ---------- Quiz: quick mixed questions for each age ----------
 const CLOCK_MIN={6:[0],7:[0,30],8:[0,15,30,45],9:[0,5,10,15,20,25,30,35,40,45,50,55]};
 const clockLabel=(h,m)=>h+':'+String(m).padStart(2,'0');
 function clockQ(age,r){
  const mins=CLOCK_MIN[Math.min(9,age)],h=int(r,1,12),m=pick(r,mins),key=(hh,mm)=>clockLabel(hh,mm);
  const set=new Map([[key(h,m),[h,m]]]),want=age<=6?3:4;
  const add=(hh,mm)=>{if(hh>=1&&hh<=12&&mins.includes(mm)&&set.size<want&&!set.has(key(hh,mm)))set.set(key(hh,mm),[hh,mm]);};
  // Classic mix-ups: hands swapped, the hour next door, a different minute.
  if(m%5===0&&m>0)add(m/5,(h*5)%60);
  add(h===12?1:h+1,m);add(h===1?12:h-1,m);
  let guard=0;while(set.size<want&&guard++<60)add(r()<.5?h:int(r,1,12),pick(r,mins));
  const list=[...set.keys()].sort((a,b)=>{const [ah,am]=set.get(a),[bh,bm]=set.get(b);return ah*60+am-(bh*60+bm);});
  const label=key(h,m);
  return {game:'quiz',kind:'clock',q:'What time? (clock shows '+label+')',prompt:'',visual:{type:'clock',h,m},cue:'what time is it',mode:'choice',choices:list.map(l=>({label:l,value:l})),answer:list.indexOf(label)};
 }
 const QUIZ={
  4:[
   r=>{const n=int(r,1,6),icon=pick(r,ICONS);return dial({game:'quiz',kind:'count',q:'How many? ('+n+')',prompt:'',visual:{type:'count',icon,n},cue:'how many'},4,n);},
   r=>{let a=int(r,1,6),b=int(r,1,6);if(a===b)b=a===6?5:a+1;const icon=pick(r,ICONS),bigger=r()<.6;
    return side({game:'quiz',kind:'compare',q:(bigger?'More: ':'Fewer: ')+a+' or '+b,prompt:'',visual:{type:'groups',icon,left:a,right:b},cue:bigger?'which one is bigger':'which one is smaller'},String(a),String(b),(bigger?a>b:a<b)?'left':'right');}
  ],
  5:[
   r=>{const n=int(r,3,10),icon=pick(r,ICONS);return dial({game:'quiz',kind:'count',q:'How many? ('+n+')',prompt:'',visual:{type:'count',icon,n},cue:'how many'},5,n);},
   r=>{let a=int(r,1,10),b=int(r,1,10);if(a===b)b=a===10?9:a+1;const bigger=r()<.6;
    return side({game:'quiz',kind:'compare',q:(bigger?'Bigger: ':'Smaller: ')+a+' or '+b,prompt:'',visual:{type:'numbers'},cue:bigger?'which one is bigger':'which one is smaller'},String(a),String(b),(bigger?a>b:a<b)?'left':'right');}
   ,r=>{const a=int(r,1,4),b=int(r,1,5-a),icon=pick(r,ICONS);return dial({game:'quiz',kind:'add',q:a+' + '+b,prompt:a+' + '+b,visual:{type:'add',icon,a,b}},5,a+b);}
  ],
  6:[
   r=>{const a=int(r,1,9),b=int(r,1,10-a);return dial({game:'quiz',kind:'add',q:a+' + '+b,prompt:a+' + '+b},6,a+b);},
   r=>{const a=int(r,2,10),b=int(r,1,a);return dial({game:'quiz',kind:'sub',q:a+' '+MINUS+' '+b,prompt:a+' '+MINUS+' '+b},6,a-b);},
   r=>{const n=int(r,1,19);return dial({game:'quiz',kind:'next',q:'After '+n,prompt:n+' , ?',sub:'What comes next?'},6,n+1);},
   r=>clockQ(6,r)
  ],
  7:[
   r=>{const a=int(r,3,15),b=int(r,2,20-a);return dial({game:'quiz',kind:'add',q:a+' + '+b,prompt:a+' + '+b},7,a+b);},
   r=>{const a=int(r,8,20),b=int(r,2,a);return dial({game:'quiz',kind:'sub',q:a+' '+MINUS+' '+b,prompt:a+' '+MINUS+' '+b},7,a-b);},
   r=>{const n=int(r,21,99);return dial({game:'quiz',kind:'tens',q:'Tens in '+n,prompt:String(n),sub:'How many tens?'},7,Math.floor(n/10));},
   r=>{let a=int(r,10,99),b=int(r,10,99);if(a===b)b++;const bigger=r()<.5;
    return side({game:'quiz',kind:'compare',q:(bigger?'Bigger: ':'Smaller: ')+a+' or '+b,prompt:'',cue:bigger?'which one is bigger':'which one is smaller'},String(a),String(b),(bigger?a>b:a<b)?'left':'right');},
   r=>clockQ(7,r)
  ],
  8:[
   r=>{const a=pick(r,[2,3,4,5,10]),b=int(r,1,10);return choice(r,{game:'quiz',kind:'times',q:a+' '+TIMES+' '+b,prompt:a+' '+TIMES+' '+b},8,a*b,{near:[a,b,1],min:0});},
   r=>{const a=int(r,12,70),b=int(r,10,99-a);return choice(r,{game:'quiz',kind:'add',q:a+' + '+b,prompt:a+' + '+b},8,a+b,{near:[10,1,9],min:0});},
   r=>{const a=int(r,30,99),b=int(r,11,a-5);return choice(r,{game:'quiz',kind:'sub',q:a+' '+MINUS+' '+b,prompt:a+' '+MINUS+' '+b},8,a-b,{near:[10,1,9],min:0});},
   r=>clockQ(8,r)
  ],
  9:[
   r=>{const a=int(r,3,10),b=int(r,3,10);return choice(r,{game:'quiz',kind:'times',q:a+' '+TIMES+' '+b,prompt:a+' '+TIMES+' '+b},9,a*b,{near:[a,b,1],min:0});},
   r=>{const b=int(r,2,10),ans=int(r,2,10);return choice(r,{game:'quiz',kind:'div',q:b*ans+' '+DIVIDE+' '+b,prompt:b*ans+' '+DIVIDE+' '+b},9,ans,{near:[1,2],min:1});},
   r=>{const part=pick(r,[2,4]),ans=int(r,2,12),n=part*ans;return choice(r,{game:'quiz',kind:'part',q:'1/'+part+' of '+n,prompt:'<sup>1</sup>&frasl;<sub>'+part+'</sub> of '+n},9,ans,{near:[1,2,ans],min:1});},
   r=>clockQ(9,r)
  ],
  10:[
   r=>{let a,b,c,d;do{b=pick(r,[2,3,4,6,8]);d=pick(r,[2,3,4,6,8]);a=int(r,1,b-1);c=int(r,1,d-1);}while(a*d===b*c);
    return side({game:'quiz',kind:'fraction',q:'Bigger: '+a+'/'+b+' or '+c+'/'+d,prompt:'',visual:{type:'pizza',left:[a,b],right:[c,d]},cue:'which one is bigger'},a+'/'+b,c+'/'+d,a*d>b*c?'left':'right');},
   r=>{const to=pick(r,[10,100]),n=to===10?int(r,11,99):int(r,101,999),ans=Math.round(n/to)*to;
    return choice(r,{game:'quiz',kind:'round',q:'Round '+n+' to the nearest '+to,prompt:String(n),sub:'Nearest '+to},10,ans,{near:[to,2*to],min:0});},
   r=>{const mean=int(r,3,12),x=int(r,0,3),y=int(r,0,3),list=[mean-x,mean+x+y,mean-y];
    return choice(r,{game:'quiz',kind:'mean',q:'Average of '+list.join(', '),prompt:list.join(', '),sub:'Average'},10,mean,{near:[1,2,3],min:0});},
   r=>{const a=int(r,12,49),b=int(r,3,9);return choice(r,{game:'quiz',kind:'times',q:a+' '+TIMES+' '+b,prompt:a+' '+TIMES+' '+b},10,a*b,{near:[b,10,a],min:0});}
  ],
  11:[
   r=>{const d=pick(r,[3,4,5,10]),n=int(r,1,d-1),k=int(r,2,9),w=d*k;return choice(r,{game:'quiz',kind:'part',q:n+'/'+d+' of '+w,prompt:'<sup>'+n+'</sup>&frasl;<sub>'+d+'</sub> of '+w},11,n*k,{near:[k,1,2],min:0});},
   r=>{let a=int(r,1,99),b=int(r,1,99);if(a===b)b=a===99?98:a+1;const fa=v=>v<10?'0.0'+v:'0.'+(v%10?v:v/10),bigger=r()<.6;
    // 0.07 vs 0.5: compare hundredths exactly
    return side({game:'quiz',kind:'decimal',q:(bigger?'Bigger: ':'Smaller: ')+fa(a)+' or '+fa(b),prompt:'',cue:bigger?'which one is bigger':'which one is smaller'},fa(a),fa(b),(bigger?a>b:a<b)?'left':'right');},
   r=>{const p=pick(r,[10,20,25,50,75]),n=pick(r,[20,40,60,80,100,200]),ans=p*n/100;
    return Number.isInteger(ans)?choice(r,{game:'quiz',kind:'percent',q:p+'% of '+n,prompt:p+'% of '+n},11,ans,{near:[5,10,ans],min:0}):QUIZ[11][0](r);},
   r=>{const a=int(r,2,9),b=int(r,2,9),c=int(r,2,9);return choice(r,{game:'quiz',kind:'order',q:a+' + '+b+' '+TIMES+' '+c,prompt:a+' + '+b+' '+TIMES+' '+c,sub:'Times comes first'},11,a+b*c,{near:[(a+b)*c-(a+b*c),1,2].map(Math.abs).filter(Boolean),min:0});}
  ],
  12:[
   r=>{const a=int(r,-12,12),b=int(r,2,12),plus=r()<.5,ans=plus?a+b:a-b;return choice(r,{game:'quiz',kind:'integers',q:neg(a)+(plus?' + ':' '+MINUS+' ')+b,prompt:neg(a)+(plus?' + ':' '+MINUS+' ')+b},12,ans,{near:[2*b,1,2],fmt:neg});},
   r=>{const x=int(r,2,15),a=int(r,2,9);if(r()<.5){return choice(r,{game:'quiz',kind:'equation',q:'x + '+a+' = '+(x+a),prompt:'x + '+a+' = '+(x+a),sub:'x = ?'},12,x,{near:[a,1,2],min:-20});}
    return choice(r,{game:'quiz',kind:'equation',q:a+'x = '+a*x,prompt:a+'x = '+a*x,sub:'x = ?'},12,x,{near:[1,2,a],min:1});},
   r=>{const n=int(r,2,15);return r()<.5?choice(r,{game:'quiz',kind:'square',q:n+'²',prompt:n+'<sup>2</sup>'},12,n*n,{near:[n,2*n+1,1],min:0})
    :choice(r,{game:'quiz',kind:'root',q:'√'+n*n,prompt:'&radic;'+n*n},12,n,{near:[1,2],min:1});},
   r=>{const d=pick(r,[3,4,5,6,8]),a=int(r,1,d-1),b=int(r,1,d-1),num=a+b;
    return choice(r,{game:'quiz',kind:'fraction-add',q:a+'/'+d+' + '+b+'/'+d,prompt:'<sup>'+a+'</sup>&frasl;<sub>'+d+'</sub> + <sup>'+b+'</sup>&frasl;<sub>'+d+'</sub>'},12,num,{near:[1,2,d],min:1,fmt:v=>frac(v,d)});},
   r=>{const p=pick(r,[5,15,30,40,60]),n=pick(r,[20,40,60,80,120,200]),ans=p*n/100;
    return Number.isInteger(ans)?choice(r,{game:'quiz',kind:'percent',q:p+'% of '+n,prompt:p+'% of '+n},12,ans,{near:[5,10,2],min:0}):QUIZ[12][0](r);}
  ]
 };
 function quizProblem(age,r){age=normAge(age);return pick(r,QUIZ[age])(r);}

 const GAMES=Object.freeze([
  {id:'shake',name:'Shake',move:'shake',color:'#ffb347'},
  {id:'toss',name:'Toss',move:'toss',color:'#b58cff'},
  {id:'hop',name:'Hop',move:'tap',color:'#5fd0ff'},
  {id:'dice',name:'Dice',move:'spin',color:'#ff6f91'},
  {id:'quiz',name:'Quiz',move:'tap',color:'#bafb45'}
 ]);
 function makeProblem(game,age,r,dice){
  if(game==='shake')return shakeProblem(age,r);
  if(game==='toss')return tossProblem(age,r);
  if(game==='hop')return hopProblem(age,r);
  if(game==='dice')return diceProblem(age,dice||rollDice(age,r),r);
  return quizProblem(age,r);
 }

 // ---------- Rounds and the homework-style scorecard ----------
 class Round{
  constructor(game,age,{total=ROUND,seed=Date.now()}={}){
   this.game=game;this.age=normAge(age);this.total=total;this.random=rng(seed);this.results=[];this.problem=null;this.tries=0;this.recent=[];this.streak=0;this.best=0;
  }
  get index(){return this.results.length;}
  get done(){return this.results.length>=this.total;}
  get correct(){return this.results.filter(x=>x.ok).length;}
  next(dice){
   if(this.done)return null;
   let p,guard=0;
   do{p=makeProblem(this.game,this.age,this.random,dice);}while(this.recent.includes(p.q)&&guard++<12&&this.game!=='dice');
   this.recent.push(p.q);if(this.recent.length>6)this.recent.shift();
   this.problem=p;this.tries=0;this.first=null;return p;
  }
  // Two tries. The scorecard keeps the first answer and the right one.
  submit(value){
   const p=this.problem;if(!p||this.done)return null;
   this.tries++;
   const ok=value===p.answer;
   if(this.first===null)this.first=value;
   if(ok||this.tries>=2){
    const row={n:this.results.length+1,q:p.q,given:labelOf(p,this.first),final:labelOf(p,value),answer:answerLabel(p),ok,tries:this.tries,game:p.game};
    this.results.push(row);this.problem=null;
    this.streak=ok?this.streak+1:0;this.best=Math.max(this.best,this.streak);
    return {ok,final:true,row,streak:this.streak,done:this.done};
   }
   return {ok:false,final:false,retry:true};
  }
 }

 // ---------- Celebrations: big for everyone, tuned to age and score ----------
 const tierOf=(correct,total=ROUND)=>{const f=correct/Math.max(1,total);return f>=1?'perfect':f>=.8?'great':f>=.5?'good':'finish';};
 const TITLES={
  little:{finish:['You finished!','You did it!'],good:['Super Counter!','Number Buddy!'],great:['Math Star!','Shining Star!'],perfect:['Math Superstar!','Number Superhero!']},
  middle:{finish:['You finished! High five!','Round complete!'],good:['Math Explorer','Number Hunter','Brain Builder'],great:['Math Hero','Super Solver','Number Ninja'],perfect:['Math Superhero','Brain Champion','Mathlete of the Year']},
  big:{finish:['You finished. Respect.','Round complete. Keep going.'],good:['Future Engineer','Data Detective','Problem Solver'],great:['Future Rocket Scientist','Math Lawyer: case closed','Chief Number Officer'],perfect:['Certified Genius','Professor of Awesome','The calculator fears you']}
 };
 const CHEER={
  little:{finish:'you finished! great job',good:'nice work! you\'re getting stronger',great:'amazing! you\'re a math star',perfect:'perfect score! you\'re a math superhero'},
  middle:{finish:'you finished! great job',good:'nice work! you\'re getting stronger',great:'amazing! you\'re a math star',perfect:'perfect score! you\'re a math superhero'},
  big:{finish:'round done. nice effort',good:'round done. nice effort',great:'wow, you crushed it! math legend',perfect:'perfect round! certified math genius'}
 };
 function celebration(age,correct,total=ROUND,r=Math.random){
  const b=band(age),tier=tierOf(correct,total),list=TITLES[b][tier];
  return {band:b,tier,title:list[Math.floor(r()*list.length)%list.length],cheer:CHEER[b][tier],correct,total,stars:tier==='perfect'?3:tier==='great'?3:tier==='good'?2:1};
 }

 // ---------- Ball2 motion readers (m/s², rad/s at ~800 Hz, or any rate) ----------
 // One count per back-and-forth: the first jerk sets a direction and only
 // jerks the same way count again, so shaking 5 times reads 5.
 class ShakeCounter{
  constructor({threshold=.85,rearm=.45,gap=.17}={}){this.threshold=threshold;this.rearm=rearm;this.gap=gap;this.reset();}
  reset(){this.grav=null;this.armed=true;this.since=9;this.axis=null;this.idle=9;this.count=0;this.level=0;}
  push(a,dt){
   if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite)||!(dt>0&&dt<=.1))return 0;
   if(!this.grav)this.grav=[...a];
   const k=1-Math.exp(-dt/.5);for(let i=0;i<3;i++)this.grav[i]+=(a[i]-this.grav[i])*k;
   const d=a.map((v,i)=>v-this.grav[i]),m=Math.hypot(...d)/G,free=Math.hypot(...a)/G<.3;
   this.since+=dt;this.idle+=dt;this.level=Math.max(m,this.level*Math.exp(-dt/.15));
   if(m>.3)this.idle=0;
   if(this.idle>.8)this.axis=null;
   if(!this.armed){if(m<this.rearm)this.armed=true;return 0;}
   if(free||m<this.threshold||this.since<this.gap)return 0;
   const dir=d.map(v=>v/(m*G));
   this.armed=false;
   if(!this.axis){this.axis=dir;this.since=0;this.count++;return 1;}
   if(dir[0]*this.axis[0]+dir[1]*this.axis[1]+dir[2]*this.axis[2]>.2){this.since=0;this.count++;return 1;}
   return 0;
  }
 }
 // A toss counts once the ball has been in the air and is caught.
 class TossCatcher{
  constructor({low=.35,minAir=.12,maxAir=3}={}){this.low=low;this.minAir=minAir;this.maxAir=maxAir;this.reset();}
  reset(){this.air=0;this.flying=false;this.cool=0;this.count=0;this.lastAir=0;}
  push(a,dt){
   if(!Array.isArray(a)||a.length!==3||!a.every(Number.isFinite)||!(dt>0&&dt<=.1))return null;
   const m=Math.hypot(...a)/G;this.cool=Math.max(0,this.cool-dt);
   if(m<this.low){this.air+=dt;if(this.air>.05)this.flying=true;if(this.air>this.maxAir+1){this.flying=false;this.air=0;}return null;}
   if(this.flying&&m>.7){
    const air=this.air;this.flying=false;this.air=0;
    if(air>=this.minAir&&air<=this.maxAir&&this.cool<=0){this.cool=.3;this.count++;this.lastAir=air;return {air};}
    return null;
   }
   if(!this.flying)this.air=0;
   return null;
  }
 }
 // Spinning adds up turns in one direction; shaking cancels itself out.
 class SpinRoller{
  constructor({turns=1.25}={}){this.turns=turns;this.reset();}
  reset(){this.sum=[0,0,0];this.slow=0;this.locked=false;this.progress=0;}
  push(g,dt){
   if(!Array.isArray(g)||g.length!==3||!g.every(Number.isFinite)||!(dt>0&&dt<=.1))return false;
   const sp=Math.hypot(...g);
   if(sp<1.5){this.slow+=dt;const k=Math.exp(-dt/.35);for(let i=0;i<3;i++)this.sum[i]*=k;if(this.slow>.3)this.locked=false;}
   else this.slow=0;
   for(let i=0;i<3;i++)this.sum[i]+=g[i]*dt;
   const turns=Math.hypot(...this.sum)/(2*Math.PI);this.progress=clamp(turns/this.turns,0,1);
   if(!this.locked&&turns>=this.turns){this.locked=true;this.sum=[0,0,0];this.progress=0;return true;}
   return false;
  }
 }

 return {G,AGES,ROUND,ageLabel,normAge,band,rng,frac,tenths,halves,neg,numberCue,GAMES,ICONS,
  shakeProblem,shakeValue,shakesNeeded,tossProblem,hopProblem,diceCount,rollDice,diceProblem,quizProblem,QUIZ,makeProblem,clockLabel,
  labelOf,answerLabel,Round,tierOf,celebration,TITLES,ShakeCounter,TossCatcher,SpinRoller,clamp};
});
