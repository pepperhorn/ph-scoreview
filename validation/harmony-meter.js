class Meter extends AudioWorkletProcessor {
  process([input]) {
    if (input.length) this.port.postMessage({ frame: currentFrame, block: input[0] });
    return true;
  }
}
registerProcessor('meter', Meter);
