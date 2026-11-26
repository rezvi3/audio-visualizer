import {
  AudioAnalysis,
  ColorPalette,
  EffectsConfig,
  OscilloscopeConfig,
  OscilloscopeMode,
  AudioReactivityConfig,
  VisualizerType,
  XYOscilloscopeConfig,
} from '../types';
import { IVisualizerRenderer, RenderContext } from './types';
import { OscilloscopeRenderer } from '../visualizers/oscilloscope/OscilloscopeRenderer';
import { XYOscilloscopeRenderer } from '../visualizers/oscilloscope/XYOscilloscopeRenderer';
import { SpectrumBarsRenderer } from '../visualizers/spectrum/SpectrumBarsRenderer';
import { CircularSpectrumRenderer } from '../visualizers/circular/CircularSpectrumRenderer';
import { ParticleFieldRenderer } from '../visualizers/particles/ParticleFieldRenderer';
import { WaveTunnelRenderer } from '../visualizers/tunnel/WaveTunnelRenderer';
import { FrequencyRingsRenderer } from '../visualizers/radial/FrequencyRingsRenderer';
import { ReactiveGridRenderer } from '../visualizers/waveform/ReactiveGridRenderer';

interface AmbientDust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

const STANDALONE_OSC_MODE_MAP: Partial<Record<VisualizerType, OscilloscopeMode>> = {
  'circular-oscilloscope': 'circular',
  radial: 'radial',
  lissajous: 'lissajous',
  orbital: 'orbital',
  'fluid-wave': 'fluid',
};

export class VisualizerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private renderers: Map<VisualizerType, IVisualizerRenderer> = new Map();
  private oscilloscopeRenderer: OscilloscopeRenderer;
  private xyOscilloscopeRenderer: XYOscilloscopeRenderer;

  private lastTime = 0;
  private logicalWidth = 0;
  private logicalHeight = 0;
  private resolutionLocked = false;
  private savedViewportSize: { width: number; height: number; dpr: number } | null = null;

  // Ambient overlay particles for standard visualizers when effects.particles is enabled
  private ambientDust: AmbientDust[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: true });
    if (!context) throw new Error('Could not get 2D canvas context');
    this.ctx = context;

    this.xyOscilloscopeRenderer = new XYOscilloscopeRenderer();
    this.oscilloscopeRenderer = new OscilloscopeRenderer();

    this.renderers.set('xy-oscilloscope', this.xyOscilloscopeRenderer);

    this.renderers.set('oscilloscope', this.oscilloscopeRenderer);
    this.renderers.set('circular-oscilloscope', this.oscilloscopeRenderer);
    this.renderers.set('radial', this.oscilloscopeRenderer);
    this.renderers.set('lissajous', this.oscilloscopeRenderer);
    this.renderers.set('orbital', this.oscilloscopeRenderer);
    this.renderers.set('fluid-wave', this.oscilloscopeRenderer);

    this.renderers.set('spectrum-bars', new SpectrumBarsRenderer());
    this.renderers.set('circular-spectrum', new CircularSpectrumRenderer());
    this.renderers.set('particle-field', new ParticleFieldRenderer());
    this.renderers.set('wave-tunnel', new WaveTunnelRenderer());
    this.renderers.set('frequency-rings', new FrequencyRingsRenderer());
    this.renderers.set('reactive-grid', new ReactiveGridRenderer());

    for (let i = 0; i < 120; i++) {
      this.ambientDust.push({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.04,
        vy: (Math.random() - 0.5) * 0.04,
        size: 1 + Math.random() * 2,
        alpha: 0.2 + Math.random() * 0.5,
      });
    }
  }

  public resize(width: number, height: number, dpr = window.devicePixelRatio || 1) {
    if (width <= 0 || height <= 0) return;
    if (this.resolutionLocked) {
      this.savedViewportSize = { width, height, dpr };
      return;
    }
    this.savedViewportSize = { width, height, dpr };
    this.applyDimensions(width, height, dpr, true);
  }

  /**
   * Locks internal render buffer to exact target export resolution (e.g. 1920x1080 or 3840x2160)
   * while keeping CSS fit inside the preview viewport cleanly.
   */
  public lockExportResolution(targetWidth: number, targetHeight: number) {
    this.resolutionLocked = true;
    this.canvas.width = targetWidth;
    this.canvas.height = targetHeight;
    this.logicalWidth = targetWidth;
    this.logicalHeight = targetHeight;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    // Fit visually inside container with aspect ratio preserved during recording
    this.canvas.style.width = 'auto';
    this.canvas.style.height = 'auto';
    this.canvas.style.maxWidth = '100%';
    this.canvas.style.maxHeight = '100%';
    this.canvas.style.aspectRatio = `${targetWidth} / ${targetHeight}`;
  }

  public unlockExportResolution() {
    this.resolutionLocked = false;
    this.canvas.style.maxWidth = '';
    this.canvas.style.maxHeight = '';
    this.canvas.style.aspectRatio = '';
    if (this.savedViewportSize) {
      const { width, height, dpr } = this.savedViewportSize;
      this.applyDimensions(width, height, dpr, true);
    }
  }

  private applyDimensions(width: number, height: number, dpr: number, updateStyle: boolean) {
    this.logicalWidth = width;
    this.logicalHeight = height;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    if (updateStyle) {
      this.canvas.style.width = `${width}px`;
      this.canvas.style.height = `${height}px`;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public render(
    visualizer: VisualizerType,
    analysis: AudioAnalysis,
    colors: ColorPalette,
    effects: EffectsConfig,
    oscilloscopeConfig: OscilloscopeConfig,
    reactivity: AudioReactivityConfig,
    timestamp: number,
    xyConfig?: XYOscilloscopeConfig
  ) {
    const width = this.logicalWidth || parseFloat(this.canvas.style.width) || this.canvas.width;
    const height = this.logicalHeight || parseFloat(this.canvas.style.height) || this.canvas.height;

    const deltaTime = this.lastTime ? Math.min(0.1, (timestamp - this.lastTime) / 1000) : 0.016;
    this.lastTime = timestamp;

    const ctx = this.ctx;

    // 1. Background Clearing with Phosphor Motion Trails / Persistence
    if (effects.transparentBg) {
      ctx.clearRect(0, 0, width, height);
    } else {
      const trail =
        visualizer === 'xy-oscilloscope' && xyConfig ? xyConfig.trailPersistence : effects.trail;
      const trailAlpha = Math.max(0.04, 1.0 - trail * 0.93);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = colors.background || '#07080d';
      ctx.globalAlpha = trailAlpha;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 2. Camera Shake on heavy beat transients
    ctx.save();
    if (effects.cameraShake && analysis.beat && analysis.beatStrength > 0.25) {
      const shakeAmp = analysis.beatStrength * 7.0;
      const shakeX = (Math.random() * 2 - 1) * shakeAmp;
      const shakeY = (Math.random() * 2 - 1) * shakeAmp;
      ctx.translate(shakeX, shakeY);
    }

    // 3. Global Rotation for standard visualizers
    if (Math.abs(effects.rotationSpeed) > 0.001 && visualizer !== 'xy-oscilloscope') {
      const cx = width / 2;
      const cy = height / 2;
      ctx.translate(cx, cy);
      ctx.rotate((timestamp / 1000) * effects.rotationSpeed);
      ctx.translate(-cx, -cy);
    }

    // Resolve standalone oscilloscope aliases cleanly
    const mappedMode = STANDALONE_OSC_MODE_MAP[visualizer];
    const effectiveOscConfig = mappedMode
      ? { ...oscilloscopeConfig, mode: mappedMode }
      : oscilloscopeConfig;

    const renderContext: RenderContext = {
      ctx,
      width,
      height,
      analysis,
      colors,
      effects,
      oscilloscopeConfig: effectiveOscConfig,
      xyConfig,
      reactivity,
      time: timestamp / 1000,
      deltaTime,
    };

    if (visualizer === 'xy-oscilloscope') {
      this.xyOscilloscopeRenderer.render(renderContext);
      ctx.restore();
      this.applyPostProcessing(ctx, width, height, analysis, colors, effects);
      return;
    }

    // 4. Kaleidoscope Symmetry Folding for standard visualizers
    const symmetry = Math.max(1, Math.min(8, effects.symmetry || 1));
    const renderer = this.renderers.get(visualizer) || this.oscilloscopeRenderer;

    if (symmetry > 1) {
      const cx = width / 2;
      const cy = height / 2;
      const angleStep = (Math.PI * 2) / symmetry;

      for (let s = 0; s < symmetry; s++) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(s * angleStep);
        ctx.translate(-cx, -cy);
        renderer.render(renderContext);
        ctx.restore();
      }
    } else {
      renderer.render(renderContext);
    }

    // 5. Ambient Overlay Particles for non-particle standard visualizers
    if (effects.particles && visualizer !== 'particle-field') {
      this.renderAmbientParticles(ctx, width, height, analysis, colors, effects, deltaTime);
    }

    ctx.restore();

    // 6. Post-Processing FX (Chromatic Aberration & CRT Scanlines/Noise)
    this.applyPostProcessing(ctx, width, height, analysis, colors, effects);
  }

  private renderAmbientParticles(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    analysis: AudioAnalysis,
    colors: ColorPalette,
    effects: EffectsConfig,
    deltaTime: number
  ) {
    const count = Math.min(this.ambientDust.length, Math.floor((effects.particleCount || 120) * 0.45));
    const speedBoost = 1 + analysis.bass * 2.2 + (analysis.beat ? analysis.beatStrength * 2.5 : 0);

    ctx.save();
    for (let i = 0; i < count; i++) {
      const p = this.ambientDust[i];
      p.x = (p.x + p.vx * deltaTime * speedBoost + 1) % 1;
      p.y = (p.y + p.vy * deltaTime * speedBoost + 1) % 1;

      ctx.fillStyle = i % 2 === 0 ? colors.primary : colors.accent;
      ctx.globalAlpha = p.alpha * (0.35 + analysis.rms * 0.65);
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, p.size * (1 + analysis.beatStrength * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private applyPostProcessing(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    analysis: AudioAnalysis,
    colors: ColorPalette,
    effects: EffectsConfig
  ) {
    // Chromatic Aberration fringe shift on strong aberration settings
    if (
      effects.chromaticAberration > 0.08 &&
      !effects.transparentBg &&
      typeof ctx.drawImage === 'function'
    ) {
      const shift =
        effects.chromaticAberration * (2.5 + analysis.beatStrength * 4.5);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.min(0.22, effects.chromaticAberration * 0.25);
      ctx.drawImage(this.canvas, shift, 0, width, height);
      ctx.restore();
    }

    // Subtle CRT Phosphor Scanlines when noise > 0.02
    if (effects.noise > 0.02 && !effects.transparentBg) {
      ctx.save();
      ctx.fillStyle = colors.background || '#000000';
      ctx.globalAlpha = Math.min(0.28, effects.noise * 0.45);
      const step = 4;
      for (let y = 0; y < height; y += step) {
        ctx.fillRect(0, y, width, 1);
      }
      ctx.restore();
    }
  }
}

// Singleton accessor hook for export engine resolution locking
let activeVisualizerEngineInstance: VisualizerEngine | null = null;
export function setActiveVisualizerEngine(engine: VisualizerEngine | null) {
  activeVisualizerEngineInstance = engine;
}
export function getActiveVisualizerEngine(): VisualizerEngine | null {
  return activeVisualizerEngineInstance;
}
