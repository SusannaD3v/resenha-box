const MUTE_KEY = "resenha-box:sfx-muted";
const STAGE_MUTE_KEY = "resenha-box:stage-sfx-muted";

let audioCtx: AudioContext | null = null;
let audioOutputEnabled = true;
let activeScope: "mobile" | "stage" = "mobile";
let awardBusGain: GainNode | null = null;
let currentOutputNode: AudioNode | null = null;
let awardPlaybackGen = 0;

function getOutputNode(ctx: AudioContext): AudioNode {
  return currentOutputNode ?? ctx.destination;
}

function getOrCreateAwardBus(ctx: AudioContext): GainNode {
  if (!awardBusGain) {
    awardBusGain = ctx.createGain();
    awardBusGain.gain.setValueAtTime(1, ctx.currentTime);
    awardBusGain.connect(ctx.destination);
  }
  return awardBusGain;
}

function withAwardBus(fn: () => void): void {
  const ctx = getCtx();
  if (!ctx) return;
  const prev = currentOutputNode;
  currentOutputNode = getOrCreateAwardBus(ctx);
  try {
    fn();
  } finally {
    currentOutputNode = prev;
  }
}

export function configureAudioChannel(opts: {
  enabled: boolean;
  scope: "mobile" | "stage";
}): void {
  audioOutputEnabled = opts.enabled;
  activeScope = opts.scope;
  bindUnlockListener();
}

function getMuteKey(scope: "mobile" | "stage" = activeScope): string {
  return scope === "stage" ? STAGE_MUTE_KEY : MUTE_KEY;
}

export function isAudioLocked(): boolean {
  if (typeof window === "undefined") return false;
  if (!audioOutputEnabled || isSoundMuted(activeScope)) return false;
  return !audioCtx || audioCtx.state !== "running";
}

export async function unlockAudio(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return false;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    try {
      await audioCtx.resume();
    } catch {
      return false;
    }
  }
  preloadAwardSfx();
  return audioCtx.state === "running";
}

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audioOutputEnabled || isSoundMuted(activeScope)) return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(scope: "mobile" | "stage" = activeScope): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(getMuteKey(scope)) === "1";
}

export function setSoundMuted(
  muted: boolean,
  scope: "mobile" | "stage" = activeScope
): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(getMuteKey(scope), muted ? "1" : "0");
  if (muted) {
    stopAwardSfx();
  }
}

function synthVoice(opts: {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  filterFreq?: number;
  detune?: number;
}) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = opts.type ?? "triangle";
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, opts.endFreq),
      now + opts.duration
    );
  }
  if (opts.detune) {
    osc.detune.setValueAtTime(opts.detune, now);
  }

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(opts.filterFreq ?? 3200, now);

  const peak = opts.gain ?? 0.14;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peak, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(getOutputNode(ctx));

  osc.start(now);
  osc.stop(now + opts.duration + 0.03);
}

function noiseBurst(duration: number, gainPeak = 0.08, delay = 0, bandFreq = 1800) {
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(bandFreq, now);
  filter.Q.setValueAtTime(1.5, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(getOutputNode(ctx));

  src.start(now);
  src.stop(now + duration + 0.02);
}

export function playTick(urgent = false, isTock = false) {
  // Mechanical clock tick-tock: alternating pitch, subtle normally, intense in last 5s
  const baseFreq = urgent
    ? isTock
      ? 960
      : 1220
    : isTock
      ? 620
      : 780;

  noiseBurst(
    0.018,
    urgent ? 0.085 : 0.032,
    0,
    urgent ? 2800 : isTock ? 1600 : 2100
  );
  synthVoice({
    freq: baseFreq,
    endFreq: baseFreq * 0.72,
    duration: 0.035,
    type: "triangle",
    gain: urgent ? 0.11 : 0.045,
    filterFreq: urgent ? 3800 : 2200,
  });

  if (urgent) {
    synthVoice({
      freq: 112,
      endFreq: 52,
      duration: 0.11,
      type: "sine",
      gain: 0.16,
      filterFreq: 400,
    });
  }
}

export function playPop() {
  // Bubbly arcade pluck
  synthVoice({
    freq: 360,
    endFreq: 720,
    duration: 0.085,
    type: "sine",
    gain: 0.14,
  });
  synthVoice({
    freq: 720,
    endFreq: 1080,
    duration: 0.07,
    type: "triangle",
    gain: 0.08,
    delay: 0.03,
  });
}

export function playWhoosh() {
  // Smooth cinematic TV card whoosh (bandpass noise sweep + soft sub air)
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const duration = 0.34;
  const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.setValueAtTime(1.8, now);
  filter.frequency.setValueAtTime(280, now);
  filter.frequency.exponentialRampToValueAtTime(2400, now + duration * 0.55);
  filter.frequency.exponentialRampToValueAtTime(520, now + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.16, now + duration * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(getOutputNode(ctx));

  src.start(now);
  src.stop(now + duration + 0.02);

  // Subtle tonal lift underneath
  synthVoice({
    freq: 190,
    endFreq: 520,
    duration: 0.22,
    type: "sine",
    gain: 0.07,
    filterFreq: 900,
  });
}

export function playError() {
  // Warm game-show buzzer (detuned dual sawtooth)
  synthVoice({
    freq: 155,
    endFreq: 120,
    duration: 0.28,
    type: "sawtooth",
    gain: 0.11,
    filterFreq: 750,
    detune: -12,
  });
  synthVoice({
    freq: 155,
    endFreq: 120,
    duration: 0.28,
    type: "sawtooth",
    gain: 0.11,
    filterFreq: 750,
    detune: 12,
  });
}

export function playVictimSlam(victimIndex = 0) {
  // Comedic tension-breaking "WHIP-SLAP + BOING" that escalates per victim!
  const pitchBoost = 1 + Math.min(victimIndex, 4) * 0.12;

  // 1. Snappy whip/rimshot crack
  noiseBurst(0.055, 0.14, 0, 2200 * pitchBoost);
  // 2. Heavy punchy kick thud
  synthVoice({
    freq: 175 * pitchBoost,
    endFreq: 48,
    duration: 0.16,
    type: "sine",
    gain: 0.24,
    filterFreq: 600,
  });
  // 3. Cheeky cartoon "bwip/boing" bend right after impact
  synthVoice({
    freq: 290 * pitchBoost,
    endFreq: 560 * pitchBoost,
    duration: 0.08,
    type: "triangle",
    gain: 0.13,
    delay: 0.03,
    filterFreq: 2400,
  });
  synthVoice({
    freq: 560 * pitchBoost,
    endFreq: 240 * pitchBoost,
    duration: 0.17,
    type: "sawtooth",
    gain: 0.09,
    delay: 0.09,
    filterFreq: 1400,
  });
}

export function playBluffCaught() {
  // Iconic late-night comedic "WAH-WAH-WAAAAH" muted brass trombone + rimshot!
  const ctx = getCtx();
  if (!ctx) return;

  const brassNote = (
    freq: number,
    endFreq: number,
    startDelay: number,
    duration: number,
    wobble = false
  ) => {
    const now = ctx.currentTime + startDelay;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = "sawtooth";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq, now);
    osc2.detune.setValueAtTime(9, now);

    if (endFreq !== freq) {
      osc1.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
      osc2.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    // Subtle comedic vibrato on the final long "waaaah"
    if (wobble) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(6.5, now);
      lfoGain.gain.setValueAtTime(7, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);
      lfoGain.connect(osc2.frequency);
      lfo.start(now);
      lfo.stop(now + duration + 0.05);
    }

    // Muted trombone "wah" filter envelope
    filter.type = "lowpass";
    filter.Q.setValueAtTime(3.2, now);
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(1650, now + 0.07);
    filter.frequency.exponentialRampToValueAtTime(620, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
    gain.gain.setValueAtTime(0.11, now + Math.max(0.04, duration - 0.08));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.04);
    osc2.stop(now + duration + 0.04);
  };

  // Bb3 -> A3 -> Ab3 -> G3 (classic comedic slide!)
  brassNote(233.08, 228.0, 0.0, 0.18);
  brassNote(220.0, 215.0, 0.2, 0.18);
  brassNote(207.65, 202.0, 0.4, 0.18);
  brassNote(196.0, 174.61, 0.6, 0.55, true);

  // Cheeky snare/hi-hat "tss!" punctuation at the end
  noiseBurst(0.16, 0.075, 0.98, 5200);
}

export function playTruthSuspense() {
  // Quick dramatic upward synth swell
  synthVoice({
    freq: 220,
    endFreq: 440,
    duration: 0.65,
    type: "triangle",
    gain: 0.1,
    filterFreq: 1400,
  });
  noiseBurst(0.55, 0.035, 0.05, 2400);
}

export function playTruthFanfare() {
  // Full celebratory major-9th game-show fanfare + sparkle
  const chord = [523.25, 659.25, 783.99, 987.77, 1174.66]; // C5 E5 G5 B5 D6
  chord.forEach((freq, idx) => {
    const delay = idx * 0.055;
    synthVoice({
      freq,
      duration: 0.42,
      type: "triangle",
      gain: 0.12,
      delay,
      filterFreq: 3600,
    });
    synthVoice({
      freq: freq * 2,
      duration: 0.22,
      type: "sine",
      gain: 0.045,
      delay: delay + 0.02,
      filterFreq: 5000,
    });
  });
  noiseBurst(0.14, 0.05, 0.12, 4200);
}

export function playQuiplashStrike() {
  withAwardBus(() => {
    // 1. Balanced thunderous explosion boom (CC0)
    playSample("/sfx/quiplash-boom.mp3", {
      delay: 0.0,
      gain: 0.36,
      onFallback: () => {
        synthVoice({
          freq: 120,
          endFreq: 32,
          duration: 0.55,
          type: "sine",
          gain: 0.16,
          filterFreq: 300,
        });
        noiseBurst(0.65, 0.09, 0.0, 600);
      },
    });

    // 2. Crisp glass/card shatter right on lightning impact (CC0)
    playSample("/sfx/quiplash-shatter.mp3", {
      delay: 0.05,
      gain: 0.4,
      playbackRate: 0.92,
      onFallback: () => {
        noiseBurst(0.18, 0.08, 0.06, 4800);
      },
    });

    // 3. Triumphant brass fanfare right as the QUIPLASH! card centers (CC0)
    playSample("/sfx/award-fanfare.mp3", {
      delay: 0.58,
      gain: 0.55,
      playbackRate: 1.08,
      onFallback: () => withAwardBus(playTruthFanfare),
    });
  });
}

export function playScoreDing() {
  synthVoice({
    freq: 880,
    duration: 0.11,
    type: "sine",
    gain: 0.13,
    delay: 0,
  });
  synthVoice({
    freq: 1318.5,
    duration: 0.24,
    type: "triangle",
    gain: 0.13,
    delay: 0.06,
  });
}

export function playPhaseStart() {
  // Punchy TV show transition sting (D4 -> A4 -> D5)
  synthVoice({ freq: 293.66, duration: 0.1, type: "triangle", gain: 0.11, delay: 0 });
  synthVoice({ freq: 440, duration: 0.12, type: "triangle", gain: 0.12, delay: 0.07 });
  synthVoice({ freq: 587.33, duration: 0.22, type: "triangle", gain: 0.13, delay: 0.14 });
  noiseBurst(0.06, 0.04, 0.14, 3200);
}

export function playScoreRollTick(step = 0) {
  // Rapid rising arcade counter blip during horse-race score count-up
  const freq = Math.min(1400, 520 + step * 42);
  synthVoice({
    freq,
    duration: 0.045,
    type: "triangle",
    gain: 0.07,
    filterFreq: 3400,
  });
}

export function playRankUp() {
  // Ascending slide + sparkle when a player overtakes another in the scoreboard
  synthVoice({
    freq: 330,
    endFreq: 990,
    duration: 0.24,
    type: "sine",
    gain: 0.13,
  });
  synthVoice({
    freq: 659.25,
    endFreq: 1318.5,
    duration: 0.22,
    type: "triangle",
    gain: 0.09,
    delay: 0.05,
  });
}

export function playVictoryFanfare() {
  // Big celebratory game-over fanfare
  const seq = [
    { f: 523.25, t: 0, d: 0.14 },
    { f: 659.25, t: 0.12, d: 0.14 },
    { f: 783.99, t: 0.24, d: 0.14 },
    { f: 1046.5, t: 0.38, d: 0.55 },
  ];
  for (const n of seq) {
    synthVoice({ freq: n.f, duration: n.d, type: "sawtooth", gain: 0.08, delay: n.t, filterFreq: 2400, detune: -5 });
    synthVoice({ freq: n.f, duration: n.d, type: "triangle", gain: 0.13, delay: n.t, filterFreq: 3400, detune: 5 });
  }
  synthVoice({ freq: 783.99, duration: 0.55, type: "triangle", gain: 0.09, delay: 0.38 });
  synthVoice({ freq: 1318.5, duration: 0.55, type: "sine", gain: 0.08, delay: 0.42 });
  noiseBurst(0.22, 0.06, 0.38, 4500);
}

export function playDrinkCallout() {
  withAwardBus(() => {
    // Upbeat party shot jingle: glass clink + bouncy synth bass + festive brass melody (~3.2s)
    // 1. Crisp glass clink intro
    synthVoice({ freq: 2150, endFreq: 2080, duration: 0.22, type: "sine", gain: 0.1, delay: 0 });
    synthVoice({ freq: 3220, endFreq: 3140, duration: 0.18, type: "sine", gain: 0.075, delay: 0.025 });

    // 2. Bouncy party melody (festive brassy lead)
    const melody = [
      { f: 392.0, t: 0.18, d: 0.14 }, // G4
      { f: 493.88, t: 0.34, d: 0.14 }, // B4
      { f: 587.33, t: 0.5, d: 0.14 }, // D5
      { f: 659.25, t: 0.66, d: 0.26 }, // E5
      { f: 587.33, t: 0.96, d: 0.14 }, // D5
      { f: 659.25, t: 1.12, d: 0.14 }, // E5
      { f: 783.99, t: 1.3, d: 0.32 }, // G5!
      // "SHOT! SHOT! SHOT!" staccato stabs
      { f: 783.99, t: 1.78, d: 0.12 },
      { f: 880.0, t: 2.02, d: 0.12 },
      { f: 1046.5, t: 2.26, d: 0.42 }, // C6!
    ];

    for (const n of melody) {
      synthVoice({
        freq: n.f,
        duration: n.d,
        type: "sawtooth",
        gain: 0.07,
        delay: n.t,
        filterFreq: 2200,
        detune: -5,
      });
      synthVoice({
        freq: n.f,
        duration: n.d,
        type: "triangle",
        gain: 0.11,
        delay: n.t,
        filterFreq: 3200,
        detune: 5,
      });
    }

    // 3. Bouncy bass pulse underneath
    const bass = [
      { f: 130.81, t: 0.18 }, // C3
      { f: 196.0, t: 0.5 }, // G3
      { f: 146.83, t: 0.96 }, // D3
      { f: 196.0, t: 1.3 }, // G3
      { f: 130.81, t: 1.78 }, // C3
      { f: 146.83, t: 2.02 }, // D3
      { f: 130.81, t: 2.26 }, // C3
    ];
    for (const b of bass) {
      synthVoice({
        freq: b.f,
        endFreq: b.f * 0.92,
        duration: 0.22,
        type: "sine",
        gain: 0.16,
        delay: b.t,
        filterFreq: 480,
      });
    }

    // 4. Hi-hat / shaker groove
    [0.34, 0.66, 0.96, 1.3, 1.78, 2.02, 2.26].forEach((t, idx) => {
      noiseBurst(idx === 6 ? 0.18 : 0.055, idx === 6 ? 0.075 : 0.04, t, 4600);
    });
  });
}

// --- Recorded CC0 Audio Sample Loader & Playback ---
const AWARD_SAMPLE_URLS = [
  "/sfx/evil-laugh.mp3",
  "/sfx/award-fanfare.mp3",
  "/sfx/quiplash-boom.mp3",
  "/sfx/quiplash-shatter.mp3",
] as const;

const rawSampleCache = new Map<string, ArrayBuffer>();
const rawSampleInFlight = new Map<string, Promise<ArrayBuffer | null>>();
const decodedSampleCache = new Map<string, AudioBuffer>();
const activeSampleNodes = new Set<AudioBufferSourceNode>();

function fetchSampleRaw(url: string): Promise<ArrayBuffer | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  const existing = rawSampleCache.get(url);
  if (existing) return Promise.resolve(existing);
  const inflight = rawSampleInFlight.get(url);
  if (inflight) return inflight;

  const p = fetch(url)
    .then((res) => (res.ok ? res.arrayBuffer() : null))
    .then((buf) => {
      if (buf) rawSampleCache.set(url, buf);
      rawSampleInFlight.delete(url);
      return buf;
    })
    .catch(() => {
      rawSampleInFlight.delete(url);
      return null;
    });

  rawSampleInFlight.set(url, p);
  return p;
}

async function getDecodedSample(
  ctx: AudioContext,
  url: string
): Promise<AudioBuffer | null> {
  const cached = decodedSampleCache.get(url);
  if (cached) return cached;
  const raw = await fetchSampleRaw(url);
  if (!raw) return null;
  try {
    // slice(0) avoids detaching the cached ArrayBuffer
    const decoded = await ctx.decodeAudioData(raw.slice(0));
    decodedSampleCache.set(url, decoded);
    return decoded;
  } catch {
    return null;
  }
}

export function preloadAwardSfx(): void {
  if (typeof window === "undefined") return;
  for (const url of AWARD_SAMPLE_URLS) {
    void fetchSampleRaw(url).then(() => {
      if (audioCtx && audioCtx.state === "running") {
        void getDecodedSample(audioCtx, url);
      }
    });
  }
}

export function stopAwardSfx(): void {
  awardPlaybackGen += 1;
  for (const node of activeSampleNodes) {
    try {
      node.stop();
      node.disconnect();
    } catch {
      // ignore already-stopped nodes
    }
  }
  activeSampleNodes.clear();

  if (awardBusGain) {
    try {
      awardBusGain.gain.cancelScheduledValues(0);
      awardBusGain.gain.setValueAtTime(0, audioCtx?.currentTime ?? 0);
      awardBusGain.disconnect();
    } catch {
      // ignore already-disconnected bus
    }
    awardBusGain = null;
  }
}

function scheduleSampleBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  opts: { delay?: number; gain?: number; playbackRate?: number; reverb?: boolean }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  if (opts.playbackRate) {
    src.playbackRate.setValueAtTime(opts.playbackRate, now);
  }

  const out = getOrCreateAwardBus(ctx);
  const dryGain = ctx.createGain();
  dryGain.gain.setValueAtTime(opts.gain ?? 0.85, now);

  src.connect(dryGain);
  dryGain.connect(out);

  if (opts.reverb) {
    // Subtle theatrical stage echo tail for dramatic villain presence
    const delayNode = ctx.createDelay(0.5);
    delayNode.delayTime.setValueAtTime(0.115, now);

    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.setValueAtTime(1900, now);

    const feedback = ctx.createGain();
    feedback.gain.setValueAtTime(0.24, now);

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime((opts.gain ?? 0.85) * 0.28, now);

    src.connect(delayNode);
    delayNode.connect(tone);
    tone.connect(feedback);
    feedback.connect(delayNode);
    tone.connect(wetGain);
    wetGain.connect(out);
  }

  activeSampleNodes.add(src);
  src.onended = () => {
    activeSampleNodes.delete(src);
    try {
      src.disconnect();
    } catch {
      // noop
    }
  };
  src.start(now);
}

function playSample(
  url: string,
  opts: {
    delay?: number;
    gain?: number;
    playbackRate?: number;
    reverb?: boolean;
    onFallback?: () => void;
  } = {}
) {
  const ctx = getCtx();
  if (!ctx) return;

  const gen = awardPlaybackGen;
  const cached = decodedSampleCache.get(url);
  if (cached) {
    scheduleSampleBuffer(ctx, cached, opts);
    return;
  }

  const requestedAt = ctx.currentTime + (opts.delay ?? 0);
  void getDecodedSample(ctx, url).then((buffer) => {
    if (gen !== awardPlaybackGen) return;
    if (!audioOutputEnabled || isSoundMuted(activeScope)) return;
    if (!buffer) {
      opts.onFallback?.();
      return;
    }
    const remainingDelay = Math.max(0, requestedAt - ctx.currentTime);
    scheduleSampleBuffer(ctx, buffer, { ...opts, delay: remainingDelay });
  });
}

// --- End-of-Game Awards SFX ---
function playEvilLaughSynthFallback() {
  // Formant-filtered fallback laugh if MP3 fails to load
  const laughs = [
    { f: 295, e: 235, t: 0.0, d: 0.16 },
    { f: 270, e: 215, t: 0.19, d: 0.16 },
    { f: 245, e: 190, t: 0.38, d: 0.16 },
    { f: 220, e: 165, t: 0.57, d: 0.18 },
    { f: 195, e: 120, t: 0.78, d: 0.42 },
  ];
  for (const l of laughs) {
    synthVoice({
      freq: l.f,
      endFreq: l.e,
      duration: l.d,
      type: "sawtooth",
      gain: 0.09,
      delay: l.t,
      filterFreq: 1200,
      detune: -8,
    });
    synthVoice({
      freq: l.f * 0.5,
      endFreq: l.e * 0.5,
      duration: l.d,
      type: "triangle",
      gain: 0.1,
      delay: l.t,
      filterFreq: 650,
      detune: 6,
    });
  }
}

export function playEvilLaugh() {
  withAwardBus(() => {
    // Showstopper for "Maior Mentiroso da Noite" (Villain Mastermind):
    // 1. Dramatic villain thunder crack + deep sub-bass impact
    synthVoice({
      freq: 118,
      endFreq: 36,
      duration: 0.55,
      type: "sine",
      gain: 0.28,
      delay: 0,
      filterFreq: 320,
    });
    noiseBurst(0.14, 0.16, 0.0, 2600);
    noiseBurst(0.65, 0.11, 0.06, 420);

    // 2. Dark gothic diminished villain organ/brass stab (D3 - F3 - Ab3 - B3 - D4)
    const villainChord = [146.83, 174.61, 207.65, 246.94, 293.66];
    villainChord.forEach((f, idx) => {
      synthVoice({
        freq: f,
        duration: 0.75,
        type: idx < 2 ? "sawtooth" : "triangle",
        gain: idx < 2 ? 0.065 : 0.055,
        delay: 0.02,
        filterFreq: 1550,
        detune: idx % 2 === 0 ? -7 : 7,
      });
    });

    // 3. Real theatrical villain evil laugh ("MWAHAHAHAHAHA!") with subtle hall echo
    playSample("/sfx/evil-laugh.mp3", {
      delay: 0.24,
      gain: 0.92,
      reverb: true,
      onFallback: () => withAwardBus(playEvilLaughSynthFallback),
    });
  });
}

export function playMasterLiarAward() {
  withAwardBus(() => {
    // Grand Award Fanfare for "Prêmio Conto do Pescador" (Maior Mentira da Noite):
    // 1. Tight accelerating snare drumroll build-up (0.0s -> 0.42s)
    for (let i = 0; i < 7; i++) {
      const t = i * 0.058;
      noiseBurst(0.04, 0.045 + i * 0.012, t, 1900 + i * 180);
    }

    // 2. Punchy timpani boom + golden crash right as the brass hits (0.42s)
    synthVoice({
      freq: 135,
      endFreq: 44,
      duration: 0.42,
      type: "sine",
      gain: 0.24,
      delay: 0.42,
      filterFreq: 380,
    });
    noiseBurst(0.4, 0.095, 0.42, 4400);

    // 3. Real crisp regal brass fanfare sample (CC0)
    playSample("/sfx/award-fanfare.mp3", {
      delay: 0.42,
      gain: 0.84,
      onFallback: () => withAwardBus(playBestBluffStinger),
    });

    // 4. Mischievous mastermind bass sting + gleaming crown sparkle at resolution (~2.35s)
    const slyChord = [220.0, 261.63, 329.63, 415.3]; // Am(maj7) - sneaky master-trickster flourish!
    slyChord.forEach((f, idx) => {
      synthVoice({
        freq: f,
        duration: 0.65,
        type: idx === 0 ? "sawtooth" : "triangle",
        gain: idx === 0 ? 0.06 : 0.075,
        delay: 2.35 + idx * 0.035,
        filterFreq: 2100,
        detune: idx % 2 === 0 ? -4 : 4,
      });
    });
    [880.0, 1108.73, 1318.5, 1661.22].forEach((f, idx) => {
      synthVoice({
        freq: f,
        duration: 0.28,
        type: "sine",
        gain: 0.06,
        delay: 2.52 + idx * 0.055,
      });
    });
  });
}

export function playLoserSound() {
  // Comedic "HONK-HONK!" clown horn + expressive sad trombone "WAH-WAH-WAAAAH" with vibrato
  const ctx = getCtx();
  if (!ctx) return;
  const out = getOrCreateAwardBus(ctx);

  // 1. Two cheeky clown horn honks (nasal formant bandpass)
  const clownHonk = (delay: number, freq: number) => {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc2.type = "square";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + 0.14);
    osc2.frequency.setValueAtTime(freq * 1.5, now);

    bp.type = "bandpass";
    bp.frequency.setValueAtTime(980, now);
    bp.Q.setValueAtTime(4.2, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(bp);
    osc2.connect(bp);
    bp.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.18);
    osc2.stop(now + 0.18);
  };

  clownHonk(0.0, 340);
  clownHonk(0.19, 310);

  // 2. Classic sad descending trombone with heavy comedic vibrato at the end
  const slideNote = (
    f1: number,
    f2: number,
    delay: number,
    dur: number,
    vibrato = false
  ) => {
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + dur);

    if (vibrato) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(7.2, now);
      lfoGain.gain.setValueAtTime(9, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + dur + 0.05);
    }

    filter.type = "lowpass";
    filter.Q.setValueAtTime(3.5, now);
    filter.frequency.setValueAtTime(480, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.06);
    filter.frequency.exponentialRampToValueAtTime(520, now + dur);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
    gain.gain.setValueAtTime(0.12, now + Math.max(0.05, dur - 0.12));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  };

  slideNote(311.13, 302, 0.42, 0.24); // Eb4
  slideNote(293.66, 285, 0.69, 0.24); // D4
  slideNote(277.18, 268, 0.96, 0.24); // C#4
  slideNote(261.63, 196.0, 1.24, 0.85, true); // C4 -> sags down to G3 with comedic wobble!
}

export function playDetectiveDing() {
  withAwardBus(() => {
    // Crisp mystery/Sherlock harp arpeggio + gleaming reveal chime
    const arp = [392.0, 493.88, 587.33, 739.99, 987.77]; // G4 B4 D5 F#5 B5 (Gmaj7)
    arp.forEach((f, idx) => {
      synthVoice({
        freq: f,
        duration: 0.36,
        type: "triangle",
        gain: 0.11,
        delay: idx * 0.065,
        filterFreq: 3800,
      });
    });
    synthVoice({
      freq: 1567.98,
      duration: 0.5,
      type: "sine",
      gain: 0.1,
      delay: 0.36,
    });
  });
}

export function playBestBluffStinger() {
  // Grand Oscar / Jackbox Showstopper for "Maior Mentira da Noite":
  // 1. Snare drumroll build-up (0.0s -> 0.52s)
  for (let i = 0; i < 8; i++) {
    const t = i * 0.062;
    noiseBurst(0.045, 0.04 + i * 0.011, t, 1800 + i * 180);
  }

  // 2. Massive impact bass boom + crash cymbal at 0.52s
  synthVoice({
    freq: 130,
    endFreq: 38,
    duration: 0.42,
    type: "sine",
    gain: 0.26,
    delay: 0.52,
    filterFreq: 350,
  });
  noiseBurst(0.45, 0.11, 0.52, 4200);

  // 3. Triumphant Hollywood brass fanfare (G4 -> C5 -> D5 -> E5 -> GRAND Cmaj9!)
  const fanfare = [
    { f: 392.0, t: 0.52, d: 0.15 }, // G4
    { f: 523.25, t: 0.67, d: 0.15 }, // C5
    { f: 587.33, t: 0.82, d: 0.15 }, // D5
    { f: 659.25, t: 0.97, d: 0.18 }, // E5
  ];
  for (const n of fanfare) {
    synthVoice({
      freq: n.f,
      duration: n.d,
      type: "sawtooth",
      gain: 0.08,
      delay: n.t,
      filterFreq: 2500,
      detune: -6,
    });
    synthVoice({
      freq: n.f,
      duration: n.d,
      type: "triangle",
      gain: 0.11,
      delay: n.t,
      filterFreq: 3400,
      detune: 6,
    });
  }

  // Grand finale chord at 1.16s (C5 + E5 + G5 + B5 + D6) + golden sparkle cascade
  const grandChord = [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
  grandChord.forEach((f, idx) => {
    synthVoice({
      freq: f,
      duration: 0.95,
      type: idx < 3 ? "sawtooth" : "triangle",
      gain: idx < 3 ? 0.065 : 0.09,
      delay: 1.16 + idx * 0.015,
      filterFreq: 3200,
      detune: idx % 2 === 0 ? -5 : 5,
    });
  });

  // Sparkling high bells cascade
  [1046.5, 1318.5, 1567.98, 2093.0].forEach((f, idx) => {
    synthVoice({
      freq: f,
      duration: 0.35,
      type: "sine",
      gain: 0.075,
      delay: 1.24 + idx * 0.07,
    });
  });
}

// --- Retro Elevator / Bossa Lounge Background Loop ---
let elevatorTimer: number | null = null;
let elevatorStep = 0;
let elevatorWanted = false;
let unlockBound = false;

const ELEVATOR_BARS = [
  // Fmaj7
  { bass: 87.31, fifth: 130.81, chord: [261.63, 329.63, 349.23, 440.0], mel: [523.25, 0, 587.33, 523.25] },
  // Dm7
  { bass: 73.42, fifth: 110.0, chord: [261.63, 293.66, 349.23, 440.0], mel: [440.0, 0, 523.25, 440.0] },
  // Gm7
  { bass: 98.0, fifth: 146.83, chord: [293.66, 349.23, 392.0, 466.16], mel: [392.0, 440.0, 466.16, 0] },
  // C9
  { bass: 65.41, fifth: 98.0, chord: [261.63, 293.66, 329.63, 466.16], mel: [587.33, 523.25, 440.0, 392.0] },
];

function playElevatorStep() {
  if (!elevatorWanted || !audioOutputEnabled || isSoundMuted(activeScope)) {
    return;
  }
  const ctx = getCtx();
  if (!ctx || ctx.state !== "running") return;

  const bar = ELEVATOR_BARS[Math.floor(elevatorStep / 4) % ELEVATOR_BARS.length];
  const beat = elevatorStep % 4; // 0, 1, 2, 3 (eighth/quarter lounge feel)

  // Warm Rhodes chord on beats 0 and 2 (soft bossa comping)
  if (beat === 0 || beat === 2) {
    const dur = beat === 0 ? 0.55 : 0.42;
    for (const freq of bar.chord) {
      synthVoice({
        freq,
        duration: dur,
        type: "sine",
        gain: 0.022,
        filterFreq: 1150,
      });
    }
  }

  // Soft upright bass on beats 0 and 2
  if (beat === 0 || beat === 2) {
    synthVoice({
      freq: beat === 0 ? bar.bass : bar.fifth,
      duration: 0.36,
      type: "triangle",
      gain: 0.048,
      filterFreq: 380,
    });
  }

  // Gentle vibraphone / elevator melody note
  const melFreq = bar.mel[beat];
  if (melFreq > 0) {
    synthVoice({
      freq: melFreq,
      duration: 0.34,
      type: "sine",
      gain: 0.026,
      filterFreq: 1600,
    });
  }

  // Whisper-soft bossa shaker
  noiseBurst(0.03, beat % 2 === 0 ? 0.012 : 0.008, 0, 5200);

  elevatorStep = (elevatorStep + 1) % (ELEVATOR_BARS.length * 4);
}

function bindUnlockListener() {
  if (typeof window === "undefined" || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    if (audioOutputEnabled && !isSoundMuted(activeScope)) {
      void unlockAudio();
    }
  };
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

export function startElevatorMusic(): void {
  if (typeof window === "undefined") return;
  elevatorWanted = true;
  bindUnlockListener();
  if (elevatorTimer !== null) return;
  playElevatorStep();
  elevatorTimer = window.setInterval(playElevatorStep, 430);
}

export function stopElevatorMusic(): void {
  elevatorWanted = false;
  if (elevatorTimer !== null) {
    window.clearInterval(elevatorTimer);
    elevatorTimer = null;
  }
}
