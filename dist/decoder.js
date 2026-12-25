// Independent decoder for the observed Ball2 version-3 sensor stream.
class Ball2Decoder {
  constructor(onSample) { this.onSample=onSample; this.header=[]; this.bytes=new Uint8Array(); this.pos=0; this.ready=false; this.records=0; this.samples=0; this.gyro=null; }
  feed(data) {
    let offset=0;
    if(!this.ready) {
      while(this.header.length<63 && offset<data.length) this.header.push(data[offset++]);
      if(this.header.length<63)return;
      const h=Uint8Array.from(this.header), v=new DataView(h.buffer);
      // Byte 0 is each ball's own clock trim, not a format marker.
      if(v.getUint32(1,true)!==3) throw Error('Unexpected sensor header '+Array.from(h.slice(0,8),x=>x.toString(16).padStart(2,'0')).join(' '));
      this.cfg=[5,6,7,9,10,11,13,14,15].map(i=>h[i]);
      this.intervals=[h[8],h[12],h[16]];
      if(this.cfg.some(x=>(x&15)>12 || (x>>>4)<1)|| this.intervals.some(x=>x!==255&&x>15)||this.intervals.every(x=>x===255))throw Error('Unsupported compression parameters');
      this.slot=h[21];this.kind=h[22];if(this.kind>2)throw Error('Invalid initial sensor index');
      this.state=Array.from({length:9},(_,i)=>[v.getInt16(27+i*4,true),v.getInt16(29+i*4,true)]);
      this.ready=true;
    }
    const consumed=this.pos>>>3, remaining=this.bytes.subarray(consumed);
    const next=new Uint8Array(remaining.length+data.length-offset);
    next.set(remaining);next.set(data.subarray(offset),remaining.length);
    this.bytes=next;this.pos&=7;
    while(this.pos < this.bytes.length*8) {
      const prev=this.pos;
      try{
        let k,explicit=null;
        if(this.read(1))k=this.kind;
        else {let t=this.read(7);explicit=t&3; k=({1:0,2:1,6:1,7:1,10:0,11:0,14:2,15:2})[t>>2] ??3;}
        let v;
        if(k===3){v=[this.read(16),this.read(16),this.read(16)];}
        else{
          const delta=[0,1,2].map(i=>this.diff(k*3+i));
          v=delta.map((d,i)=>{let idx=k*3+i,[q,d1]=this.state[idx];d1=(d1+d)<<16>>16;q=(q+d1)<<16>>16;this.state[idx]=[q,d1];return q<<(this.cfg[idx]&15)<<16>>16;});
        }
        this.advance(explicit);
        this.records++;
        if(k===0){this.check(v);this.gyro=v;}
        else if(k===1 && this.gyro){this.samples++;this.onSample(this.gyro,v,this.samples);this.gyro=null;}
      }catch(e){if(e!==Ball2Decoder.NEED_MORE)throw e;this.pos=prev;break;}
    }
  }
  // One lost or repeated radio packet leaves the running delta state wrong
  // for good. Decoding then never fails: values drift and wrap at the 16-bit
  // edge, so a still ball reads as spinning wildly. A real gyro saturates
  // instead of wrapping and moves under 3,000 counts between samples, so a
  // gyro that wanders past the 16-bit range proves the stream is scrambled.
  check(v){
    if(!this.track){this.track=v.slice();this.last=v.slice();return;}
    for(let i=0;i<3;i++){
      this.track[i]+=((v[i]-this.last[i]+32768)&65535)-32768;this.last[i]=v[i];
      if(Math.abs(this.track[i])>Ball2Decoder.GYRO_LIMIT)throw Error('Motion stream scrambled');
    }
  }
  read(n){if(this.pos+n>this.bytes.length*8)throw Ball2Decoder.NEED_MORE;let val=0;for(let i=0;i<n;i++,this.pos++)val=(val<<1)|((this.bytes[this.pos>>>3]>>>(7-(this.pos&7)))&1);return val;}
  diff(i){const p=this.cfg[i], limit=p>>>4;for(let n=0;n<limit;n++){if(this.read(1))return n===0?0:(this.read(1)?-n:n);}return this.read(16-(p&15));}
  advance(explicit){if(explicit!==null){this.slot=explicit;this.kind=2;}for(let tries=0;tries<200000;tries++){if(++this.kind>2){this.kind=0;this.slot=(this.slot+1)&255;}let shift=this.intervals[this.kind];if(shift!==255&&!(this.slot&((1<<shift)-1)))return;}throw Error('Unsupported sensor schedule');}
}
Ball2Decoder.NEED_MORE=Symbol('need more bytes');
Ball2Decoder.GYRO_LIMIT=34000;
if(typeof module!=='undefined')module.exports=Ball2Decoder;
