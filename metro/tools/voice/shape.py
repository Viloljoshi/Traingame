"""Gives what the computer's voice said the sound of a metro's loudspeakers: even tone, even loudness, a little of the room.

Usage: /usr/bin/python3 metro/tools/voice/shape.py jobs.json     [{"said": wav, "out": mp3, "hall": bool, "lang": "mr"|"hi"|"en"}]
"""
import json
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sound'))
from pcm import SR, band_filter, read, rms, rolloff  # noqa: E402

LOUD = -20.0  # LUFS
RATE = 22050  # Hz: the voices have next to nothing above
BITS = '24k'  # speech needs no more, and there are nearly two thousand clips
TOP = 0.86


def bell(f, at, gain, width):
    """dB bump at a frequency, width in octaves"""
    return gain * np.exp(-((np.log2(np.maximum(f, 1) / at) / width) ** 2))


def tone(lang):
    """The Kannada voice is boxy at 300-500 Hz and dull above 3 kHz; the English one only needs its lows trimmed so that the two sit together."""

    def gain(f):
        curve = bell(f, 380, -2.5, 0.6) + bell(f, 3300, 3.5, 0.8) + bell(f, 6500, 3.0, 0.7) if lang != 'en' else bell(f, 250, -1.5, 0.7) + bell(f, 3000, 1.0, 0.8)
        return 10 ** (curve / 20) * rolloff(130, 8200, 2)(f)

    return gain


def envelope(x, ms):
    n = max(1, int(SR * ms / 1000))
    c = np.concatenate([[0], np.cumsum(np.pad(x**2, (n // 2, n - n // 2), mode='edge'))])
    return np.sqrt(np.maximum(c[n:] - c[:-n], 0)[: len(x)] / n)


def trim(x, under=38, before=0.02, after=0.06):
    e = envelope(x, 12)
    on = np.where(e > e.max() * 10 ** (-under / 20))[0]
    a, b = max(0, on[0] - int(before * SR)), min(len(x), on[-1] + int(after * SR))
    y = x[a:b].copy()
    i, o = int(0.008 * SR), int(0.05 * SR)
    y[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
    y[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return y


def press(x, ratio=2.2):
    """light compression around the usual level of the speech"""
    e = envelope(x, 60)
    usual = np.sqrt(np.mean(e[e > e.max() * 0.1] ** 2))
    return x * np.minimum(1.6, (np.maximum(e, usual * 0.2) / usual) ** (1 / ratio - 1))


# seconds, decay, level of the tail against the voice in dB, first echoes
ROOMS = {
    False: (0.3, 0.055, -17, ((0.006, 0.12), (0.011, -0.08), (0.019, 0.05))),
    True: (1.2, 0.24, -12, ((0.031, 0.13), (0.053, -0.1), (0.082, 0.08), (0.121, 0.06))),
}


def room(hall):
    """Impulse response: a saloon full of cloth and people, or a hard, high platform hall. The words must stay clear in both."""
    length, decay, wet, walls = ROOMS[hall]
    t = np.arange(int(length * SR)) / SR
    tail = np.random.default_rng(7).normal(size=len(t)) * np.exp(-t / decay) * np.minimum(1, t / 0.015)
    tail = band_filter(tail, rolloff(250, 3800, 2))
    tail *= 10 ** (wet / 20) / np.sqrt(np.sum(tail**2))
    for at, g in walls:
        tail[int(at * SR)] += g
    tail[0] = 1
    return tail


def convolve(x, ir):
    n = len(x) + len(ir)
    size = 1 << int(np.ceil(np.log2(n)))
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:n]


def loudness(x):
    """LUFS of a short mono clip, by the weighting and gates of BS.1770 (weighting drawn from its published response)."""
    f1, f2 = 38.0, 1500.0
    y = band_filter(x, lambda f: 1 / np.sqrt(1 + (f1 / np.maximum(f, 1e-3)) ** 4) * 10 ** (4.0 / 20 * f**2 / (f**2 + f2**2)))
    n, hop = int(0.4 * SR), int(0.1 * SR)
    y = np.pad(y, (0, max(0, n - len(y))))
    p = np.array([np.mean(y[i : i + n] ** 2) for i in range(0, len(y) - n + 1, hop)])
    p = p[p > 10 ** (-7)]
    return -0.691 + 10 * np.log10(np.mean(p[p > np.mean(p) / 10]))


def level(x):
    y = x * 10 ** ((LOUD - loudness(x)) / 20)
    soft = 0.6
    over = np.abs(y) > soft
    y[over] = np.sign(y[over]) * (soft + (TOP - soft) * np.tanh((np.abs(y[over]) - soft) / (TOP - soft)))
    return y


def finish(x, under=46):
    """ends the room's tail where it can no longer be heard"""
    e = envelope(x, 30)
    on = np.where(e > e.max() * 10 ** (-under / 20))[0]
    y = x[: min(len(x), on[-1] + 1)].copy()
    o = min(len(y), int(0.08 * SR))
    y[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return y


def main(path):
    with open(path) as f:
        jobs = json.load(f)
    rooms = {hall: room(hall) for hall in {j['hall'] for j in jobs}}
    for j in jobs:
        x = read(j['said'])
        if rms(x) < 1e-4:
            raise ValueError(f"{j['said']} is silent")
        y = level(finish(convolve(press(band_filter(trim(x), tone(j['lang']))), rooms[j['hall']])))
        raw = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-ar', str(RATE), '-b:a', BITS, j['out']]
        subprocess.run(raw, check=True, input=y.astype(np.float32).tobytes())


if __name__ == '__main__':
    main(sys.argv[1])
