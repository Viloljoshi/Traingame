// A page to listen to the metro's sound by hand, and to render runs of a train to memory so that they can be measured (metro/tools/sound/measure.mjs).
import { Announcer } from '../../src/audio/announcer.js';
import { MetroSound } from '../../src/audio/sound.js';
import { RAKES, rakeOf } from '../../src/sim/rakes.js';

const BASE = '/metro/audio/';
const $ = (id) => document.getElementById(id);
const sound = new MetroSound(null, { base: BASE });
const voice = new Announcer(sound, { base: BASE });
const EVENTS = ['welcome', 'next', 'arriving', 'stop', 'terminus', 'turn', 'reversed', 'doors', 'platform', 'mind', 'delay', 'crowd'];
const now = { v: 0, notch: 0, open: 0, wantOpen: 0, other: null };

const RATE = 44100;
const STEP = 0.05;
/** what a train does in a trial run: seconds, notch */
const RUNS = {
  trip: [[3, 0], [22, 1], [14, 0.12], [27, -0.85], [4, 0]],
  coast: [[45, 0]],
}; // prettier-ignore

/** the state at every step of a run */
function* drive(rake, { run = 'trip', from = 0, inside = 'saloon', kind = 'via', ...more }) {
  let v = from;
  for (const [seconds, notch] of RUNS[run]) {
    for (let t = 0; t < seconds; t += STEP) {
      const pull = notch > 0 ? Math.min(1, 10 / Math.max(v, 1)) * rake.accel : rake.brake;
      const a = notch === 0.12 ? 0 : notch * pull;
      v = Math.max(0, Math.min(rake.maxV / 3.6, v + a * STEP));
      yield {
        dt: STEP,
        v,
        a,
        notch: v ? notch : Math.min(0, notch),
        kind,
        inside,
        load: 0.5,
        gap: 5,
        curve: 0,
        grade: 0,
        others: [],
        street: inside === 'out' ? 1 : 0.15,
        ...more,
      };
    }
  }
}
/** @returns {Promise<string>} a run as 16-bit mono samples in base64 */
window.render = async (id, options = {}) => {
  const rake = RAKES[id];
  const steps = [...drive(rake, options)];
  const ctx = new OfflineAudioContext(2, Math.ceil(steps.length * STEP * RATE), RATE);
  const s = new MetroSound(ctx, { base: BASE });
  s.setRake(rake);
  await s.start();
  for (const name of options.without || []) name === 'knocks' ? (s.knockOut.gain.value = 0) : name === 'drive' ? (s.drive.update = () => {}) : delete s.beds[name];
  steps.forEach((state, i) => {
    const act = () => {
      s.update(state);
      if (options.doors && i === 20) s.doors(true);
      if (options.doors && i === 120) s.chime();
      if (options.doors && i === 150) s.doors(false);
      if (options.horn && (i === 200 || i === 220)) s.horn(i === 200);
    };
    if (i) ctx.suspend(i * STEP).then(() => (act(), ctx.resume()));
    else act();
  });
  const out = await ctx.startRendering();
  const [l, r] = [out.getChannelData(0), out.getChannelData(1)];
  const pcm = new Int16Array(l.length);
  for (let i = 0; i < l.length; i++) pcm[i] = Math.max(-1, Math.min(1, (l[i] + r[i]) / 2)) * 32767;
  const blob = new Blob([pcm]);
  const url = await new Promise((done) => Object.assign(new FileReader(), { onload: (e) => done(e.target.result) }).readAsDataURL(blob));
  return url.slice(url.indexOf(',') + 1);
};
/** @returns {Promise<{said: boolean, lines: object[], missing: string[], samples: string}>} an announcement, rendered to memory in the same way */
window.announce = async (event, data, seconds = 25) => {
  const ctx = new OfflineAudioContext(1, seconds * RATE, RATE);
  const s = new Announcer(ctx, { base: BASE });
  const lines = [];
  s.onLine((line) => lines.push({ at: +ctx.currentTime.toFixed(2), ...line }));
  const index = await s.ready();
  await Promise.all(['mr', 'hi', 'en'].flatMap((lang) => ['n', 'a', 'd', 't'].map((k) => index.names[data.stop] && s.clip(lang, `${k}-${data.stop}`))));
  let said = null;
  s.say(event, data).then((v) => (said = v));
  for (let t = 0.1; t < seconds; t += 0.1) ctx.suspend(t).then(() => setTimeout(() => ctx.resume(), 4));
  await new Promise((r) => setTimeout(r, 300));
  await ctx.startRendering();
  return { said, lines, missing: [...s.missing] };
};

function frame(last) {
  requestAnimationFrame((t) => {
    const dt = Math.min(0.1, (t - last) / 1000);
    const rake = RAKES[$('rake').value];
    const a = now.notch > 0 ? now.notch * rake.accel * Math.min(1, 10 / Math.max(now.v, 1)) : now.notch * rake.brake;
    now.v = Math.max(0, Math.min(rake.maxV / 3.6, now.v + a * dt));
    now.open += (now.wantOpen - now.open) * Math.min(1, dt * 2);
    if (now.other !== null && (now.other -= dt * 38) < -160) now.other = null;
    $('speed').textContent = `${Math.round(now.v * 3.6)} km/h`;
    const on = (id) => $(id).checked;
    if (now.live)
      sound.update({
        dt,
        v: now.v,
        a,
        notch: now.v ? now.notch : Math.max(0, now.notch),
        kind: $('kind').value,
        curve: on('curve') ? 1 / 130 : 0,
        inside: $('inside').value,
        load: 0.5,
        gap: 6,
        doors: { left: now.open, right: 0 },
        station: on('station'),
        street: 1,
        rain: +on('rain'),
        points: on('points'),
        others: now.other === null ? [] : [{ d: Math.abs(now.other) + 4, v: 20 }],
      });
    frame(t);
  });
}
async function listen() {
  now.live = true;
  await sound.start();
  sound.setRake(RAKES[$('rake').value]);
}
async function page() {
  const net = await (await fetch('/metro/net.json')).json();
  for (const r of Object.values(RAKES)) $('rake').add(new Option(`${r.line}: ${r.name}`, r.id));
  for (const [id, l] of Object.entries(net.lines)) $('line').add(new Option(`${id} ${l.name}`, id));
  const stops = () => $('stop').replaceChildren(...net.lines[$('line').value].stops.map((s) => new Option(s.en, s.c)));
  stops();
  $('line').onchange = () => {
    stops();
    const rake = rakeOf(net.lines[$('line').value].stops[0].l);
    if (rake) $('rake').value = rake.id;
    sound.setRake(rake);
  };
  $('rake').onchange = listen;
  for (const b of document.querySelectorAll('[data-notch]')) b.onclick = () => ((now.notch = +b.dataset.notch), listen());
  $('open').onclick = () => listen().then(() => (sound.doors(true), (now.wantOpen = 1)));
  $('close').onclick = () => listen().then(() => (sound.chime(), setTimeout(() => (sound.doors(false), (now.wantOpen = 0)), 1500)));
  $('horn').onpointerdown = () => listen().then(() => sound.horn(true));
  $('horn').onpointerup = () => sound.horn(false);
  $('pass').onclick = () => (now.other = 120);
  $('pause').onclick = () => sound.pause(!sound.paused);
  $('stop').onclick = () => ((now.live = false), sound.stop(), voice.stop());
  voice.onLine((line) => Object.assign($('said'), line ? { lang: line.lang, textContent: line.text } : { textContent: '' }));
  for (const event of EVENTS) {
    const b = Object.assign(document.createElement('button'), { textContent: event });
    b.onclick = async () => {
      await listen();
      const { stops: all } = net.lines[$('line').value];
      const stop = all.find((s) => s.c === $('stop').value);
      await voice.say(event, { line: $('line').value, stop, dest: all.at(-1), side: 'left', change: ['3', 'Red Line'], mins: 2 });
      $('missing').textContent = [...voice.missing].join(' ');
    };
    $('events').append(b);
  }
  frame(performance.now());
  window.__ready = true;
}
page();
