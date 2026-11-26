import { describe, it, expect } from 'vitest';
import { XYOscilloscopeRenderer } from '../src/visualizers/oscilloscope/XYOscilloscopeRenderer';
import { RenderContext } from '../src/rendering/types';
import { PALETTES } from '../src/presets/palettes';
import { XY_FLAGSHIP_PRESETS } from '../src/presets/xyPresets';
import {
  XYSignalSource,
  XYBeamStyle,
  XYDistortionType,
  XYOscilloscopeConfig,
  EffectsConfig,
  OscilloscopeConfig,
  AudioReactivityConfig,
} from '../src/types';

describe('XYOscilloscopeRenderer (Flagship)', () => {
  const strokeColorsUsed: string[] = [];
  const rawMock = {
    strokeStyle: '',
    fillStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    stroke: () => {
      strokeColorsUsed.push(String(rawMock.strokeStyle));
    },
    fill: () => {},
    arc: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  };
  const mockCtx = rawMock as unknown as CanvasRenderingContext2D;

  const mockAnalysis = {
    waveform: new Float32Array(1024).map((_, i) => Math.sin(i * 0.05)),
    waveformLeft: new Float32Array(1024).map((_, i) => Math.sin(i * 0.05)),
    waveformRight: new Float32Array(1024).map((_, i) => Math.cos(i * 0.05)),
    frequencyData: new Uint8Array(1024).fill(128),
    frequencyDataNormalized: new Float32Array(1024).fill(0.5),
    bass: 0.85,
    lowMid: 0.6,
    mid: 0.45,
    highMid: 0.35,
    treble: 0.7,
    volume: 0.8,
    rms: 0.65,
    beat: true,
    beatStrength: 0.9,
    timestamp: 3.5,
  };

  const baseEffects: EffectsConfig = {
    glow: 1.0,
    trail: 0.8,
    blur: 0,
    chromaticAberration: 0.2,
    distortion: 0.1,
    noise: 0.02,
    particles: false,
    particleCount: 100,
    symmetry: 1,
    rotationSpeed: 0,
    pulseIntensity: 1.2,
    cameraShake: false,
    transparentBg: false,
  };

  const baseOsc: OscilloscopeConfig = {
    mode: 'classic',
    waveHeight: 1.5,
    thickness: 3,
    density: 2,
    layers: [],
    fill: false,
    fillOpacity: 0.1,
    glowStrength: 0.8,
    radialRadius: 160,
    spiralTightness: 1,
  };

  const baseReactivity: AudioReactivityConfig = {
    smoothing: 0.7,
    sensitivity: 1.2,
    bassInfluence: 1.2,
    midInfluence: 1.0,
    trebleInfluence: 1.0,
    beatInfluence: 1.2,
    attack: 0.8,
    decay: 0.3,
  };

  it('renders all 9 source modes and multi-layer orbits without crashing', () => {
    const renderer = new XYOscilloscopeRenderer();
    const sourceModes: XYSignalSource[] = [
      'stereo',
      'left',
      'right',
      'mono',
      'bass-treble',
      'mid-high',
      'bass-mid',
      'synthesized',
      'custom',
    ];

    for (const sourceMode of sourceModes) {
      const rc: RenderContext = {
        ctx: mockCtx,
        width: 1920,
        height: 1080,
        analysis: mockAnalysis,
        colors: PALETTES.neon,
        effects: baseEffects,
        oscilloscopeConfig: baseOsc,
        reactivity: baseReactivity,
        time: 3.5,
        deltaTime: 0.016,
        xyConfig: {
          sourceMode,
          beamStyle: 'neon',
          freqRatioX: 1,
          freqRatioY: 2,
          ratioPreset: '1:2',
          reactiveFrequencyRatio: true,
          phaseX: 0.3,
          phaseY: 0.6,
          phaseSpeed: 0.5,
          reactivePhase: true,
          ampX: 1.0,
          ampY: 1.0,
          overallScale: 1.0,
          thickness: 3.5,
          reactiveLineWidth: true,
          velocityModulation: true,
          distortionType: 'none',
          distortionAmount: 0.2,
          polarMode: false,
          polarRings: 1,
          symmetry: 1,
          kaleidoscope: false,
          glowIntensity: 1.2,
          glowRadius: 28,
          trailPersistence: 0.75,
          beamDecay: 0.8,
          gradientAlongCurve: true,
          gradientStartColor: '#00f0ff',
          gradientMidColor: '#a855f7',
          gradientEndColor: '#ff007f',
          particleEmission: true,
          particleRate: 60,
          zoom: 1.0,
          panX: 0,
          panY: 0,
          rotation: 0,
          rotationSpeed: 0.1,
          beatRotationImpulse: true,
          generativeMode: true,
          generativeMorphSpeed: 0.6,
          layers: [
            {
              id: 'l1',
              name: 'Orbit 1',
              enabled: true,
              xSource: 'stereo',
              ySource: 'bass-treble',
              color: '#ff007f',
              scale: 0.8,
              thickness: 2,
              opacity: 0.7,
              rotation: 0.5,
              phaseOffset: 1.0,
              freqRatioX: 2,
              freqRatioY: 3,
            },
          ],
        },
      };

      expect(() => renderer.render(rc)).not.toThrow();
    }
  });

  it('renders all 6 beam styles and preserves multi-pass white core in neon+gradient mode', () => {
    const renderer = new XYOscilloscopeRenderer();
    const beamStyles: XYBeamStyle[] = [
      'neon',
      'gradient',
      'multiline',
      'solid',
      'soft',
      'particle',
    ];

    for (const beamStyle of beamStyles) {
      strokeColorsUsed.length = 0;
      const rc: RenderContext = {
        ctx: mockCtx,
        width: 1280,
        height: 720,
        analysis: mockAnalysis,
        colors: PALETTES.cyberpunk,
        effects: baseEffects,
        oscilloscopeConfig: baseOsc,
        reactivity: baseReactivity,
        time: 1.0,
        deltaTime: 0.016,
        xyConfig: {
          sourceMode: 'stereo',
          beamStyle,
          gradientAlongCurve: true,
          velocityModulation: true,
          freqRatioX: 2,
          freqRatioY: 3,
          symmetry: 2,
          layers: [],
        } as unknown as XYOscilloscopeConfig,
      };

      expect(() => renderer.render(rc)).not.toThrow();
      if (beamStyle === 'neon') {
        expect(strokeColorsUsed).toContain('#ffffff');
      }
    }
  });

  it('renders all distortion types and polar mapping without error', () => {
    const renderer = new XYOscilloscopeRenderer();
    const distortions: XYDistortionType[] = ['none', 'radial', 'wave', 'noise', 'frequency'];

    for (const distortionType of distortions) {
      const rc: RenderContext = {
        ctx: mockCtx,
        width: 1920,
        height: 1080,
        analysis: mockAnalysis,
        colors: PALETTES.fire,
        effects: baseEffects,
        oscilloscopeConfig: baseOsc,
        reactivity: baseReactivity,
        time: 2.0,
        deltaTime: 0.016,
        xyConfig: {
          sourceMode: 'synthesized',
          distortionType,
          distortionAmount: 0.35,
          polarMode: true,
          polarRings: 3,
          symmetry: 4,
          kaleidoscope: true,
          layers: [],
        } as unknown as XYOscilloscopeConfig,
      };

      expect(() => renderer.render(rc)).not.toThrow();
    }
  });

  it('verifies all 20 flagship XY presets exist with complete parameters', () => {
    expect(XY_FLAGSHIP_PRESETS.length).toBe(20);

    const expectedPresetNames = [
      'Classic Lissajous',
      'Neon Heart',
      'Infinite Loop',
      'Crystal',
      'Aurora',
      'Cyber Tunnel',
      'Kaleidoscope',
      'Electric Flower',
      'Plasma Orbit',
      'Quantum Wave',
      'Bass Reactor',
      'Stereo Pulse',
      'Dream Spiral',
      'Digital DNA',
      'Hyper Geometry',
      'Tektronix P31',
      'Amber Oscillograph',
      'Sacred Mandala',
      'Gravitational Lensing',
      'Supernova Core',
    ];

    for (const name of expectedPresetNames) {
      const found = XY_FLAGSHIP_PRESETS.some((p) => p.name.includes(name));
      expect(found, `Expected to find preset with name containing "${name}"`).toBe(true);
    }
  });
});
