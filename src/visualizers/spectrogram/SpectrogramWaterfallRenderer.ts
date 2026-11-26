import { IVisualizerRenderer, RenderContext } from '../../rendering/types';

/**
 * 3D Perspective Waterfall Spectrogram / Sonogram.
 * Maintains a zero-GC ring buffer of historical logarithmic FFT slices receding into depth.
 */
export class SpectrogramWaterfallRenderer implements IVisualizerRenderer {
  private readonly numSlices = 42;
  private readonly binsPerSlice = 80;
  private history: Float32Array;
  private head = 0;
  private frameAccumulator = 0;

  constructor() {
    this.history = new Float32Array(this.numSlices * this.binsPerSlice);
  }

  public reset(): void {
    this.history.fill(0);
    this.head = 0;
  }

  public render(rc: RenderContext): void {
    const { ctx, width, height, analysis, colors, effects, deltaTime } = rc;
    const { frequencyDataNormalized, bass, beatStrength } = analysis;

    // Push a new FFT slice ~35 times per second for smooth readable terrain motion
    this.frameAccumulator += deltaTime;
    if (this.frameAccumulator >= 0.026) {
      this.frameAccumulator = 0;
      this.head = (this.head - 1 + this.numSlices) % this.numSlices;
      const offset = this.head * this.binsPerSlice;
      const srcLen = frequencyDataNormalized.length;

      for (let b = 0; b < this.binsPerSlice; b++) {
        const logT = Math.pow(b / (this.binsPerSlice - 1), 1.75);
        const idx = Math.min(srcLen - 1, Math.floor(logT * srcLen * 0.72));
        this.history[offset + b] = frequencyDataNormalized[idx] || 0;
      }
    }

    ctx.save();
    if (effects.glow > 0.05) {
      ctx.shadowBlur = effects.glow * 16;
      ctx.shadowColor = colors.glow || colors.primary;
    }

    const baseY = height * 0.84;
    const horizonY = height * 0.22;
    const frontWidth = width * 0.86;
    const backWidth = width * 0.36;
    const maxAmp = height * 0.24 * (1 + bass * 0.25 + beatStrength * 0.15);

    // Draw back-to-front (painter's order) so foreground ridges occlude cleanly
    for (let s = this.numSlices - 1; s >= 0; s--) {
      const depthT = s / (this.numSlices - 1); // 0 = front, 1 = horizon
      const ringIdx = (this.head + s) % this.numSlices;
      const sliceOffset = ringIdx * this.binsPerSlice;

      const sliceY = baseY - (baseY - horizonY) * Math.pow(depthT, 0.82);
      const sliceW = frontWidth - (frontWidth - backWidth) * depthT;
      const startX = (width - sliceW) * 0.5;
      const depthScale = 1 - depthT * 0.65;

      ctx.beginPath();
      for (let b = 0; b < this.binsPerSlice; b++) {
        const x = startX + (b / (this.binsPerSlice - 1)) * sliceW;
        const mag = this.history[sliceOffset + b];
        const y = sliceY - mag * maxAmp * depthScale;
        if (b === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      ctx.lineWidth = s === 0 ? 2.6 : Math.max(0.8, 2.0 * (1 - depthT));
      ctx.strokeStyle =
        s === 0
          ? '#ffffff'
          : depthT < 0.35
            ? colors.primary
            : depthT < 0.7
              ? colors.accent
              : colors.secondary;
      ctx.globalAlpha = Math.max(0.1, (1 - depthT * 0.88) * (s === 0 ? 1.0 : 0.78));
      ctx.stroke();
    }

    ctx.restore();
  }
}
