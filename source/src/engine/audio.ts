// Sound effects made in code. No files, and nothing plays until the player has pressed something.
export type Sound =
  | 'blip'
  | 'pick'
  | 'wire'
  | 'cut'
  | 'switch'
  | 'relay'
  | 'row'
  | 'fail'
  | 'buzz'
  | 'win'
  | 'fanfare'
  | 'page'
  | 'crank'
  | 'tick'
  | 'print';

interface Note {
  /** Hertz, or 0 for a burst of noise. */
  hz: number;
  /** Slides to this pitch. */
  to?: number;
  at: number;
  for: number;
  type?: OscillatorType;
  gain?: number;
}

export const tune = (notes: readonly number[], step: number, type: OscillatorType = 'triangle', gain = 0.16, ring = 2.2): Note[] =>
  notes.map((hz, i) => ({ hz, at: i * step, for: step * ring, type, gain }));
/** One soft note that rings on. */
export const bell = (hz: number): Note[] => [{ hz, at: 0, for: 1.4, type: 'triangle', gain: 0.14 }, { hz: hz / 2, at: 0, for: 1, type: 'triangle', gain: 0.06 }];

const SOUNDS: Record<Sound, Note[]> = {
  blip: [{ hz: 420, at: 0, for: 0.025, type: 'triangle', gain: 0.05 }],
  pick: [{ hz: 520, at: 0, for: 0.05, type: 'triangle', gain: 0.12 }],
  wire: [
    { hz: 390, at: 0, for: 0.06, type: 'triangle', gain: 0.14 },
    { hz: 587, at: 0.05, for: 0.1, type: 'triangle', gain: 0.14 },
  ],
  cut: [{ hz: 330, to: 140, at: 0, for: 0.09, type: 'triangle', gain: 0.14 }],
  switch: [
    { hz: 0, at: 0, for: 0.03, gain: 0.16 },
    { hz: 190, to: 120, at: 0, for: 0.05, type: 'square', gain: 0.06 },
  ],
  relay: [
    { hz: 0, at: 0.03, for: 0.02, gain: 0.2 },
    { hz: 900, to: 300, at: 0.03, for: 0.03, type: 'square', gain: 0.04 },
  ],
  row: [{ hz: 659, at: 0, for: 0.08, type: 'triangle', gain: 0.1 }],
  fail: [
    { hz: 196, at: 0, for: 0.14, type: 'triangle', gain: 0.16 },
    { hz: 165, at: 0.13, for: 0.24, type: 'triangle', gain: 0.16 },
  ],
  buzz: [{ hz: 95, at: 0, for: 0.35, type: 'sawtooth', gain: 0.06 }],
  win: tune([392, 494, 587, 784], 0.09),
  fanfare: tune([262, 330, 392, 523, 392, 523, 659, 784], 0.12),
  page: [{ hz: 0, at: 0, for: 0.09, gain: 0.05 }],
  crank: [
    { hz: 0, at: 0, for: 0.025, gain: 0.12 },
    { hz: 140, to: 210, at: 0, for: 0.1, type: 'triangle', gain: 0.14 },
  ],
  tick: [{ hz: 260, to: 180, at: 0, for: 0.03, type: 'triangle', gain: 0.09 }],
  print: [0, 0.06, 0.12].map((at) => ({ hz: 0, at, for: 0.03, gain: 0.12 })),
};

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

export const audio = {
  enabled: true,
  play(sound: Sound | readonly Note[]): void {
    if (!this.enabled) return;
    try {
      context ??= new AudioContext();
      void context.resume();
      const ctx = context;
      if (!noise) {
        noise = ctx.createBuffer(1, ctx.sampleRate / 4, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      for (const note of typeof sound === 'string' ? SOUNDS[sound] : sound) {
        const start = ctx.currentTime + 0.01 + note.at;
        const end = start + note.for;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(note.gain ?? 0.1, start);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        gain.connect(ctx.destination);
        let source: AudioScheduledSourceNode;
        if (note.hz === 0) {
          source = new AudioBufferSourceNode(ctx, { buffer: noise });
        } else {
          const osc = new OscillatorNode(ctx, { type: note.type, frequency: note.hz });
          if (note.to) osc.frequency.exponentialRampToValueAtTime(note.to, end);
          source = osc;
        }
        source.connect(gain);
        source.start(start);
        source.stop(end);
      }
    } catch {
      // No sound is fine.
    }
  },
};
