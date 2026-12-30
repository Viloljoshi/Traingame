"""Measures rendered runs: level by speed, clipping, clicks, tones that stand out, repetition.

Usage: /usr/bin/python3 metro/tools/sound/measure.py run.wav ...     (made by measure.mjs)
"""
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pcm import SR, band_filter, read, rms, rolloff, tones  # noqa: E402

TRIP = {'stand': (0.5, 3), 'pull1': (4, 7), 'pull2': (8, 12), 'pull3': (14, 20), 'cruise': (27, 38), 'brake1': (41, 47), 'brake2': (52, 57), 'end': (59, 62), 'still': (66, 69.5)}
COAST = {'steady': (2, 44)}


def level(x):
    return round(20 * np.log10(rms(x) + 1e-9), 1)


def clicks(x):
    """places where the wave jumps far more than around it: sudden steps, not the soft blows of the rail gaps"""
    d = np.abs(np.diff(x, 2))
    n = 441
    d = d[: len(d) // n * n].reshape(-1, n)
    return int(np.sum(d.max(axis=1) > 14 * (np.median(d, axis=1) + 2e-5)))


def repeats(x):
    """the strongest likeness of the sound with itself 0.4 to 35 s later, and where"""
    y = band_filter(x, rolloff(80, 3000))
    n = 1 << int(np.ceil(np.log2(2 * len(y))))
    c = np.fft.irfft(np.abs(np.fft.rfft(y, n)) ** 2, n)[: len(y)]
    c = c / c[0] * len(y) / np.maximum(1, len(y) - np.arange(len(y)))
    a, b = int(0.4 * SR), min(int(35 * SR), len(y) - 5 * SR)
    at = a + int(np.argmax(c[a:b]))
    return round(float(c[at]), 3), round(at / SR, 2)


def main(files):
    np.seterr(all='ignore')
    for path in files:
        x = read(path)
        name = os.path.basename(path)[:-4]
        parts = COAST if name.startswith('coast') else TRIP
        sys.stdout.write(f'{name}: peak {np.max(np.abs(x)):.2f}, clicks {clicks(x)}, repeats {repeats(x[2 * SR : 44 * SR]) if parts is COAST else "-"}\n')
        for part, (a, b) in parts.items():
            y = x[int(a * SR) : int(b * SR)]
            out = [t for t in tones(y, 8192, wide=40)[:3] if t[1] > 90]
            sys.stdout.write(f'   {part:7} {level(y):6} dB   low {level(band_filter(y, rolloff(None, 200))):6}  mid {level(band_filter(y, rolloff(200, 1500))):6}  high {level(band_filter(y, rolloff(1500, None))):6}   tones {out}\n')


if __name__ == '__main__':
    main(sys.argv[1:])
