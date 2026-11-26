import { DemoTrackId } from '../types';

export interface DemoTrackSpec {
  id: DemoTrackId;
  name: string;
  shortLabel: string;
  bpm: number;
  duration: number;
  description: string;
}

export const DEMO_TRACKS: DemoTrackSpec[] = [
  {
    id: 'synthwave',
    name: 'Cyber Horizon (124 BPM Synthwave)',
    shortLabel: 'Synthwave',
    bpm: 124,
    duration: 30,
    description: 'Punchy 808 kicks, stereo quadrature bassline, and shimmering F-minor synthwave arpeggios',
  },
  {
    id: 'xy-harmonics',
    name: 'Oscilloscope Music (XY Vector Suite)',
    shortLabel: 'XY Vectors',
    bpm: 120,
    duration: 32,
    description: 'Phase-locked stereo X(t)/Y(t) harmonic synthesis — sound waves directly draw 3D Lissajous & rose geometry',
  },
  {
    id: 'bass-lab',
    name: 'Sub-Bass Transient Lab (140 BPM)',
    shortLabel: 'Bass Lab',
    bpm: 140,
    duration: 28,
    description: 'Heavy halftime sub-bass drops, sharp transient percussion, and wide FM harmonics for shockwave testing',
  },
];

/**
 * Procedural Audio & Vector Synthesizer for Zero-Setup Studio Testing
 */
export function generateDemoAudioBuffer(
  ctx: AudioContext,
  durationSeconds = 30,
  trackId: DemoTrackId = 'synthwave'
): AudioBuffer {
  const spec = DEMO_TRACKS.find((d) => d.id === trackId) || DEMO_TRACKS[0];
  const dur = durationSeconds || spec.duration;
  const sampleRate = ctx.sampleRate;
  const numSamples = Math.floor(sampleRate * dur);
  const buffer = ctx.createBuffer(2, numSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  if (trackId === 'xy-harmonics') {
    synthesizeXYHarmonics(left, right, numSamples, sampleRate);
  } else if (trackId === 'bass-lab') {
    synthesizeBassLab(left, right, numSamples, sampleRate);
  } else {
    synthesizeSynthwave(left, right, numSamples, sampleRate);
  }

  // Seamless micro-crossfade envelope at loop boundaries to prevent clicks
  const fadeSamples = Math.min(Math.floor(sampleRate * 0.015), Math.floor(numSamples * 0.05));
  for (let i = 0; i < fadeSamples; i++) {
    const g = i / fadeSamples;
    left[i] *= g;
    right[i] *= g;
    const endIdx = numSamples - 1 - i;
    left[endIdx] *= g;
    right[endIdx] *= g;
  }

  return buffer;
}

function synthesizeSynthwave(
  left: Float32Array,
  right: Float32Array,
  numSamples: number,
  sampleRate: number
) {
  const bpm = 124;
  const secondsPerBeat = 60 / bpm;
  const sixteenthNote = secondsPerBeat / 4;

  // F Minor pentatonic scale across 3 octaves
  const notes = [
    87.31, 103.83, 116.54, 130.81, 155.56,
    174.61, 207.65, 233.08, 261.63, 311.13,
    349.23, 415.30, 466.16, 523.25, 622.25,
  ];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const beatPos = t % secondsPerBeat;
    const sixteenthPos = t % sixteenthNote;
    const currentSixteenth = Math.floor(t / sixteenthNote);

    let signalL = 0;
    let signalR = 0;

    // 1. Kick Drum (4-on-the-floor pitch-swept analog kick)
    if (beatPos < 0.28) {
      const kickFreq = 45 + 110 * Math.exp(-beatPos * 35);
      const kickEnv = Math.exp(-beatPos * 14);
      const kickWave = Math.sin(2 * Math.PI * kickFreq * beatPos) * kickEnv;
      const kickDist = Math.tanh(kickWave * 1.8);
      signalL += kickDist * 0.72;
      signalR += kickDist * 0.72;
    }

    // 2. Snare / Clap on beats 2 and 4
    const measurePos = (t % (secondsPerBeat * 4)) / secondsPerBeat;
    if ((measurePos >= 1 && measurePos < 1.3) || (measurePos >= 3 && measurePos < 3.3)) {
      const snareTime = measurePos % 1;
      const noise = (Math.sin(i * 12.9898) * 43758.5453 % 1) * 2 - 1;
      const snareNoise = noise * Math.exp(-snareTime * 18);
      const tone = Math.sin(2 * Math.PI * 185 * snareTime) * Math.exp(-snareTime * 22);
      const snare = (snareNoise * 0.68 + tone * 0.32) * 0.42;
      signalL += snare * 0.96;
      signalR += snare * 1.04;
    }

    // 3. Crisp Stereo Hi-Hats
    if (sixteenthPos < 0.06) {
      const isUpbeat = currentSixteenth % 2 === 1;
      const hatVol = isUpbeat ? 0.28 : 0.14;
      const pseudoNoise = ((Math.sin(i * 78.233) * 43758.5453) % 1) * 2 - 1;
      const hat = pseudoNoise * Math.exp(-sixteenthPos * 65) * hatVol;
      signalL += hat * 0.8;
      signalR += hat * 1.2;
    }

    // 4. Stereo Quadrature Bassline (90° phase offset generates true XY Lissajous loops)
    const bassNoteIdx = [0, 0, 1, 0, 2, 0, 3, 2][currentSixteenth % 8];
    const bassFreq = notes[bassNoteIdx];
    const bassEnv = Math.exp(-sixteenthPos * 8);
    const sawPhase = (t * bassFreq) % 1;
    const sawWave = (2 * sawPhase - 1) * 0.28;
    const subSineL = Math.sin(2 * Math.PI * (bassFreq * 0.5) * t) * 0.52;
    const subSineR = Math.sin(2 * Math.PI * (bassFreq * 0.5) * t + Math.PI / 2) * 0.52;
    signalL += (sawWave + subSineL) * bassEnv * 0.48;
    signalR += (sawWave + subSineR) * bassEnv * 0.48;

    // 5. Shimmering Ping-Pong Arpeggio
    const arpIdx = 10 + [0, 2, 4, 3, 1, 3, 2, 4, 1, 4, 3, 2, 0, 3, 4, 2][currentSixteenth % 16];
    const arpFreq = notes[arpIdx];
    const arpEnv = Math.exp(-sixteenthPos * 12);
    const arpSine = Math.sin(2 * Math.PI * arpFreq * t);
    const arpHarm = Math.sin(2 * Math.PI * arpFreq * 2 * t + 0.4) * 0.35;
    const arp = (arpSine * 0.72 + arpHarm * 0.28) * arpEnv * 0.28;
    const panL = 0.5 + 0.45 * Math.sin(t * 1.6);
    signalL += arp * panL;
    signalR += arp * (1.0 - panL);

    // 6. Warm Stereo Detuned Pad
    const chordBase = notes[5 + (Math.floor(t / (secondsPerBeat * 8)) % 3) * 2];
    const pad1L = Math.sin(2 * Math.PI * chordBase * t) * 0.1;
    const pad1R = Math.sin(2 * Math.PI * (chordBase * 1.004) * t) * 0.1;
    const pad2 = Math.sin(2 * Math.PI * (chordBase * 1.2) * t) * 0.07;
    const pad3 = Math.sin(2 * Math.PI * (chordBase * 1.5) * t) * 0.06;
    signalL += (pad1L + pad2 + pad3) * 0.55;
    signalR += (pad1R + pad2 + pad3) * 0.55;

    left[i] = Math.tanh(signalL * 0.9);
    right[i] = Math.tanh(signalR * 0.9);
  }
}

/**
 * Pure Oscilloscope Music: Left = X(t), Right = Y(t).
 * Audible musical intervals simultaneously draw clean geometric figures in Stereo XY mode!
 */
function synthesizeXYHarmonics(
  left: Float32Array,
  right: Float32Array,
  numSamples: number,
  sampleRate: number
) {
  const bpm = 120;
  const secondsPerBeat = 60 / bpm;
  // A2 = 110Hz, E3 = 165Hz (3:2), A3 = 220Hz (2:1), C#4 = 275Hz (5:4), E4 = 330Hz (3:1)
  const rootProgression = [110, 130.81, 146.83, 164.81];

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const scene = Math.floor(t / 8) % 4; // 4 geometric scenes, 8s each
    const beatPos = t % secondsPerBeat;
    const barIdx = Math.floor(t / (secondsPerBeat * 4));
    const f0 = rootProgression[barIdx % rootProgression.length];
    const theta = 2 * Math.PI * f0 * t;

    // Gentle beat pulse envelope so rhythmic reactivity still fires
    const pulseEnv = 0.72 + 0.28 * Math.exp(-beatPos * 7);
    // Quadrature sub-kick that expands circularly in XY without collapsing to a diagonal line!
    const kickEnv = beatPos < 0.22 ? Math.exp(-beatPos * 18) * 0.32 : 0;
    const kickFreq = 55 + 75 * Math.exp(-beatPos * 32);
    const kickX = Math.cos(2 * Math.PI * kickFreq * beatPos) * kickEnv;
    const kickY = Math.sin(2 * Math.PI * kickFreq * beatPos) * kickEnv;

    let vx = 0;
    let vy = 0;
    const slowPhase = t * 1.15;

    if (scene === 0) {
      // Scene 1: Rotating 2:3 Lissajous Knot + Fifth Interval
      vx = Math.sin(theta * 2 + slowPhase) * 0.65 + Math.cos(theta) * 0.22;
      vy = Math.sin(theta * 3 + slowPhase * 0.7) * 0.65 + Math.sin(theta) * 0.22;
    } else if (scene === 1) {
      // Scene 2: 5-Petal Polar Rose (r = cos(5*theta)) at musical harmonics
      const r = 0.35 + 0.58 * Math.cos(5 * (theta * 0.5) + slowPhase);
      vx = r * Math.cos(theta + slowPhase * 0.3);
      vy = r * Math.sin(theta + slowPhase * 0.3);
    } else if (scene === 2) {
      // Scene 3: Epitrochoid Spirograph Star (1:4 counter-rotating harmonics)
      vx = 0.55 * Math.cos(theta) + 0.35 * Math.cos(4 * theta - slowPhase * 1.8);
      vy = 0.55 * Math.sin(theta) - 0.35 * Math.sin(4 * theta - slowPhase * 1.8);
    } else {
      // Scene 4: 3:4 Harmonic Tesseract / Torus Projection
      const rot = slowPhase * 0.8;
      const rx = Math.sin(3 * theta + slowPhase) * (0.65 + 0.2 * Math.cos(theta * 0.5));
      const ry = Math.cos(4 * theta - slowPhase * 0.5) * (0.65 + 0.2 * Math.sin(theta * 0.5));
      vx = rx * Math.cos(rot) - ry * Math.sin(rot);
      vy = rx * Math.sin(rot) + ry * Math.cos(rot);
    }

    left[i] = Math.tanh((vx * pulseEnv + kickX) * 0.88);
    right[i] = Math.tanh((vy * pulseEnv + kickY) * 0.88);
  }
}

/**
 * Heavy Halftime 140 BPM Sub-Bass & Crisp Transient Lab
 */
function synthesizeBassLab(
  left: Float32Array,
  right: Float32Array,
  numSamples: number,
  sampleRate: number
) {
  const bpm = 140;
  const secondsPerBeat = 60 / bpm;
  const eighthNote = secondsPerBeat / 2;
  const subNotes = [43.65, 43.65, 51.91, 38.89]; // F1, F1, Ab1, Eb1

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const barPos = (t % (secondsPerBeat * 4)) / secondsPerBeat; // 0..4
    const beatPos = t % secondsPerBeat;
    const eighthPos = t % eighthNote;
    const barNum = Math.floor(t / (secondsPerBeat * 4));

    let sigL = 0;
    let sigR = 0;

    // Heavy Kick on beat 0 and syncopated 2.5
    const isKick1 = barPos < 0.35;
    const isKick2 = barPos >= 1.5 && barPos < 1.85;
    if (isKick1 || isKick2) {
      const kt = isKick1 ? barPos : barPos - 1.5;
      const kf = 42 + 135 * Math.exp(-kt * 40);
      const kEnv = Math.exp(-kt * 11);
      const k = Math.tanh(Math.sin(2 * Math.PI * kf * kt) * kEnv * 2.2) * 0.82;
      sigL += k;
      sigR += k;
    }

    // Halftime Snare Crack on beat 2 (barPos 2.0)
    if (barPos >= 2.0 && barPos < 2.35) {
      const st = barPos - 2.0;
      const n = ((Math.sin(i * 45.164) * 43758.5453) % 1) * 2 - 1;
      const body = Math.sin(2 * Math.PI * 210 * st) * Math.exp(-st * 26);
      const tail = n * Math.exp(-st * 15);
      sigL += (body * 0.45 + tail * 0.65) * 0.58;
      sigR += (body * 0.45 - tail * 0.65) * 0.58; // stereo wide snare tail
    }

    // Deep Reese / Quadrature 808 Sub-Bass
    const fSub = subNotes[barNum % subNotes.length];
    const wobble = 0.55 + 0.45 * Math.sin(2 * Math.PI * (bpm / 60) * t);
    const subL = Math.sin(2 * Math.PI * fSub * t + Math.sin(2 * Math.PI * fSub * 2 * t) * 0.4 * wobble);
    const subR = Math.cos(2 * Math.PI * fSub * t + Math.sin(2 * Math.PI * fSub * 2.01 * t) * 0.4 * wobble);
    sigL += subL * 0.45;
    sigR += subR * 0.45;

    // Crystalline FM Bell Plucks on 8th notes
    const bellScale = [349.23, 415.30, 523.25, 622.25, 698.46, 523.25, 415.30, 466.16];
    const eighthIdx = Math.floor(t / eighthNote) % bellScale.length;
    const bf = bellScale[eighthIdx];
    const bEnv = Math.exp(-eighthPos * 14);
    const mod = Math.sin(2 * Math.PI * bf * 3.0 * t) * bEnv * 1.4;
    const bellL = Math.sin(2 * Math.PI * bf * t + mod) * bEnv * 0.22;
    const bellR = Math.cos(2 * Math.PI * bf * 1.002 * t + mod) * bEnv * 0.22;
    sigL += bellL;
    sigR += bellR;

    left[i] = Math.tanh(sigL * 0.92);
    right[i] = Math.tanh(sigR * 0.92);
  }
}
