"""Cuts the beds and single sounds of the metro out of the recordings listed in metro/data-src/sound/CREDITS.md.

Usage: /usr/bin/python3 -I metro/tools/sound/cut.py <folder with <id>/a.mp3 for each recording>
Beds are made steady (no swells, no whistles standing out, no speech) so that the game can play overlapping stretches of them from anywhere without a pattern being heard.
"""
import os
import site
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path += [site.getusersitepackages(), HERE]
import numpy as np  # noqa: E402
from pcm import SR, band_filter, db, read, rms, rolloff, tones, write  # noqa: E402

OUT = os.path.join(HERE, '../../../public/metro/audio')
N, HOP = 4096, 1024
WIN = np.hanning(N + 1)[:N]
LEVEL = -24.0  # dB RMS of every bed, so that the game's own levels mean something

# name: recording, from, to (seconds), lowest and highest frequency kept
BEDS = {
    'saloon': ('77093', 13, 43, 45, 11000),  # Singapore MRT, running, in the car
    'cruise': ('aporee_51433_58688', 46, 84, 70, 12000),  # Delhi Metro, running, in the car
    'tunnel': ('835507', 96, 124, 40, 9000),  # Vienna U6, fast, in the car: fuller below
    'beside': ('620300', 26, 44, 50, 9000),  # Delhi Metro passing, from outside
    'hall': ('aporee_52842_60374', 20, 46, 90, 10000),  # Rajiv Chowk station, Delhi
    'street': ('620300', 0.5, 21, 60, 8000),  # the street under a Delhi station
    'air': ('77093', 96, 117, 90, 9000),  # a Singapore car standing: ventilation
}
# name: recording, from, to, lowest, highest, peak
SINGLES = {
    'open': ('835507', 58.22, 59.3, 90, 7000, 0.5),
    'shut': ('835507', 69.54, 70.15, 70, 7000, 0.5),
}


def stft(x):
    pad = np.concatenate([np.zeros(N), x, np.zeros(N + HOP)])
    n = (len(pad) - N) // HOP
    return np.stack([np.fft.rfft(pad[i * HOP : i * HOP + N] * WIN) for i in range(n)])


def istft(S, length):
    out = np.zeros(len(S) * HOP + N)
    for i, f in enumerate(np.fft.irfft(S, axis=1) * WIN):
        out[i * HOP : i * HOP + N] += f
    return out[N : N + length] / (np.sum(WIN**2) / HOP)


def running(a, k, how):
    pad = np.pad(a, (k // 2, k // 2), mode='edge')
    return how(np.lib.stride_tricks.sliding_window_view(pad, k), axis=1)


def steady(x):
    """Lowers whistles to the level of their surroundings, then evens out swells in every third of an octave."""
    S = stft(x)
    for _ in range(3):
        long = db(np.median(np.abs(S) ** 2, axis=0) + 1e-12)
        around = running(running(long, 61, np.median), 9, np.mean)
        S = S * 10 ** (-np.maximum(running(long, 3, np.max) - around - 1.0, 0) * (long > around + 1.5) / 20)
    f = np.arange(S.shape[1]) * SR / N
    edges = np.concatenate([[0], 60 * 2 ** (np.arange(0, 26) / 3), [SR]])
    gain = np.ones(S.shape)
    for a, b in zip(edges[:-1], edges[1:]):
        band = (f >= a) & (f < b)
        if not band.any():
            continue
        level = db(np.mean(np.abs(S[:, band]) ** 2, axis=1) + 1e-12)
        slow = running(level, 21, np.mean)
        change = np.clip(np.median(slow) - slow, -14, 8)
        # what sticks out for a moment (a word, a step, a bump) is pressed down as well
        change -= np.maximum(level - slow - 4, 0) * 0.8
        gain[:, band] = 10 ** (running(change, 3, np.mean)[:, None] / 20)
    return istft(S * gain, len(x))


def round_trip(x, seconds=2.5):
    """joins the end to the beginning with a long crossfade of equal power"""
    n = int(seconds * SR)
    k = np.linspace(0, np.pi / 2, n)
    y = x[: len(x) - n].copy()
    y[:n] = x[:n] * np.sin(k) + x[len(x) - n :] * np.cos(k)
    return y


def spoilt(x, ms=2):
    """places in samples, last first, where the recorder dropped out for a moment or something ticked"""
    n = int(ms * SR / 1000)
    m = len(x) // n
    level = np.abs(x[: m * n].reshape(m, n)).max(axis=1)
    jump = np.abs(np.diff(x, 2, append=[0, 0]))[: m * n].reshape(m, n).max(axis=1)
    hole = level < 0.25 * np.median(level)
    tick = jump > 3.2 * running(jump, 151, np.median)
    for bad, least in ((hole, 5), (tick, 1)):
        edges = np.flatnonzero(np.diff(np.concatenate([[False], bad, [False]]).astype(int))).reshape(-1, 2)
        yield from (((a - 1) * n, (b + 1) * n) for a, b in edges[::-1] if b - a >= least)


def whole(x, join=0.05):
    """Takes those places out, and joins what is on both sides with a crossfade."""
    j = int(join * SR)
    k = np.linspace(0, np.pi / 2, j)
    places = sorted(spoilt(x), reverse=True)
    for a, b in places:
        if a >= j and b + j <= len(x):
            x = np.concatenate([x[: a - j], x[a - j : a] * np.cos(k) + x[b : b + j] * np.sin(k), x[b + j :]])
    if places:
        sys.stdout.write(f'   mended {len(places)} places, {sum(b - a for a, b in places) / SR:.2f} s\n')
    return x


def bed(folder, rec, a, b, low, high):
    x = read(os.path.join(folder, rec, 'a.mp3'))[int(a * SR) : int(b * SR)]
    y = round_trip(steady(band_filter(whole(x), rolloff(low, high))))
    y *= 10 ** (LEVEL / 20) / rms(y)
    return np.where(np.abs(y) > 0.7, np.sign(y) * (0.7 + 0.2 * np.tanh((np.abs(y) - 0.7) / 0.2)), y)


def single(folder, rec, a, b, low, high, peak):
    y = band_filter(read(os.path.join(folder, rec, 'a.mp3'))[int(a * SR) : int(b * SR)], rolloff(low, high))
    i, o = int(0.006 * SR), int(0.25 * SR)
    y[:i] *= np.linspace(0, 1, i)
    y[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return y * peak / np.max(np.abs(y))


def main(folder):
    os.makedirs(OUT, exist_ok=True)
    for name, how in BEDS.items():
        y = bed(folder, *how)
        write(os.path.join(OUT, f'{name}.mp3'), y, rate='72k')
        sys.stdout.write(f'{name}: {len(y) / SR:.1f} s, peak {np.max(np.abs(y)):.2f}, tones {tones(y)[:3]}\n')
    for name, how in SINGLES.items():
        write(os.path.join(OUT, f'{name}.mp3'), single(folder, *how), rate='64k')


if __name__ == '__main__':
    np.seterr(all='ignore')
    main(sys.argv[1])
