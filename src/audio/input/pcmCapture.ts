import { rmsToDb } from './levelMeter';
import { hasPendingMicTeardown, trackMicTeardown, waitForMicTeardown } from './micStream';

export const PCM_RATE = 16_000;
export const RING_SAMPLES = PCM_RATE * 3;
export const SLICE_SAMPLES = 15_600;

const WORKLET_NAME = 'nivad-pcm';

const WORKLET_SOURCE = `
class NivadPcmProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const channels = inputs[0];
    const first = channels && channels[0];
    if (!first || first.length === 0) return true;
    const mono = new Float32Array(first.length);
    const count = channels.length || 1;
    for (let i = 0; i < first.length; i++) {
      let sum = 0;
      for (let c = 0; c < count; c++) sum += (channels[c] && channels[c][i]) || 0;
      mono[i] = sum / count;
    }
    this.port.postMessage(mono);
    return true;
  }
}
registerProcessor('${WORKLET_NAME}', NivadPcmProcessor);
`;

/**
 * Places the loudest sample at the centre of a fixed window.
 * Samples that fall outside the source are zero, so a short buffer is padded on both sides.
 */
export function extractPeakCenteredSlice(samples: Float32Array, windowSamples = SLICE_SAMPLES): Float32Array {
  const width = Math.max(0, windowSamples);
  const out = new Float32Array(width);
  if (width === 0 || samples.length === 0) return out;
  let peak = 0;
  let best = -1;
  for (let i = 0; i < samples.length; i += 1) {
    const energy = (samples[i] ?? 0) ** 2;
    if (energy > best) {
      best = energy;
      peak = i;
    }
  }
  const center = Math.floor(width / 2);
  const start = peak - center;
  for (let i = 0; i < width; i += 1) {
    const src = start + i;
    if (src >= 0 && src < samples.length) out[i] = samples[src] ?? 0;
  }
  return out;
}

export type LocalSlice = {
  samples: Float32Array;
  /** Absolute sample index of the slice start. It may lie before the captured buffer. */
  start: number;
  /** Absolute sample index of the slice end, exclusive. */
  end: number;
  peak: number;
  rangeStart: number;
  rangeEnd: number;
};

/**
 * Centres a fixed window on the loudest sample inside one burst.
 * The search stays inside the overlap of that burst and the captured buffer.
 * Samples outside the buffer are zero. A louder moment elsewhere in the ring is not the centre.
 */
export function extractLocalPeakSlice(
  buffer: Float32Array,
  bufferStart: number,
  rangeStart: number,
  rangeEnd: number,
  windowSamples = SLICE_SAMPLES,
): LocalSlice {
  const width = Math.max(0, Math.floor(windowSamples));
  const out = new Float32Array(width);
  const bufferEnd = bufferStart + buffer.length;
  const from = Math.max(bufferStart, Math.min(rangeStart, bufferEnd));
  const to = Math.max(from, Math.min(Math.max(rangeEnd, rangeStart), bufferEnd));
  let peak = from;
  let best = -1;
  for (let abs = from; abs < to; abs += 1) {
    const energy = (buffer[abs - bufferStart] ?? 0) ** 2;
    if (energy > best) {
      best = energy;
      peak = abs;
    }
  }
  if (to <= from) peak = Math.min(Math.max(rangeStart, bufferStart), Math.max(bufferEnd - 1, bufferStart));
  const center = Math.floor(width / 2);
  const start = peak - center;
  const end = start + width;
  for (let i = 0; i < width; i += 1) {
    const abs = start + i;
    if (abs >= bufferStart && abs < bufferEnd) out[i] = buffer[abs - bufferStart] ?? 0;
  }
  return { samples: out, start, end, peak, rangeStart: from, rangeEnd: to };
}

export function peakDbFs(samples: Float32Array): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const mag = Math.abs(samples[i] ?? 0);
    if (mag > peak) peak = mag;
  }
  return 20 * Math.log10(peak + 1e-9);
}

/** Last `capacity` samples, readable as one oldest-first array. */
export class ContiguousRing {
  private readonly buffer: Float32Array;
  private write = 0;
  private filled = 0;

  constructor(capacity: number) {
    this.buffer = new Float32Array(Math.max(0, capacity));
  }

  push(samples: Float32Array): void {
    for (let i = 0; i < samples.length; i += 1) {
      if (this.buffer.length === 0) return;
      this.buffer[this.write] = samples[i] ?? 0;
      this.write += 1;
      if (this.write === this.buffer.length) this.write = 0;
      if (this.filled < this.buffer.length) this.filled += 1;
    }
  }

  contiguous(): Float32Array {
    const out = new Float32Array(this.filled);
    if (this.filled === 0 || this.buffer.length === 0) return out;
    const start = (this.write - this.filled + this.buffer.length) % this.buffer.length;
    const head = Math.min(this.filled, this.buffer.length - start);
    out.set(this.buffer.subarray(start, start + head), 0);
    if (head < this.filled) out.set(this.buffer.subarray(0, this.filled - head), head);
    return out;
  }
}

/**
 * Streams mono audio to 16 kHz.
 * Integer ratios (48 kHz → 16 kHz) average each group so the new rate is not an aliased pick.
 * Other ratios use one linear interpolator. `outIndex` counts emitted samples for the whole
 * stream, so a chunk boundary cannot skip or repeat a position.
 */
export class RateConverter {
  private held: number[] = [];
  private totalIn = 0;
  private outIndex = 0;
  private prevSample = 0;
  private readonly inputRate: number;
  private readonly targetRate: number;
  private readonly passthrough: boolean;
  private readonly box: number;

  constructor(fromRate: number, toRate: number) {
    const from = fromRate > 0 ? fromRate : toRate;
    const to = toRate > 0 ? toRate : PCM_RATE;
    this.inputRate = from;
    this.targetRate = to;
    this.passthrough = Math.abs(from - to) < 1;
    this.box = !this.passthrough && from % to === 0 ? from / to : 0;
  }

  push(chunk: Float32Array): Float32Array {
    if (chunk.length === 0 || this.passthrough) return chunk;
    if (this.box >= 2) return this.decimate(chunk);
    return this.interpolate(chunk);
  }

  private decimate(chunk: Float32Array): Float32Array {
    const out: number[] = [];
    for (let i = 0; i < chunk.length; i += 1) {
      this.held.push(chunk[i] ?? 0);
      if (this.held.length === this.box) {
        let sum = 0;
        for (const sample of this.held) sum += sample;
        out.push(sum / this.box);
        this.held = [];
      }
    }
    return Float32Array.from(out);
  }

  private interpolate(chunk: Float32Array): Float32Array {
    const length = chunk.length;
    const out: number[] = [];
    let localPos = (this.outIndex * this.inputRate) / this.targetRate - this.totalIn;
    while (localPos <= length - 1) {
      const i0 = Math.floor(localPos);
      const frac = localPos - i0;
      const s0 = i0 < 0 ? this.prevSample : (chunk[i0] ?? 0);
      const s1 = frac === 0 ? s0 : (chunk[i0 + 1] ?? 0);
      out.push(s0 + (s1 - s0) * frac);
      this.outIndex += 1;
      localPos = (this.outIndex * this.inputRate) / this.targetRate - this.totalIn;
    }
    this.prevSample = chunk[length - 1] ?? 0;
    this.totalIn += length;
    return Float32Array.from(out);
  }
}

function openContext(): AudioContext {
  const Ctx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) throw new Error('AudioContext is unavailable');
  try {
    return new Ctx({ sampleRate: PCM_RATE });
  } catch {
    return new Ctx();
  }
}

async function connectWorklet(
  context: AudioContext,
  source: MediaStreamAudioSourceNode,
  mute: GainNode,
  onChunk: (frame: Float32Array) => void,
  urls: { workletUrl: string | null },
): Promise<AudioWorkletNode> {
  const blob = new Blob([WORKLET_SOURCE], { type: 'text/javascript' });
  const url = URL.createObjectURL(blob);
  urls.workletUrl = url;
  try {
    await context.audioWorklet.addModule(url);
    const node = new AudioWorkletNode(context, WORKLET_NAME, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
    });
    node.port.onmessage = (event: MessageEvent<Float32Array>) => {
      const data = event.data;
      if (data instanceof Float32Array && data.length > 0) onChunk(data);
    };
    source.connect(node);
    node.connect(mute);
    mute.connect(context.destination);
    return node;
  } finally {
    URL.revokeObjectURL(url);
    urls.workletUrl = null;
  }
}

function connectScript(
  context: AudioContext,
  source: MediaStreamAudioSourceNode,
  mute: GainNode,
  onChunk: (frame: Float32Array) => void,
): ScriptProcessorNode {
  const processor = context.createScriptProcessor(4096, 1, 1);
  processor.onaudioprocess = (event) => {
    const input = event.inputBuffer.getChannelData(0);
    if (input.length === 0) return;
    onChunk(new Float32Array(input));
  };
  source.connect(processor);
  processor.connect(mute);
  mute.connect(context.destination);
  return processor;
}

/**
 * Mono 16 kHz capture from a live stream.
 * The worklet is an inline blob so a `/nivad/` site never has to fetch a separate file.
 * `ScriptProcessorNode` is only used when `audioWorklet` cannot load.
 * The caller still owns the `MediaStream` and stops its tracks.
 */
export class PcmCapture {
  private readonly chunks: Float32Array[] = [];
  private total = 0;
  private stopped = false;
  private closePromise: Promise<void> | null = null;
  private node: AudioNode | null = null;
  backend: 'worklet' | 'script' = 'script';

  private constructor(
    private readonly context: AudioContext,
    private readonly source: MediaStreamAudioSourceNode,
    private readonly mute: GainNode,
    private readonly converter: RateConverter,
    private readonly ringBuffer: ContiguousRing,
    private readonly onLevel?: (db: number, samples: Float32Array) => void,
  ) {}

  static async start(stream: MediaStream, onLevel?: (db: number, samples: Float32Array) => void): Promise<PcmCapture> {
    if (hasPendingMicTeardown()) await waitForMicTeardown();
    const context = openContext();
    const graph: {
      source: MediaStreamAudioSourceNode | null;
      mute: GainNode | null;
      node: AudioNode | null;
      workletUrl: string | null;
    } = { source: null, mute: null, node: null, workletUrl: null };
    try {
      await context.resume().catch(() => undefined);
      graph.source = context.createMediaStreamSource(stream);
      graph.mute = context.createGain();
      graph.mute.gain.value = 0;
      const capture = new PcmCapture(
        context,
        graph.source,
        graph.mute,
        new RateConverter(context.sampleRate || PCM_RATE, PCM_RATE),
        new ContiguousRing(RING_SAMPLES),
        onLevel,
      );
      const onChunk = (frame: Float32Array) => capture.ingest(frame);
      if (typeof context.audioWorklet?.addModule === 'function') {
        try {
          graph.node = await connectWorklet(context, graph.source, graph.mute, onChunk, graph);
        } catch {
          // The inline worklet can still be blocked. The script processor keeps the take.
          try {
            graph.node?.disconnect();
          } catch {
            // The worklet node was never connected.
          }
          graph.node = connectScript(context, graph.source, graph.mute, onChunk);
        }
      } else {
        graph.node = connectScript(context, graph.source, graph.mute, onChunk);
      }
      capture.node = graph.node;
      capture.backend = typeof AudioWorkletNode !== 'undefined' && graph.node instanceof AudioWorkletNode ? 'worklet' : 'script';
      return capture;
    } catch (err) {
      try {
        graph.source?.disconnect();
      } catch {
        // The source was never connected.
      }
      try {
        graph.node?.disconnect();
      } catch {
        // The processor was never connected.
      }
      try {
        graph.mute?.disconnect();
      } catch {
        // The mute node was never connected.
      }
      if (graph.workletUrl) URL.revokeObjectURL(graph.workletUrl);
      await trackMicTeardown(context.close().catch(() => undefined));
      throw err;
    }
  }

  /** Oldest-first copy of the last 3 seconds at 16 kHz. */
  ring(): Float32Array {
    return this.ringBuffer.contiguous();
  }

  private ingest(frame: Float32Array): void {
    if (this.stopped || frame.length === 0) return;
    const samples = this.converter.push(frame);
    if (samples.length === 0) return;
    this.chunks.push(samples);
    this.total += samples.length;
    this.ringBuffer.push(samples);
    this.onLevel?.(rmsToDb(samples), samples);
  }

  async stop(): Promise<Float32Array> {
    this.stopped = true;
    try {
      this.source.disconnect();
      this.node?.disconnect();
      this.mute.disconnect();
    } catch {
      // The graph may already be closed.
    }
    const samples = new Float32Array(this.total);
    let offset = 0;
    for (const chunk of this.chunks) {
      samples.set(chunk, offset);
      offset += chunk.length;
    }
    this.chunks.length = 0;
    this.total = 0;
    if (!this.closePromise) {
      this.closePromise = trackMicTeardown(this.context.close().catch(() => undefined));
    }
    await this.closePromise;
    return samples;
  }
}
