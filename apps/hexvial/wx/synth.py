"""Original D minor tavern waltz and one-shots. No external samples."""
from pathlib import Path
import subprocess
import numpy as np

RATE = 24000


def voice(hz, duration, harmonics, attack=.006, decay=4, bend=0, vibrato=0):
    t = np.arange(round(RATE*duration))/RATE
    phase = 2*np.pi*(hz*t + bend*(1-np.exp(-18*t))/18) + vibrato*np.sin(31*t)
    tone = sum(a*np.sin((i+1)*phase)*np.exp(-i*t*.9) for i,a in enumerate(harmonics))
    return tone*np.minimum(1,t/attack)*np.exp(-t*decay)*np.clip((duration-t)/.045,0,1)


def add(buf, at, signal):
    indices = (round(at*RATE)+np.arange(len(signal))) % len(buf)
    buf[indices] += signal


def music():
    # Six eighths per bar. Wrap releases and room reflections across bar 16.
    mix = np.zeros(36*RATE)
    rng = np.random.default_rng(72)
    roots = [50,48,46,45,50,53,43,45,46,48,50,45,43,46,45,45]
    melody = [(69,72,74),(76,74,72),(70,69,65),(64,61,64),
              (65,69,74),(77,76,72),(70,69,67),(69,0,64),
              (65,67,70),(72,76,79),(77,74,69),(73,71,69),
              (70,74,79),(77,74,70),(69,64,61),(64,67,61)]
    hz = lambda n: 440*2**((n-69)/12)
    for bar,root in enumerate(roots):
        at = bar*2.25
        third = 3 if root in (43,50) else 4
        add(mix,at,.34*voice(hz(root-12),2.6,[1,.57,.3,.15],.16,.62,vibrato=.09))
        for i,degree in enumerate([0,7,12,third+12,7,12 if bar%2 else third]):
            beat = at+i*.375
            add(mix,beat,.23*voice(hz(root+degree),1.36,[1,.56,.31,.16,.11],.004,4.1,bend=5))
            add(mix,beat+.012,.085*voice(hz(root+degree)*1.003,1.09,[1,.46,.2],.002,4))
            if i in (0,3):
                add(mix,beat,(.33 if not i else .17)*voice(95,.39,[1,.38,.15],.003,11,112))
            if i%2:
                add(mix,beat,.033*rng.normal(size=3600)*np.exp(-np.arange(3600)/610))
        for note,offset,span in zip(melody[bar],[0,1.12,1.5],[1.12,.37,.71]):
            if note:
                add(mix,at+offset,.21*voice(hz(note),span,[1,.17,.12],.072,.91,2,.18))
        if bar%4==0:
            add(mix,at,.064*voice(hz(root+24),2,[1,.25,.45],.003,2.3))
    room = sum(np.roll(mix,int(t*RATE))*amp for t,amp in [(.063,.11),(.116,.072),(.375,.14),(.753,.07)])
    return .78*np.tanh(1.42*(mix+room))


def effects():
    rng = np.random.default_rng(8)
    for name,notes,step,duration in [
        ('click',[810,1200],.022,.135), ('glass',[980,1360,1150,1720],.067,.52),
        ('elixir',[523,659,784,1047],.083,.78), ('hex',[190,110,71],.049,.63),
        ('item',[440,660,880,1320],.046,.56), ('win',[294,440,587,740,880],.16,1.37),
        ('lose',[196,147,98],.2,1.23), ('bell',[1120,1684,2240,1117],.019,1.1), ('seal',[225,92,78,436],.033,.42)]:
        buf = np.zeros(round(duration*RATE))
        for i,f in enumerate(notes):
            brass = name in ('win','lose')
            add(buf,i*step,voice(f,min(duration-i*step,step*1.24 if brass and i<len(notes)-1 else .9),
                [1,.62,.32,.2,.1] if brass else [1,.26,.15],.031 if brass else .002,
                2 if brass else 24 if name=='click' else 8,145 if name=='hex' else 6))
        if name=='hex':
            buf += .7*np.convolve(rng.normal(size=len(buf)),[.3,.4,.3],'same')*np.exp(-np.arange(len(buf))/2600)
        if name=='elixir':
            add(buf,0,voice(800,.12,[1,.16],bend=-640))
        yield name,buf*(.60/np.max(np.abs(buf)))


# Adapted from the project's xhs/synth.py. Encode the waltz and all nine cues locally.
if __name__ == '__main__':
    import sys
    folder = Path(sys.argv[1])
    for name, data in [('bgm', music())] + list(effects()):
        subprocess.run([sys.argv[2], '-loglevel', 'error', '-y', '-f', 'f32le',
                        '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a',
                        '32k' if name == 'bgm' else '64k', '-map_metadata', '-1',
                        str(folder/(name+'.mp3'))], check=True, input=data.astype('<f4').tobytes())
