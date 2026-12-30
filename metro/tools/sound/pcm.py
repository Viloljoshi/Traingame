"""Reading, writing and measuring sound with numpy and ffmpeg. Everything is mono float at 44.1 kHz unless said otherwise."""
import subprocess

import numpy as np

SR = 44100


def read(path, sr=SR, channels=1):
    """samples of any file ffmpeg can read: (n,) for mono, (n, channels) otherwise"""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(channels), '-ar', str(sr), '-'], check=True, capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return x if channels == 1 else x.reshape(-1, channels)


def write(path, x, sr=SR, rate='64k'):
    """writes wav, or mp3 at a steady bit rate"""
    peak = np.max(np.abs(x)) if len(x) else 0
    if peak > 1:
        raise ValueError(f'{path} would clip: peak {peak:.2f}')
    ch = 1 if x.ndim == 1 else x.shape[1]
    codec = ['-c:a', 'pcm_s16le'] if path.endswith('.wav') else ['-c:a', 'libmp3lame', '-b:a', rate]
    head = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(sr), '-ac', str(ch), '-i', '-', '-map_metadata', '-1']
    subprocess.run([*head, *codec, path], check=True, input=x.astype(np.float32).tobytes())


def db(p):
    return 10 * np.log10(np.maximum(p, 1e-14))


def spectra(x, size=8192, hop=None):
    """power of short stretches: (frames, bins)"""
    hop = hop or size // 2
    n = 1 + max(0, (len(x) - size) // hop)
    win = np.hanning(size)
    out = np.empty((n, size // 2 + 1))
    for i in range(n):
        out[i] = np.abs(np.fft.rfft(x[i * hop : i * hop + size] * win)) ** 2 / (win**2).sum() / (size / 2)
    return out


def bands(power, edges, size, sr=SR):
    """sums bins into bands: (frames, bands)"""
    f = np.arange(power.shape[1]) * sr / size
    return np.stack([power[:, (f >= a) & (f < b)].sum(axis=1) for a, b in zip(edges[:-1], edges[1:])], axis=1)


def band_filter(x, gain, sr=SR):
    """filters by a function of frequency, without shifting anything in time"""
    n = 1 << int(np.ceil(np.log2(len(x) + sr // 4)))
    f = np.fft.rfftfreq(n, 1 / sr)
    return np.fft.irfft(np.fft.rfft(x, n) * gain(f), n)[: len(x)]


def rolloff(low=None, high=None, order=4):
    """a smooth band pass gain for band_filter"""

    def gain(f):
        g = np.ones_like(f)
        if low:
            g *= 1 / np.sqrt(1 + (low / np.maximum(f, 1e-3)) ** (2 * order))
        if high:
            g *= 1 / np.sqrt(1 + (f / high) ** (2 * order))
        return g

    return gain


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)))) if len(x) else 0.0


def tones(x, size=16384, sr=SR, wide=60):
    """how far (dB) the strongest steady tone stands over its surroundings, and where: median power over time, then peak against the local median"""
    p = db(np.median(spectra(x, size), axis=0))
    best = []
    for i in range(wide, len(p) - wide):
        if p[i] == p[i - 3 : i + 4].max():
            near = np.median(np.concatenate([p[i - wide : i - 5], p[i + 6 : i + wide]]))
            best.append((round(float(p[i] - near), 1), round(i * sr / size, 1)))
    return sorted(best, reverse=True)
