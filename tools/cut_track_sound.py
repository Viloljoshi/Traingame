"""Cuts wheel-and-rail sound out of two phone recordings made on Mumbai locals.

Usage:
  ffmpeg -i IMG_2807.MOV -vn -ac 1 -ar 44100 a.wav
  ffmpeg -i IMG_4784.MOV -vn -ac 1 -ar 44100 b.wav
  python3 tools/cut_track_sound.py a.wav b.wav public/audio

Writes one-shot sheets (knocks.wav, clatter.wav) and long takes (pull, mid, fast, pass, busy, horn).
The long takes are played in overlapping pieces picked by position on the line, never as a loop.
"""
import array
import math
import subprocess
import sys
import wave

SR = 44100
# seconds, picked by hand off the spectrograms; stretches with people talking close to the phone are left out
KNOCKS_A = [0.15, 0.569, 0.913, 1.641, 2.305, 2.804, 3.477, 3.632, 3.756]
KNOCKS_B = (75.0, 82.0, 13)
CLATTER_B = [(101.8, 107.0, 6), (120.0, 127.0, 5), (159.5, 165.0, 7), (170.0, 174.5, 3), (215.0, 219.0, 3)]
TAKES = {
    'pull': [(75.2, 92.0)],
    'mid': [(128.0, 137.0), (140.5, 145.0), (177.0, 187.0), (229.5, 251.0)],
    'fast': [(252.0, 258.5), (288.0, 324.6)],
    'pass': [(206.4, 209.8), (212.0, 217.0), (260.0, 272.2)],
    'busy': [(7.4, 26.8), (36.6, 46.4)],
    'horn': [(72.08, 74.1)],
}
EQ = {
    'horn': 'highpass=f=240,afade=t=in:d=0.012,loudnorm=I=-15:TP=-1.5',
    'busy': 'highpass=f=90,dynaudnorm=f=700:g=21:m=4,volume=-6dB',
}
RAIL_EQ = 'highpass=f=48,bass=g=-5:f=110,dynaudnorm=f=900:g=15:m=5,volume=-5dB'


def read(path):
    with wave.open(path) as w:
        data = array.array('h', w.readframes(w.getnframes()))
    return [v / 32768 for v in data]


def write(path, data, peak):
    k = peak / (max(abs(v) for v in data) or 1)
    out = array.array('h', (int(max(-1, min(1, v * k)) * 32767) for v in data))
    with wave.open(path, 'w') as w:
        w.setparams((1, 2, SR, 0, 'NONE', ''))
        w.writeframes(out.tobytes())


def shot(src, t, seconds, fall):
    """one hit, lined up on its attack, levelled and faded so the running noise under it does not click"""
    a = int((t - 0.03) * SR)
    seg = src[a:a + int(0.07 * SR)]
    big = max(abs(v) for v in seg)
    start = a + next(i for i, v in enumerate(seg) if abs(v) > big * 0.35) - int(0.004 * SR)
    n = int(seconds * SR)
    cut = src[start:start + n]
    top = max(abs(v) for v in cut)
    return [v / top * min(1, i / 120) * math.exp(-fall * i / n) * min(1, (n - i) / 800) for i, v in enumerate(cut)]


def onsets(src, t0, t1, count, gap):
    """the strongest clean attacks between t0 and t1, at least `gap` seconds apart"""
    hop = SR // 200
    keep = math.exp(-2 * math.pi * 300 / SR)
    low, env = 0.0, []
    a = int(t0 * SR)
    for i in range(int((t1 - t0) * 200)):
        e = 0.0
        for v in src[a + i * hop:a + (i + 1) * hop]:
            low = v + (low - v) * keep
            e += (v - low) ** 2
        env.append(math.sqrt(e / hop))
    rise = [(env[i] / (sorted(env[max(0, i - 14):i] or [1])[max(0, min(i, 14) // 2)] + 1e-4), t0 + i / 200) for i in range(2, len(env))]
    picked = []
    for _, t in sorted(rise, reverse=True):
        if all(abs(t - q) > gap for q in picked):
            picked.append(t)
        if len(picked) == count:
            break
    return sorted(picked)


def take(wav, out, name, parts):
    cut = ';'.join(f'[0]atrim={a}:{b},asetpts=N/SR/TB,afade=t=in:d=0.05,afade=t=out:st={b - a - 0.05}:d=0.05[p{i}]' for i, (a, b) in enumerate(parts))
    join = ''.join(f'[p{i}]' for i in range(len(parts))) + f'concat=n={len(parts)}:v=0:a=1,{EQ.get(name, RAIL_EQ)},aresample=32000[o]'
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-filter_complex', f'{cut};{join}', '-map', '[o]', '-b:a', '96k', f'{out}/{name}.mp3'], check=True)


def main():
    a_wav, b_wav, out = sys.argv[1:4]
    a, b = read(a_wav), read(b_wav)
    knocks = [shot(a, t, 0.24, 3.4) for t in KNOCKS_A] + [shot(b, t, 0.24, 3.8) for t in onsets(b, *KNOCKS_B, 0.2)]
    clatter = [shot(b, t, 0.32, 2.6) for t0, t1, n in CLATTER_B for t in onsets(b, t0, t1, n, 0.3)]
    write(f'{out}/knocks.wav', [v for k in knocks for v in k], 0.95)
    write(f'{out}/clatter.wav', [v for k in clatter for v in k], 0.95)
    for name, parts in TAKES.items():
        take(b_wav, out, name, parts)
    sys.stdout.write(f'{len(knocks)} knocks, {len(clatter)} clatters, {len(TAKES)} takes\n')


if __name__ == '__main__':
    main()
