// Runs the train sound on the browser's audio thread, so a slow picture can never make it stutter.
/* global AudioWorkletProcessor, registerProcessor, sampleRate */
import { TrainDsp } from './trainDsp.js';

registerProcessor(
  'train-sound',
  class extends AudioWorkletProcessor {
    constructor({ processorOptions }) {
      super();
      this.train = new TrainDsp(sampleRate, processorOptions);
      this.port.onmessage = ({ data }) => {
        if (data.route) this.train.setRoute(data.route);
        if (data.state) this.train.set(data.state);
        if (data.bank) this.train.hits.give(data.bank);
        if (data.dump) this.train.air.dump();
      };
    }
    process(_, [out]) {
      this.train.render(out[0], out[1]);
      return true;
    }
  },
);
