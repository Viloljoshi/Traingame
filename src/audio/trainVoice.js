// The game's side of the train sound: hands the audio thread the route once and the driving every frame.
import { mapOf } from './railMap.js';
import { CLATTERS, KNOCKS, cutSheet } from './dsp/hits.js';
import workletUrl from './dsp/worklet.js?worker&url';

/** must finish before any TrainVoice is made */
export const loadTrainSound = (ctx) => ctx.audioWorklet.addModule(workletUrl);

const HUSH = { level: 0 };

export class TrainVoice {
  /** @param {AudioContext} ctx @param {AudioNode[]} outs where it is heard @param {{seed?: number, drives?: boolean}} [options] */
  constructor(ctx, outs, options = {}) {
    this.node = new AudioWorkletNode(ctx, 'train-sound', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: options });
    for (const o of outs) this.node.connect(o);
    this.note = { state: null }; // used again for every message
  }
  /** @param {import('../sim/network.js').Path} path @param {object} state from drive() or meet() */
  update(path, state) {
    this.note.state = state;
    if (path !== this.path) {
      this.path = path;
      this.node.port.postMessage({ route: mapOf(path), state });
      return;
    }
    this.node.port.postMessage(this.note);
  }
  /** hands over the recorded knocks. @param {{knocks: AudioBuffer, clatter: AudioBuffer}} buf sheets of them, laid end to end */
  give({ knocks, clatter }) {
    const sheet = (b, n) => cutSheet(b.getChannelData(0), n, b.sampleRate);
    this.node.port.postMessage({ bank: { knocks: sheet(knocks, KNOCKS), clatter: sheet(clatter, CLATTERS) } });
  }
  /** the brake pipe thrown open */
  dump() {
    this.node.port.postMessage({ dump: true });
  }
  silence() {
    if (this.note.state === HUSH) return;
    this.note.state = HUSH;
    this.node.port.postMessage(this.note);
  }
}
