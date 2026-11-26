import { describe, it, expect } from 'vitest';
import { AudioAnalysisEngine } from '../src/audio-analysis/AudioAnalysisEngine';
import { DEMO_TRACKS, generateDemoAudioBuffer } from '../src/audio/demoSynth';
import { AudioReactivityConfig } from '../src/types';

const baseReactivity: AudioReactivityConfig = {
  smoothing: 0.4,
  sensitivity: 1.0,
  bassInfluence: 1.0,
  midInfluence: 1.0,
  trebleInfluence: 1.0,
  beatInfluence: 1.0,
  attack: 0.9,
  decay: 0.4,
};

describe('AudioAnalysisEngine & Procedural Synth Suite', () => {
  it('initializes frequency bins, spectral centroid, and stereo metrics cleanly', () => {
    const binCount = 1024;
    const mockAnalyser = {
      fftSize: 2048,
      frequencyBinCount: binCount,
      smoothingTimeConstant: 0.4,
      getFloatTimeDomainData: (arr: Float32Array) => {
        for (let i = 0; i < arr.length; i++) {
          arr[i] = Math.sin((i / 44100) * 100 * Math.PI * 2) * 0.8;
        }
      },
      getByteFrequencyData: (arr: Uint8Array) => {
        for (let i = 0; i < 15; i++) arr[i] = 220;
        for (let i = 15; i < arr.length; i++) arr[i] = 20;
      },
    } as unknown as AnalyserNode;

    const engine = new AudioAnalysisEngine(mockAnalyser, 44100);
    const analysis = engine.analyze(baseReactivity, 1.25);

    expect(analysis).toBeDefined();
    expect(analysis.waveform.length).toBe(1024);
    expect(analysis.frequencyData.length).toBe(1024);
    expect(analysis.frequencyDataNormalized.length).toBe(1024);
    expect(analysis.bass).toBeGreaterThan(0.25);
    expect(analysis.treble).toBeLessThan(0.25);
    expect(analysis.rms).toBeGreaterThan(0);
    expect(analysis.volume).toBeGreaterThan(0);
    expect(analysis.spectralCentroid).toBeGreaterThan(0);
    expect(analysis.timestamp).toBe(1.25);
  });

  it('computes accurate stereo phase correlation (+1 in-phase, -1 anti-phase)', () => {
    const binCount = 1024;
    const makeNode = (sign: number) =>
      ({
        fftSize: 2048,
        frequencyBinCount: binCount,
        smoothingTimeConstant: 0.2,
        getFloatTimeDomainData: (arr: Float32Array) => {
          for (let i = 0; i < arr.length; i++) {
            arr[i] = Math.sin(i * 0.05) * 0.7 * sign;
          }
        },
        getByteFrequencyData: (arr: Uint8Array) => arr.fill(64),
      }) as unknown as AnalyserNode;

    // Anti-phase L vs R -> negative correlation
    const antiEngine = new AudioAnalysisEngine(makeNode(1), 48000, makeNode(1), makeNode(-1));
    let res = antiEngine.analyze(baseReactivity, 0);
    for (let k = 0; k < 10; k++) res = antiEngine.analyze(baseReactivity, k * 0.02);
    expect(res.stereoCorrelation).toBeLessThan(-0.7);
    expect(res.rmsLeft).toBeGreaterThan(0.2);
    expect(res.rmsRight).toBeGreaterThan(0.2);

    // In-phase L vs R -> positive correlation
    const monoEngine = new AudioAnalysisEngine(makeNode(1), 48000, makeNode(1), makeNode(1));
    for (let k = 0; k < 10; k++) res = monoEngine.analyze(baseReactivity, k * 0.02);
    expect(res.stereoCorrelation).toBeGreaterThan(0.7);
  });

  it('scales output energy when reactivity sensitivity increases', () => {
    const mockAnalyser = {
      fftSize: 2048,
      frequencyBinCount: 1024,
      smoothingTimeConstant: 0.4,
      getFloatTimeDomainData: (arr: Float32Array) => arr.fill(0.25),
      getByteFrequencyData: (arr: Uint8Array) => arr.fill(80),
    } as unknown as AnalyserNode;

    const lowEngine = new AudioAnalysisEngine(mockAnalyser, 44100);
    const highEngine = new AudioAnalysisEngine(mockAnalyser, 44100);

    const low = lowEngine.analyze({ ...baseReactivity, sensitivity: 0.3 }, 0);
    const high = highEngine.analyze({ ...baseReactivity, sensitivity: 2.5 }, 0);
    expect(high.bass).toBeGreaterThan(low.bass);
    expect(high.rms).toBeGreaterThan(low.rms);
  });

  it('supports high-resolution 4096-point FFT (2048 frequency bins)', () => {
    const mock4096 = {
      fftSize: 4096,
      frequencyBinCount: 2048,
      smoothingTimeConstant: 0.35,
      getFloatTimeDomainData: (arr: Float32Array) => {
        for (let i = 0; i < arr.length; i++) arr[i] = Math.sin(i * 0.02) * 0.5;
      },
      getByteFrequencyData: (arr: Uint8Array) => arr.fill(100),
    } as unknown as AnalyserNode;

    const engine = new AudioAnalysisEngine(mock4096, 48000, mock4096, mock4096);
    const res = engine.analyze(baseReactivity, 2.0);
    expect(res.frequencyData.length).toBe(2048);
    expect(res.waveform.length).toBe(2048);
    expect(res.waveformLeft?.length).toBe(2048);
  });

  it('synthesizes all 3 built-in stereo demo tracks cleanly without NaNs or clipping', () => {
    const mockCtx = {
      sampleRate: 8000,
      createBuffer: (channels: number, length: number, sr: number) => {
        const chData = Array.from({ length: channels }, () => new Float32Array(length));
        return {
          numberOfChannels: channels,
          length,
          sampleRate: sr,
          duration: length / sr,
          getChannelData: (c: number) => chData[c],
        } as unknown as AudioBuffer;
      },
    } as unknown as AudioContext;

    expect(DEMO_TRACKS.length).toBe(3);
    for (const spec of DEMO_TRACKS) {
      const buf = generateDemoAudioBuffer(mockCtx, 1.0, spec.id);
      const left = buf.getChannelData(0);
      const right = buf.getChannelData(1);
      expect(left.length).toBe(8000);
      let maxAbs = 0;
      for (let i = 0; i < left.length; i++) {
        expect(Number.isNaN(left[i])).toBe(false);
        expect(Number.isNaN(right[i])).toBe(false);
        maxAbs = Math.max(maxAbs, Math.abs(left[i]), Math.abs(right[i]));
      }
      expect(maxAbs).toBeGreaterThan(0.1);
      expect(maxAbs).toBeLessThanOrEqual(1.0);
    }
  });
});
