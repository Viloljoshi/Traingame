"""Makes the computer's voice sit beside the recorded announcer: same tone colour, a worn loudspeaker, the echo of a platform, same loudness.

Usage: /usr/bin/python3 tools/announcer/shape_voice.py jobs.json     jobs: {"said": wav with a second or more of silence between phrases, or a list of one wav for each, "clips": [one mp3 for each]}
"""
import json
import subprocess
import sys

import numpy as np
from sound import BANDS, SR, level, match, mp3s, read, trim

LOUD = -19.0


def room(seconds=0.42, seed=3):
    """A short platform echo: the voice itself, a few walls, then a soft tail."""
    r = np.random.default_rng(seed)
    t = np.arange(int(seconds * SR)) / SR
    ir = r.normal(size=len(t)) * np.exp(-t / 0.075) * 0.012 * np.minimum(1, t / 0.02)
    for at, g in ((0.013, 0.2), (0.029, -0.16), (0.047, 0.12), (0.071, 0.09), (0.103, -0.06)):
        ir[int(at * SR)] += g
    ir[0] = 1
    return ir


def convolve(x, ir):
    n = len(x) + len(ir)
    f = 1 << int(np.ceil(np.log2(n)))
    return np.fft.irfft(np.fft.rfft(x, f) * np.fft.rfft(ir, f), f)[: n - 1]


def horn(x, drive=1.7):
    """A horn loudspeaker driven a little too hard: uneven, so that it colours the voice the way the recordings are coloured."""
    y = x / (np.max(np.abs(x)) + 1e-9)
    return np.tanh(drive * y + 0.12 * y**2) / np.tanh(drive)


def voice(x, target, ir):
    y = match(trim(x, 36), target, most=12)
    y = horn(y)
    y = convolve(np.concatenate([y, np.zeros(int(0.1 * SR))]), ir)
    return trim(level(match(y, target, most=5, strength=0.8), LOUD), 27)


def phrases(x, least=0.6):
    """What was said, cut at the long silences."""
    loud = np.where(np.abs(x) > 0.0008)[0]
    ends = np.where(np.diff(loud) > least * SR)[0]
    starts = np.concatenate([[loud[0]], loud[ends + 1]])
    stops = np.concatenate([loud[ends], [loud[-1]]])
    pad = int(0.02 * SR)
    return [np.concatenate([np.zeros(pad), x[a : b + 1], np.zeros(pad)]) for a, b in zip(starts, stops)]


def apart(path):
    """One phrase from a wav of its own, whatever its sample rate."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', str(SR), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype=np.int16) / 32768


def main(arg):
    with open('data-src/voice_tone.json') as f:
        target = np.array(json.load(f))
    if len(target) != len(BANDS):
        raise ValueError('data-src/voice_tone.json does not fit the bands of sound.py; run real_pieces.py again')
    ir = room()
    with open(arg) as f:
        job = json.load(f)
    said = [apart(p) for p in job['said']] if isinstance(job['said'], list) else phrases(read(job['said']))
    if len(said) != len(job['clips']):
        sys.exit(f"{len(said)} phrases heard, {len(job['clips'])} expected")
    mp3s([(voice(x, target, ir), clip) for x, clip in zip(said, job['clips'])], arg + '-')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(*sys.argv[1:])
