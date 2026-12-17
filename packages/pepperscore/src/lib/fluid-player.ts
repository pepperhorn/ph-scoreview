type SamplePack = { name: string; samples: Record<string, string> };
type StartOptions = { note: number; time: number; duration: number; velocity: number; destination?: AudioNode };

/** Keep the attack once. Blend the end of a whole number of cycles into the lead-in to the loop start. */
function sustainLoop(context: AudioContext, sample: AudioBuffer, key: number) {
  const rate = sample.sampleRate;
  const period = rate / (440 * 2 ** ((key - 69) / 12));
  const start = Math.round(.44 * rate);
  const end = start + Math.round(Math.round(.28 * rate / period) * period);
  const fade = Math.round(.12 * rate);
  const buffer = context.createBuffer(sample.numberOfChannels, end, rate);
  for (let channel = 0; channel < sample.numberOfChannels; channel++) {
    const data = buffer.getChannelData(channel);
    sample.copyFromChannel(data, channel);
    for (let i = 0; i < fade; i++) {
      const mix = .5 - .5 * Math.cos(Math.PI * i / (fade - 1));
      data[end - fade + i] = data[end - fade + i] * (1 - mix) + data[start - fade + i] * mix;
    }
  }
  return { buffer, loopStart: start / rate, loopEnd: end / rate };
}

export class FluidPlayer {
  private decoded = new Map<number, AudioBuffer>();
  private loops = new Map<number, ReturnType<typeof sustainLoop>>();
  private active = new Set<AudioBufferSourceNode>();
  private keys: number[];

  constructor(private context: AudioContext, private pack: SamplePack, private backing = false) {
    this.keys = Object.keys(pack.samples).map(Number).sort((a, b) => a - b);
  }

  private nearest(note: number) {
    return this.keys.reduce((best, key) => Math.abs(key - note) < Math.abs(best - note) ? key : best);
  }

  async loadNotes(notes: number[]) {
    const needed = [...new Set(notes.map(note => this.nearest(note)))].filter(key => !this.decoded.has(key));
    await Promise.all(needed.map(async key => {
      const binary = atob(this.pack.samples[key]);
      const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
      const buffer = await this.context.decodeAudioData(bytes.buffer);
      this.decoded.set(key, buffer);
    }));
  }

  start({ note, time, duration, velocity, destination }: StartOptions) {
    const key = this.nearest(note);
    const buffer = this.decoded.get(key);
    if (!buffer) throw new Error(`${this.pack.name} has not loaded note ${note}.`);
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    let playbackBuffer = buffer;
    source.playbackRate.value = 2 ** ((note - key) / 12);
    gain.gain.value = Math.max(0, Math.min(1, velocity / 127)) * .7;
    if (this.backing) {
      if (duration * source.playbackRate.value > buffer.duration && buffer.duration >= 1) {
        let loop = this.loops.get(key);
        if (!loop) { loop = sustainLoop(this.context, buffer, key); this.loops.set(key, loop); }
        playbackBuffer = loop.buffer;
        source.loopStart = loop.loopStart;
        source.loopEnd = loop.loopEnd;
        source.loop = true;
      }
      gain.gain.setValueAtTime(gain.gain.value, time + Math.max(0, duration - .04));
      gain.gain.linearRampToValueAtTime(0, time + duration);
    }
    source.buffer = playbackBuffer;
    source.connect(gain).connect(destination || this.context.destination);
    source.onended = () => { this.active.delete(source); source.disconnect(); gain.disconnect(); };
    this.active.add(source);
    source.start(time);
    source.stop(time + (this.backing ? duration : Math.max(.06, duration)));
    return () => { if (this.active.has(source)) { try { source.stop(); } catch { /* already ended */ } } };
  }

  stop() { for (const source of this.active) { try { source.stop(); } catch { /* already ended */ } } }
  dispose() { this.stop(); this.decoded.clear(); this.loops.clear(); }
}

const packs = new Map<string, Promise<SamplePack>>();

/** A FluidR3-format sample pack (`{ name, samples: { midi: base64 mp3 } }`), fetched once per URL and shared by instances. */
export async function loadFluidPlayer(context: AudioContext, url: string, name: string, backing = false) {
  let pack = packs.get(url);
  if (!pack) {
    pack = fetch(url).then(async response => {
      if (!response.ok) throw new Error(`Could not load ${name} sound samples.`);
      const json = await response.json() as SamplePack;
      if (!json.samples || !Object.keys(json.samples).length) throw new Error(`Invalid ${name} sound samples.`);
      return json;
    });
    pack.catch(() => packs.delete(url));
    packs.set(url, pack);
  }
  return new FluidPlayer(context, await pack, backing);
}
