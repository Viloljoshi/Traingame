"""Signal helpers for the station announcer: reading, noise reduction, tone matching, levelling and clean cuts.

Needs only numpy (the python that comes with the Mac's developer tools has it: /usr/bin/python3).
"""
import subprocess
import wave

import numpy as np

SR = 44100
N, HOP = 2048, 512
WIN = np.hanning(N + 1)[:N]
FREQ = np.fft.rfftfreq(N, 1 / SR)


def read(path):
    """A 16-bit WAV as mono floats, both channels averaged."""
    with wave.open(path) as w:
        if w.getframerate() != SR or w.getsampwidth() != 2:
            raise ValueError(f'{path}: needs 16 bit, {SR} Hz')
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).reshape(-1, w.getnchannels())
    return x.astype(np.float64).mean(1) / 32768


def write(path, x):
    """Mono 16-bit WAV."""
    with wave.open(path, 'w') as w:
        w.setparams((1, 2, SR, 0, 'NONE', ''))
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


def db(v):
    return 20 * np.log10(np.maximum(v, 1e-9))


def stft(x):
    pad = np.concatenate([np.zeros(N), x, np.zeros(N + HOP)])
    n = (len(pad) - N) // HOP
    return np.fft.rfft(np.lib.stride_tricks.sliding_window_view(pad, N)[::HOP][:n] * WIN, axis=1)


def istft(S, length):
    out = np.zeros(len(S) * HOP + N)
    norm = np.zeros_like(out)
    for i, f in enumerate(np.fft.irfft(S, axis=1) * WIN):
        out[i * HOP : i * HOP + N] += f
        norm[i * HOP : i * HOP + N] += WIN**2
    return (out / np.maximum(norm, 1e-3))[N : N + length]


def smooth(a, k, axis):
    """Running mean over k neighbours."""
    if k < 2:
        return a
    pad = [(0, 0)] * a.ndim
    pad[axis] = (k // 2, k - 1 - k // 2)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis)
    c = np.concatenate([np.zeros_like(np.take(c, [0], axis)), c], axis)
    n = c.shape[axis]
    return (np.take(c, range(k, n), axis) - np.take(c, range(0, n - k), axis)) / k


def denoise(x, floor_db=-14.0, over=1.6, quiet=8):
    """Takes the steady noise of a platform down: each frequency's quiet level is measured over the whole stretch and subtracted, never below floor_db."""
    S = stft(x)
    P = smooth(np.abs(S) ** 2, 3, 0)
    noise = np.percentile(P, quiet, axis=0) * 1.5
    gain = np.sqrt(np.maximum(1 - over * noise / np.maximum(P, 1e-12), 0))
    gain = np.maximum(smooth(smooth(gain, 3, 0), 3, 1), 10 ** (floor_db / 20))
    return istft(S * gain, len(x))


def envelope(x, step=0.005, width=0.012):
    """Loudness in dB every step seconds."""
    h, w = int(SR * step), int(SR * width)
    c = np.concatenate([[0], np.cumsum(x**2)])
    i = np.arange(0, len(x), h)
    a, b = np.maximum(i - w // 2, 0), np.minimum(i + w // 2, len(x))
    return db(np.sqrt((c[b] - c[a]) / np.maximum(b - a, 1)))


def spoken_level(x):
    """RMS in dB of the frames in which somebody speaks."""
    e = envelope(x, 0.01, 0.02)
    loud = e[e > np.percentile(e, 95) - 18]
    return 10 * np.log10(np.mean(10 ** (loud / 10)))


BANDS = 120 * 2 ** (np.arange(0, 34) / 6)


def tone(x):
    """Average spectrum of the speech in dB per sixth of an octave, 120 Hz to 5.4 kHz, relative to its own mean."""
    S = np.abs(stft(x)) ** 2
    e = S[:, (FREQ > 200) & (FREQ < 4000)].sum(1)
    P = S[e > np.percentile(e, 45)].mean(0)
    t = np.array([10 * np.log10(P[(FREQ >= f / 1.13) & (FREQ < f * 1.13)].mean() + 1e-12) for f in BANDS])
    return t - t[(BANDS > 250) & (BANDS < 2500)].mean()


def shape(x, curve_db, low=190.0, high=5200.0):
    """Applies a curve given at BANDS (dB) and closes the band softly at both ends."""
    g = np.interp(np.log(np.maximum(FREQ, 1)), np.log(BANDS), curve_db)
    g = 10 ** (g / 20) / np.sqrt(1 + (low / np.maximum(FREQ, 1)) ** 6) / np.sqrt(1 + (FREQ / high) ** 8)
    return istft(stft(x) * g, len(x))


def match(x, target, most=10.0, strength=1.0):
    """Gives x the average tone colour of target (from tone()), moved by at most `most` dB in any band."""
    d = smooth(np.clip((target - tone(x)) * strength, -most, most), 3, 0)
    return shape(x, d)


def lowest(x, t, reach=0.05):
    """The quietest instant within reach seconds of t: the place to cut."""
    a = max(0, int((t - reach) * SR))
    e = envelope(x[a : int((t + reach) * SR)], 0.002, 0.008)
    pull = np.abs(np.linspace(-1, 1, len(e))) * 1.5  # a slight preference for the time asked for
    return a / SR + float(np.argmin(e + pull)) * 0.002


def cut(x, a, b, reach=0.05, fade_in=0.006, fade_out=0.03):
    """The stretch a..b seconds, cut at the quietest instants nearby and faded so that no edge clicks. Returns (sound, a, b)."""
    a, b = lowest(x, a, reach), lowest(x, b, reach)
    y = x[int(a * SR) : int(b * SR)].copy()
    i, o = int(fade_in * SR), int(fade_out * SR)
    y[:i] *= np.sin(np.linspace(0, np.pi / 2, i)) ** 2
    y[-o:] *= np.cos(np.linspace(0, np.pi / 2, o)) ** 2
    return y, a, b


def trim(x, under=30.0, keep_in=0.012, keep_out=0.05):
    """Takes off what is quieter than `under` dB below speech at both ends."""
    e = envelope(x)
    on = np.where(e > spoken_level(x) - under)[0]
    if not len(on):
        return x
    a = max(0, int((on[0] * 0.005 - keep_in) * SR))
    b = min(len(x), int((on[-1] * 0.005 + keep_out) * SR))
    return x[a:b]


def level(x, to=-19.0, top=0.89):
    """Sets the loudness of the speech; the few peaks above `top` are rounded off."""
    y = x * 10 ** ((to - spoken_level(x)) / 20)
    k = 0.6
    over = np.abs(y) > k
    y[over] = np.sign(y[over]) * (k + (top - k) * np.tanh((np.abs(y[over]) - k) / (top - k)))
    return y


def mp3s(clips, tmp, rate='40k'):
    """Writes several clips at once. clips: [(sound, path of the mp3)], tmp: start of the names of working files."""
    ins, outs = [], []
    for i, (x, path) in enumerate(clips):
        write(f'{tmp}{i}.wav', x)
        ins += ['-i', f'{tmp}{i}.wav']
        outs += ['-map', str(i), '-ar', '24000', '-ac', '1', '-b:a', rate, path]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, *outs], check=True)
