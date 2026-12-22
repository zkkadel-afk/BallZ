"""Render BallZ's original instrumental soundtrack. No external recordings.
All voices and score are authored here; wrap tails across the loop boundary."""
import pathlib, subprocess, numpy as np
from scipy import signal
from scipy.io.wavfile import write
R=32000

# Four independent songs with their own harmony, phrasing and instrumentation.
SONGS=[
 ('afterglow',88,[(45,[57,60,64,71]),(48,[55,59,62,64]),(41,[57,60,64,67]),(43,[55,59,62,69]),(45,[55,60,64,69]),(40,[55,59,64,69]),(41,[57,60,64,67]),(43,[57,59,62,67])],
  {0:[(1.5,76),(3,74)],2:[(.5,72),(2.75,69)],4:[(1.5,76),(3,79)],6:[(1,74),(2.75,72)]},(1,1,.9,.72,.95,4700)),
 ('cloudline',84,[(50,[57,61,64,66]),(47,[57,62,66,69]),(43,[55,59,62,66]),(45,[55,61,64,71]),(50,[57,62,66,69]),(42,[54,57,61,64]),(43,[55,59,62,69]),(45,[54,59,61,64])],
  {1:[(.25,73),(2.5,74)],3:[(.5,76),(2.25,69)],5:[(0,73),(2.5,69)],7:[(.5,71),(2.5,66)]},(.78,1.2,.66,.53,.82,3900)),
 ('golden-hour',96,[(41,[57,60,64,69]),(45,[55,60,64,67]),(46,[53,57,60,65]),(48,[55,62,64,69]),(41,[57,60,64,67]),(43,[58,62,65,69]),(46,[57,60,62,65]),(48,[55,60,62,64])],
  {0:[(.75,72),(2,76)],1:[(1.5,79)],3:[(0,77),(2.5,74)],5:[(.25,72),(2,69)],7:[(1.5,74)]},(1.1,.72,1.08,.9,.82,5400)),
 ('night-swim',82,[(47,[54,59,62,66]),(43,[55,59,62,66]),(50,[57,61,64,66]),(45,[55,57,61,64]),(47,[57,59,62,66]),(42,[54,57,61,64]),(43,[55,59,62,69]),(45,[54,57,61,64])],
  {0:[(.25,66),(2.75,69)],2:[(1.5,74)],4:[(.5,71),(2.5,69)],6:[(.25,67),(3,66)]},(.78,1.24,.9,.5,1.05,3500)),
]
out=pathlib.Path(__file__).resolve().parents[1]/'dist/console-shell/music'
out.mkdir(parents=True,exist_ok=True)

def render(name,BPM,progression,melody,mix):
    beat=60/BPM
    bars=44
    N=round(R*beat*4*bars)
    rng=np.random.default_rng(802+BPM)
    layers={k:np.zeros((N,2),np.float32) for k in ('keys','pad','bass','rhythm','lead')}
    chords=[progression[(b+(4 if b//8 in (2,4) else 0))%8] for b in range(bars)]
    def hz(m):return 440*2**((m-69)/12)
    def add(layer, start, a, pan=0):
        i=round(start*beat*R)%N
        l=(1-pan)**.5; r=(1+pan)**.5
        for off in range(0,len(a),N):
            p=(i+off)%N; v=a[off:off+N]; first=min(N-p,len(v))
            dest=layers[layer]
            dest[p:p+first,0]+=v[:first]*l;dest[p:p+first,1]+=v[:first]*r
            if first<len(v):
                dest[:len(v)-first,0]+=v[first:]*l;dest[:len(v)-first,1]+=v[first:]*r
    def env(t,attack,decay,release=.2):
        return np.minimum(1,t/attack)*np.exp(-t/decay)*np.minimum(1,(t[-1]-t)/release)
    def voice(layer, start, midi, duration, amp, pan=0):
        t=np.arange(round(duration*beat*R))/R
        f=hz(midi); p=2*np.pi*f*t
        if layer=='keys':
            # Felt electric piano: tine transient, warm fundamental, no harsh pulse.
            a=(np.sin(p+(.75*np.exp(-t/.15))*np.sin(p*2))+.12*np.sin(p*2.002)+.045*np.sin(p*3.002))*env(t,.028,.92,.24)
        elif layer=='pad':
            a=(np.sin(p)+.55*np.sin(p*1.002)+.22*np.sin(p*2)*(.7+.3*np.sin(t*1.2)))*np.sin(np.pi*np.minimum(1,t/t[-1]))**.68
        elif layer=='bass':
            a=(np.sin(p)+.22*np.sin(2*p)+.06*np.sin(3*p))*env(t,.045,.48,.17)
        else:
            a=(np.sin(p+.45*np.exp(-t/.23)*np.sin(p*2.01))+.13*np.sin(p*2.997))*env(t,.035,.6,.20)
        add(layer,start,a*amp,pan)
    for b,(root,notes) in enumerate(chords):
        section=b//8; intensity=[.65,.92,1,.85,.98,.60][section%6]
        s=b*4
        for j,n in enumerate(notes):
            voice('pad',s-.6,n-12 if j==0 else n,5.25,.023*intensity,(-.48+.32*j))
            voice('keys',s+.03*j,n,2.4,.04*intensity,(-.5+.32*j))
            if (j+b)%2==0 and section not in (0,5):voice('keys',s+2.5+j*.04,n,1.9,.018,(-.4+.26*j))
        voice('bass',s,root,2.0,.071*intensity);voice('bass',s+2.75,root+12,1.25,.03*intensity)
        if section!=0 or b%4==2:
            for offset,n in melody.get(b%8,[]):voice('lead',s+offset,n+(12 if section==4 and n<70 else 0),1.7,.032*intensity,.18)
        for k in range(4) if section not in (0,5) else ():
            # Brush strokes, washed shaker, softly rounded kick. No sharp beeps.
            t=np.arange(round(.185*R))/R
            noise=signal.sosfilt(signal.butter(2,[1100,3800],btype='bandpass',fs=R,output='sos'),rng.normal(0,1,len(t)))
            add('rhythm',s+k+.5,noise*np.minimum(1,t/.008)*np.exp(-t/.042)*.021,(-1)**k*.35)
            if k in (0,2):
                t=np.arange(round(.24*R))/R
                add('rhythm',s+k,np.sin(2*np.pi*(49*t+42*.034*(1-np.exp(-t/.034))))*env(t,.007,.055,.08)*.057)
            if k in (1,3):
                t=np.arange(round(.20*R))/R
                n=signal.sosfilt(signal.butter(2,[450,1700],btype='bandpass',fs=R,output='sos'),rng.normal(0,1,len(t)))
                add('rhythm',s+k,n*env(t,.012,.06,.06)*.024,.15)
    # Seamless spatial reflections from the same authored voices.
    for key in ('keys','pad','lead'):
        a=layers[key]; wet=a.copy()
        for delay,gain in [(0.097,.12),(.207,.09),(.34,.055),(.52,.035)]:
            wet+=np.roll(a[:,::-1],round(delay*R),axis=0)*gain
        layers[key]=wet

    a=sum(layers[k]*g for k,g in zip(layers,mix[:-1]))
    a=signal.sosfilt(signal.butter(2,mix[-1],fs=R,output='sos'),a,axis=0)
    a=np.tanh(a*1.6)
    a=a*(.145/max(.001,np.sqrt(np.mean(a*a))))
    a=a*(min(1,.72/max(.001,np.max(np.abs(a)))))
    # Shape the intro/outro to make track changes unintrusive.
    fade=round(R*1.5); ramp=np.sin(np.linspace(0,np.pi/2,fade))**2
    a[:fade]*=ramp[:,None];a[-fade:]*=ramp[::-1,None]
    temp=out/(name+'.wav');write(temp,R,(a*32767).astype(np.int16))
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(temp),'-c:a','libmp3lame','-b:a','80k',str(out/(name+'.mp3'))],check=True)
    temp.unlink()
    print(name,round(N/R,1),round(np.sqrt(np.mean(a*a)),3),flush=True)

if __name__=="__main__":
    for song in SONGS:render(*song)
