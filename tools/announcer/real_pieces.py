"""Cuts the announcer's phrases out of the two recordings and joins them into the clips the game plays.

Usage: /usr/bin/python3 tools/announcer/real_pieces.py a.wav b.wav work_dir [public/audio/voice/real]
a.wav, b.wav: the two recordings as 44.1 kHz 16-bit WAV. Writes the single pieces to work_dir, the clips as mp3, and data-src/voice_pieces.json.
"""
import json
import os
import sys

import numpy as np
from cuts import CUTS, TAKES, recipes
from shape_voice import convolve, room
from sound import BANDS, SR, cut, denoise, envelope, level, match, mp3s, read, smooth, spoken_level, tone, trim, write

GAP = 0.045  # between joined pieces, about what the station's own machine leaves
LOUD = -19.0
CLEAR = [('a', 0.2, 17.1), ('a', 17.35, 29.92)]  # the clearest loudspeaker on the tapes sets the tone for all


def house_tone(tapes):
    """The tone colour every clip is brought to: the clearest take, opened up a little where consonants live."""
    t = np.mean([tone(denoise(tapes[r][int(a * SR) : int(b * SR)])) for r, a, b in CLEAR], 0)
    lift = 4.5 * np.exp(-(np.log2(BANDS / 2600) ** 2) / 0.9)
    boom = 3.0 * np.exp(-(np.log2(BANDS / 270) ** 2) / 0.3)
    return t + lift - boom


def declick(x, sharp=6.0, around=0.004):
    """Takes out the ticks of the tape: instants in which the top of the band, where the loudspeakers have nothing, leaps far above its surroundings."""
    q = np.fft.rfftfreq(len(x), 1 / SR)

    def above(f):
        return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (f / np.maximum(q, 1)) ** 8), len(x))

    def mean(v, seconds):
        return smooth(v, int(seconds * SR), 0)

    e = np.sqrt(np.maximum(mean(above(5000) ** 2, 0.001), 0))
    tick = (e > sharp * mean(e, 0.06) + 1e-4).astype(float)
    hide = np.minimum(1, mean((mean(tick, around) > 1e-6).astype(float), 0.002))
    return x - above(1800) * hide


def clean(tapes, target):
    """Each take without its steady noise and in the house tone, laid back into a silent copy of its tape."""
    out = {k: [] for k in tapes}
    for r, a, b in TAKES:
        y = match(denoise(declick(tapes[r][int(a * SR) : int(b * SR)])), target, most=13)
        out[r].append((a, b, y * 10 ** ((LOUD - spoken_level(y)) / 20)))
    return out


def piece(takes, a, b):
    """One phrase: cut from its take, its loudness brought half way to the common level so the sentence keeps its own rise and fall."""
    ta, _, y = next(t for t in takes if t[0] - 0.05 <= a and b <= t[1] + 0.05)
    s, x, z = cut(y, a - ta, b - ta, 0.08 if b - a < 0.95 else 0.05)
    off = LOUD - spoken_level(s)
    return s * 10 ** (0.6 * np.clip(off, -9, 9) / 20), x + ta, z + ta


def onset(x, sure=17.0, maybe=26.0, most=0.06):
    """Takes off what is left of the word before: from the first sure sound back over a soft consonant, but no further."""
    e = envelope(x)
    top = spoken_level(x)
    first = int(np.argmax(e > top - sure))
    a = first
    while a > 0 and first - a < most / 0.005 and e[a - 1] > top - maybe:
        a -= 1
    y = x[int(max(0, a * 0.005 - 0.012) * SR) :].copy()
    n = int(0.008 * SR)
    y[:n] *= np.linspace(0, 1, n)
    return y


def join(parts):
    """Pieces in a row: their silent edges trimmed, a short breath of nothing between."""
    out = []
    for i, p in enumerate(parts):
        out += [np.zeros(int(GAP * SR))] * (i > 0) + [onset(trim(p, 26))]
    return np.concatenate(out)


def ring(x):
    """Lets the last word die away as it does under a roof, instead of ending where the scissors went."""
    ir = room() * 0.55
    ir[: int(0.022 * SR)] = 0
    ir[0] = 1
    y = convolve(np.concatenate([x, np.zeros(int(0.12 * SR))]), ir)
    y[-int(0.05 * SR) :] *= np.linspace(1, 0, int(0.05 * SR))
    return y


def main(a, b, work, out='public/audio/voice/real'):
    tapes = {'a': read(a), 'b': read(b)}
    target = house_tone(tapes)
    takes = clean(tapes, target)
    os.makedirs(work, exist_ok=True)
    os.makedirs(out, exist_ok=True)
    with open('data-src/voice_tone.json', 'w') as f:  # the computer's voice is brought to the same colour
        json.dump([round(float(v), 2) for v in target], f)
    parts, index = {}, []
    for lang, name, words, tape, t0, t1 in CUTS:
        s, x, z = piece(takes[tape], t0, t1)
        parts[lang, name] = s
        index.append({'piece': name, 'lang': lang, 'words': words, 'recording': tape, 'from': round(x, 3), 'to': round(z, 3)})
        write(os.path.join(work, f'{lang}_{name}.wav'), level(s, LOUD))
    clips, ready = {}, []
    for (lang, name), names in recipes().items():
        if any((lang, n) not in parts for n in names):
            continue
        ready.append((np.clip(ring(join([parts[lang, n] for n in names])), -0.97, 0.97), os.path.join(out, f'{name}-{lang}.mp3')))
        clips[f'{name}-{lang}'] = names
    for i in range(0, len(ready), 30):
        mp3s(ready[i : i + 30], os.path.join(work, 'tmp'), '48k')
    for f in os.listdir(out):  # clips no longer wanted
        if f.endswith('.mp3') and f[:-4] not in clips:
            os.remove(os.path.join(out, f))
    with open('data-src/voice_pieces.json', 'w') as f:
        json.dump({'recordings': {'a': 'Central, Western and Harbour line announcement', 'b': 'Mumbai local train announcement'}, 'pieces': index, 'clips': clips}, f, ensure_ascii=False, indent=1)
    print(len(parts), 'pieces', len(clips), 'clips')


if __name__ == '__main__':
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
