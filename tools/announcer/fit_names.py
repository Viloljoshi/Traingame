"""Brings station names of the computer's voice to the pitch, pace and echo of the recorded announcer, for lists of stops in which only a name or two is missing.

The names both voices say show what is needed: how high the recorded one lies, how much quicker it is, and that a name inside a list does not fall at its end.
Usage: /usr/bin/python3 tools/announcer/fit_names.py n-MLND-mr n-MLND-hi ...     (fit_names.mjs says which are needed)
"""
import glob
import os
import sys
import tempfile

import numpy as np
from real_pieces import ring
from shape_voice import apart
from sound import SR, level, mp3s, smooth, trim

VOICE = 'public/audio/voice'
LOUD = -19.0
STEP = 0.005
LOW, HIGH = 140, 420  # Hz a woman announcer speaks in
CALM = 0.6  # how much of the ups and downs of a name is kept
SETTLE = 0.96  # of the middle pitch: a name in a list goes no lower at its end
BEND = (0.8, 1.35)  # most the pitch is moved at any instant
SHORTEST = 0.42


def pitch(x):
    """Pitch in Hz every STEP seconds, 0 where there is no voice."""
    n, h = int(0.032 * SR), int(STEP * SR)
    pad = np.concatenate([np.zeros(n // 2), x, np.zeros(n)])
    a, b = SR // HIGH, SR // LOW
    top = np.sqrt(np.max(smooth(x**2, n, 0)))
    out = []
    for i in range(0, len(x), h):
        w = pad[i : i + n] * np.hanning(n)
        if np.sqrt((w**2).mean() * 2.7) < top * 0.08:
            out.append(0.0)
            continue
        c = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * n)) ** 2)[:n]
        c = c / c[0] / np.maximum(1 - np.arange(n) / n, 0.2)
        k = a + int(np.argmax(c[a:b]))
        out.append(SR / k if c[k] > 0.5 else 0.0)
    f = np.array(out)
    mid = np.median(f[f > 0])
    f[(f > mid * 1.45) | (f < mid / 1.45)] = 0  # slips of an octave
    return f


def filled(f):
    """The pitch carried over the gaps between voiced sounds."""
    on = np.flatnonzero(f)
    return smooth(np.interp(np.arange(len(f)), on, f[on]), 5, 0)


def spoken(x):
    return len(trim(x, 26)) / SR


def wanted(f, middle):
    """The pitch the name is to have: near that of the recorded names, calmer, and not falling away at the end."""
    g = middle * (f / np.median(f)) ** CALM
    end = np.linspace(0, 1, len(g)) > 0.6
    g[end] = np.maximum(g[end], middle * SETTLE)
    return np.clip(smooth(g, 9, 0), f * BEND[0], f * BEND[1])


def marks(x, f):
    """One instant in every period, at its strongest point."""
    at, out = 0.0, []
    while at < len(x):
        p = SR / f[min(len(f) - 1, int(at / SR / STEP))]
        a = int(max(0, at - p * 0.25))
        b = int(min(len(x), at + p * 0.25))
        k = a + int(np.argmax(x[a:b])) if b > a else int(at)
        out.append(k)
        at = max(k, at - p * 0.2) + p
    return np.array(out)


def say(x, middle, pace):
    """The same voice at another pitch and pace: its periods are laid down closer together, and some left out."""
    f = filled(pitch(x))
    g = wanted(f, middle)
    m = marks(x, f)
    out = np.zeros(int(len(x) * pace) + SR // 10)
    weight = np.zeros_like(out)
    at = float(m[0])
    while at < len(x) * pace:
        source = at / pace
        k = m[int(np.argmin(np.abs(m - source)))]
        i = min(len(f) - 1, int(source / SR / STEP))
        p = int(SR / f[i])
        lo, hi = max(0, k - p), min(len(x), k + p)
        w = np.hanning(2 * p + 1)[lo - k + p : hi - k + p]
        o = int(at) - (k - lo)
        if o >= 0 and o + hi - lo <= len(out):
            out[o : o + hi - lo] += x[lo:hi] * w
            weight[o : o + hi - lo] += w
        at += SR / g[i]
    return out / np.maximum(weight, 0.5)


def house(lang):
    """From the names both voices say: the middle pitch of the recorded one, and how long it takes against the computer's."""
    pairs = [(p, p.replace('/real/', '/made/')) for p in sorted(glob.glob(f'{VOICE}/real/n-*-{lang}.mp3'))]
    both = [(apart(a), apart(b)) for a, b in pairs if os.path.exists(b)]
    high = np.median(np.concatenate([[v for v in pitch(a) if v] for a, _ in both]))
    return float(high), float(sum(spoken(a) for a, _ in both) / sum(spoken(b) for _, b in both))


def main(names):
    os.makedirs(f'{VOICE}/fit', exist_ok=True)
    ready = []
    for lang in sorted({n[-2:] for n in names}):
        middle, pace = house(lang)
        sys.stdout.write(f'{lang}: {middle:.0f} Hz, {pace:.2f} of the time\n')
        for n in (n for n in names if n.endswith(lang)):
            x = trim(apart(f'{VOICE}/made/{n}.mp3'), 30)
            y = say(x, middle, max(pace, min(1, SHORTEST * SR / len(x))))
            ready.append((np.clip(ring(level(trim(y, 28), LOUD)), -0.97, 0.97), f'{VOICE}/fit/{n}.mp3'))
    with tempfile.TemporaryDirectory() as tmp:
        for i in range(0, len(ready), 30):
            mp3s(ready[i : i + 30], os.path.join(tmp, 'n'), '48k')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
