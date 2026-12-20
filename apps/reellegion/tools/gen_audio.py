"""Original Warforge score and mechanical foley. Run with Python 3, no soundfonts."""
import math
import random
import struct
import wave
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "public/assets/audio"
OUT.mkdir(exist_ok=True, parents=True)
RATE = 24000
noise = random.Random(4471)
TAU = math.pi * 2
BRASS = (1, .47, .31, .19, .09, .06)
BELL = (1, .14, .04, .26)
LUTE = (1, .35, .25, .11, .04)


def track(duration):
    global samples
    samples = [0.] * round(RATE * duration)


def note(at, hz, duration, gain, harmonics=(1,), end=None, attack=.003, grit=0, decay=6):
    start = round(at * RATE)
    frames = round(duration * RATE)
    for i in range(frames):
        t = i / RATE
        p = i / frames
        phase = TAU * t * (hz + ((end or hz) - hz) * p * .5)
        tone = sum(v * math.sin(phase * k) for k, v in enumerate(harmonics, 1))
        if grit:
            tone += grit * noise.uniform(-1, 1)
        env = min(1, t / attack, (frames-i-1) / (.012 * RATE)) * math.exp(-decay * p)
        # Wrap ringing tails over the downbeat of the next loop.
        samples[(start+i) % len(samples)] += gain * env * tone


def save(name, peak=.57):
    factor = peak * 32767 / max(map(abs, samples))
    with wave.open(str(OUT / (name + '.wav')), 'wb') as f:
        f.setparams((1, 2, RATE, 0, 'NONE', ''))
        f.writeframes(struct.pack('<%dh' % len(samples), *(round(x*factor) for x in samples)))
    print(name, len(samples) / RATE)


def clack(at, f, gain=1):
    note(at, f, .065, gain, BRASS, f*.42, .0007, .42)
    note(at+.012, f*2.37, .087, gain*.45, BELL)


track(.48)
clack(0, 340)
note(.025, 184, .28, .62, BRASS, 52, .01, .22)
for i in range(5):
    clack(.05+i*.045, 630-i*63, .34)
clack(.29, 450)
note(.30, 216, .18, .5, LUTE, 532)
save('lever')
track(.11)
clack(0, 966)
save('reel_tick', .26)
track(.35)
note(0, 160, .35, 1.6, BRASS, 35)
clack(.027, 682)
clack(.108, 312, .4)
save('reel_stop')
track(.49)
for i in range(7):
    note(i*.045, 640*2**(i/7), .21, .2+i*.1, BELL, 900+i*130, .026, decay=3)
save('tease', .35)
for name, pitches, spread in [
    ('coin', [1175, 1760], .058),
    ('magic', [587, 880, 1175], .045),
    ('win_line', [392, 494, 587], .073),
    ('jackpot', [294, 370, 440, 587, 740, 880, 1175, 1480], .079),
    ('evolve', [220, 330, 440, 554, 660, 880, 1108], .116),
    ('victory', [294, 440, 587, 554, 740, 880], .143),
    ('defeat', [294, 262, 220, 147], .21),
    ('boss_horn', [110, 116, 110], .24),
]:
    length = .38 if name in ('coin', 'magic') else 1.05
    track(length+len(pitches)*spread)
    for i, hz in enumerate(pitches):
        at = i*spread
        if length > 1:
            note(at, hz*.49, length, .6, BRASS, hz*.51, .035, decay=3)
        if name not in ('boss_horn', 'defeat'):
            note(at, hz, length, .85, BELL)
            note(at, hz*1.004, length, .35, LUTE)
        if name == 'jackpot':
            clack(at, 1070+i*90, .23)
    save(name)
for name, start, end, length, grit in [
    ('hit_melee', 264, 68, .21, .75), ('hit_crit', 170, 29, .42, 1.1),
    ('explosion', 96, 23, .8, 1.7), ('bow', 990, 182, .24, .93),
    ('forge_anvil', 235, 52, .32, .43),
]:
    track(max(length, 1.12 if name == 'forge_anvil' else .24))
    note(0, start, length, 1, LUTE, end, grit=grit)
    if name == 'forge_anvil':
        for hz in (548, 939, 1548, 2380):
            note(.013, hz, 1.1, .45)
    elif name != 'explosion':
        clack(.027, 835 if name == 'bow' else 515, .6)
    save(name, .43)

# 16 bars of 4/4, 112.5 bpm, eight eighth notes per bar.
step = 64/240
track(128*step)
motifs = [(0, 4, 7, 12, 11, 7, 4, 7), (12, 7, 4, 7, 9, 7, 4, 2),
          (4, 7, 12, 14, 16, 12, 7, 4), (7, 4, 2, 0, 4, 7, 9, 11)]
for bar, root in enumerate([38, 43, 47, 45, 38, 43, 40, 45, 47, 43, 38, 45, 43, 40, 45, 38]):
    bass = 440*2**((root-69)/12)
    for j, semis in enumerate(motifs[(bar+bar//4) % 4]):
        at = (8*bar+j)*step
        if root in (40, 47) and semis in (4, 11, 16):
            semis -= 1
        hz = 4*bass*2**(semis/12)
        if j in (0, 4, 6):
            note(at, bass*(1.5 if j == 6 else 1), .68, .53, BRASS, attack=.025)
            note(at, 98, .23, .6, end=43)
        if j in (2, 6):
            clack(at, 386, .125)
        if j % 2:
            note(at, 2450, .08, .046, grit=1.5)
        if j != 5 or bar % 2:
            note(at, hz, .47, .28 if j % 2 else .43, BELL)
        note(at+.014, hz/2, .76, .26, LUTE, attack=.008)
save('bgm_warforge', .39)
