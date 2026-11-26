import { describe, it, expect } from 'vitest';
import { GoniometerRenderer } from '../src/visualizers/goniometer/GoniometerRenderer';
import { SpectrogramWaterfallRenderer } from '../src/visualizers/spectrogram/SpectrogramWaterfallRenderer';
import { HarmonicMandalaRenderer } from '../src/visualizers/mandala/HarmonicMandalaRenderer';
import { SpectrumBarsRenderer } from '../src/visualizers/spectrum/SpectrumBarsRenderer';
import { CircularSpectrumRenderer } from '../src/visualizers/circular/CircularSpectrumRenderer';
import { ParticleFieldRenderer } from '../src/visualizers/particles/ParticleFieldRenderer';
import { WaveTunnelRenderer } from '../src/visualizers/tunnel/WaveTunnelRenderer';
import { FrequencyRingsRenderer } from '../src/visualizers/radial/FrequencyRingsRenderer';
import { ReactiveGridRenderer } from '../src/visualizers/waveform/ReactiveGridRenderer';
import { WebGLPostProcessor } from '../src/rendering/WebGLPostProcessor';
import { RenderContext } from '../src/rendering/types';
import { PALETTES } from '../src/presets/palettes';

describe('Studio Visualizers & WebGL2 Graceful Fallback', () => {
  const mockCtx = {
    save: () => {},
    restore: () => {},
    beginPath: () => {},
    closePath: () => {},
    moveTo: () => {},
    lineTo: () => {},
    quadraticCurveTo: () => {},
    stroke: () => {},
    fill: () => {},
    fillRect: () => {},
    fillText: () => {},
    arc: () => {},
    translate: () => {},
    rotate: () => {},
    scale: () => {},
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  } as unknown as CanvasRenderingContext2D;

  const rc: RenderContext = {
    ctx: mockCtx,
    width: 1920,
    height: 1080,
    analysis: {
      waveform: new Float32Array(2048).map((_, i) => Math.sin(i * 0.04) * 0.6),
      waveformLeft: new Float32Array(2048).map((_, i) => Math.sin(i * 0.04) * 0.6),
      waveformRight: new Float32Array(2048).map((_, i) => Math.cos(i * 0.04) * 0.6),
      frequencyData: new Uint8Array(2048).fill(140),
      frequencyDataNormalized: new Float32Array(2048).fill(0.55),
      bass: 0.75,
      lowMid: 0.6,
      mid: 0.5,
      highMid: 0.4,
      treble: 0.65,
      volume: 0.8,
      rms: 0.68,
      rmsLeft: 0.66,
      rmsRight: 0.7,
      stereoCorrelation: 0.12,
      spectralCentroid: 0.42,
      beat: true,
      beatStrength: 0.85,
      timestamp: 4.0,
    },
    colors: PALETTES.p31,
    effects: {
      glow: 0.85,
      trail: 0.7,
      blur: 0,
      chromaticAberration: 0.25,
      distortion: 0.15,
      noise: 0.05,
      webglShaders: true,
      crtCurvature: 0.15,
      particles: true,
      particleCount: 160,
      symmetry: 2,
      rotationSpeed: 0.1,
      pulseIntensity: 1.2,
      cameraShake: true,
      transparentBg: false,
    },
    oscilloscopeConfig: {
      mode: 'classic',
      waveHeight: 1.8,
      thickness: 3,
      density: 2,
      layers: [],
      fill: false,
      fillOpacity: 0.2,
      glowStrength: 0.8,
      radialRadius: 180,
      spiralTightness: 1.0,
    },
    reactivity: {
      smoothing: 0.7,
      sensitivity: 1.3,
      bassInfluence: 1.4,
      midInfluence: 1.1,
      trebleInfluence: 1.2,
      beatInfluence: 1.5,
      attack: 0.8,
      decay: 0.3,
    },
    time: 4.0,
    deltaTime: 0.032,
  };

  it('renders all 9 frequency, phase, and 3D studio visualizers cleanly', () => {
    const renderers = [
      new GoniometerRenderer(),
      new SpectrogramWaterfallRenderer(),
      new HarmonicMandalaRenderer(),
      new SpectrumBarsRenderer(),
      new CircularSpectrumRenderer(),
      new ParticleFieldRenderer(),
      new WaveTunnelRenderer(),
      new FrequencyRingsRenderer(),
      new ReactiveGridRenderer(),
    ];

    for (const r of renderers) {
      expect(() => r.render(rc)).not.toThrow();
      // Run second tick to exercise ring buffers & peak hold decay
      expect(() => r.render(rc)).not.toThrow();
    }
  });

  it('gracefully degrades WebGLPostProcessor in headless non-DOM test environments', () => {
    const post = new WebGLPostProcessor();
    expect(post.isAvailable()).toBe(false);
  });
});
