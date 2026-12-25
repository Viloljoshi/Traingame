"""Marathi and Hindi: gives every "next station" call a clearly and rightly spoken name.

The computer's voice said each name four times: after "next station," and on its own, in both languages, and now and then it hurries through one or slurs it.
The takes vote: one that is unlike the others, or much shorter, is replaced by the take that is most like them. A call is then put together again
from one clean "next station," and that name: one voice throughout, as station announcers do it.

Usage: /usr/bin/python3 tools/announcer/clear_names.py [folder of clips]     run it once after make_voices.mjs has made new Marathi or Hindi clips
"""
import glob
import json
import os
import sys
import tempfile

import numpy as np
from shape_voice import apart
from sound import SR, level, mp3s

STEP = SR // 100
PAUSE = 0.28  # seconds between "next station," and the name
SHORT = 0.8  # of the usual length: hurried
UNLIKE = 0.1  # this much further from the others than the best take: slurred
LATE = 0.1  # seconds of silence before a name that are too many
LOUD = -19.0
OPENING = (0.75, 1.15)  # seconds "next station" takes
LANGS = ('mr', 'hi')
TWO_NAMES = {'BA', 'SION', 'PR', 'PL'}  # another name in Hindi than in Marathi


def loud(x):
    n = len(x) // STEP
    e = np.sqrt((x[: n * STEP].reshape(n, STEP) ** 2).mean(1))
    return e > e.max() * 0.06


def gaps(x, least=11):
    """silences inside a clip as (first, last) hundredths of a second"""
    edges = np.flatnonzero(np.diff(np.r_[0, loud(x).astype(int), 0]))
    return [(a, b) for a, b in zip(edges[1:-1:2], edges[2::2]) if b - a >= least]


def split(x, span):
    """the opening and the name, or None where the pause between them is not plain to see"""
    for a, b in gaps(x):
        if span[0] <= a / 100 <= span[1]:
            return x[: a * STEP + STEP], x[max(0, b * STEP - STEP) :]
    return None


def seconds(x):
    on = np.flatnonzero(loud(x))
    return (on[-1] - on[0]) / 100


def tight(x):
    """without the silence before the first sound"""
    return x[max(0, int(np.flatnonzero(loud(x))[0]) - 2) * STEP :]


def fade(x, n=int(0.006 * SR)):
    y = x.copy()
    y[:n] *= np.linspace(0, 1, n)
    y[-n:] *= np.linspace(1, 0, n)
    return y


def tones(x):
    """what was said, as eleven figures and their movement every hundredth and a quarter of a second"""
    n, hop = int(0.025 * SR), SR // 80
    f = np.fft.rfftfreq(4096, 1 / SR)
    mel = np.linspace(2595 * np.log10(1 + 180 / 700), 2595 * np.log10(1 + 5500 / 700), 26)
    hz = 700 * (10 ** (mel / 2595) - 1)
    bank = np.array([np.clip(np.minimum((f - a) / (b - a), (c - f) / (c - b)), 0, None) for a, b, c in zip(hz, hz[1:], hz[2:])])
    turn = np.cos(np.pi * np.outer(np.arange(11), np.arange(24) + 0.5) / 24)
    crisp = np.append(x[1:] - 0.95 * x[:-1], 0)
    w = np.lib.stride_tricks.sliding_window_view(crisp, n)[::hop] * np.hamming(n)
    c = (np.log((np.abs(np.fft.rfft(w, 4096)) ** 2) @ bank.T + 3e-3)) @ turn.T
    d = np.zeros_like(c)
    d[2:-2] = (c[4:] - c[:-4]) * 0.5 + (c[3:-1] - c[1:-3]) * 0.25
    return np.hstack([c, d * 1.6])


def unlike(a, b):
    """how far two takes are apart when their timing is evened out"""
    d = np.sqrt(((a[:, None] - b[None]) ** 2).mean(2))
    n, m = d.shape
    o = np.full((n + 1, m + 1), np.inf)
    o[0, 0] = 0
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            o[i, j] = d[i - 1, j - 1] + min(o[i - 1, j - 1], o[i - 1, j] + 0.3, o[i, j - 1] + 0.3)
    return o[n, m] / max(n, m)


def vote(takes, spread):
    """how unlike the others each take is, and how long. takes: {(kind, lang): sound}"""
    heard = {k: tones(x) / spread for k, x in takes.items()}
    far = {k: np.mean([unlike(heard[k], heard[o]) for o in heard if o != k]) if len(heard) > 1 else 0 for k in heard}
    return far, {k: seconds(x) for k, x in takes.items()}


def choose(own, allowed, far, long):
    """the take to use in place of `own`, or None if that one is good"""
    usual = np.median(list(long.values()))
    sound = [k for k in allowed if long[k] >= SHORT * usual] or list(allowed)
    best = min(sound, key=lambda k: far[k])
    good = own in long and long[own] >= SHORT * usual and far[own] <= far[best] + UNLIKE
    return None if good or best == own else best


def mend(folder, words):
    clip = lambda kind, code, lang: f'{folder}/{kind}-{code}-{lang}.mp3'
    codes = [os.path.basename(p)[3:-7] for p in sorted(glob.glob(clip('nx', '*', 'mr')))]
    codes = [c for c in codes if all(os.path.exists(clip('n', c, l)) for l in LANGS)]
    calls = {(c, l): split(apart(clip('nx', c, l)), OPENING) for c in codes for l in LANGS}
    opening = {}
    for l in LANGS:
        whole = [calls[c, l][0] for c in codes if calls[c, l]]
        middle = np.median([seconds(x) for x in whole])
        opening[l] = min(whole, key=lambda x: abs(seconds(x) - middle))
    takes = {c: {**{('n', l): tight(apart(clip('n', c, l))) for l in LANGS}, **{('nx', l): tight(calls[c, l][1]) for l in LANGS if calls[c, l]}} for c in codes}
    spread = np.vstack([tones(x) for c in codes[::4] for x in takes[c].values()]).std(0)
    out, told = [], []
    for c in codes:
        groups = [[l] for l in LANGS] if c in TWO_NAMES else [LANGS]
        for group in groups:
            far, long = vote({k: x for k, x in takes[c].items() if k[1] in group}, spread)
            for kind in ('nx', 'n'):
                for l in group:
                    same = [k for k in far if words[c, k[1]] == words[c, l]]
                    k = choose((kind, l), same, far, long)
                    if not k and kind == 'n' and len(apart(clip('n', c, l))) - len(takes[c]['n', l]) > LATE * SR:
                        k = ('n', l)  # good, but it starts with a silence
                    if not k:
                        continue
                    name = fade(level(takes[c][k], LOUD))
                    told.append(f'{kind}-{c}-{l} from {k[0]}-{c}-{k[1]}')
                    out.append((np.concatenate([fade(level(opening[l], LOUD)), np.zeros(int(PAUSE * SR)), name]) if kind == 'nx' else name, clip(kind, c, l)))
    with tempfile.TemporaryDirectory() as tmp:
        mp3s(out, f'{tmp}/')
    return told


if __name__ == '__main__':
    with open('data-src/voice_script.json') as f:
        said = {k: v.split('|')[-1].strip(' ,') for k, v in json.load(f).items() if k.startswith('n-')}
    told = mend(sys.argv[1] if len(sys.argv) > 1 else 'public/audio/voice/made', {tuple(k[2:].rsplit('-', 1)): v for k, v in said.items()})
    print(len(told), 'clips mended:', ', '.join(told))
